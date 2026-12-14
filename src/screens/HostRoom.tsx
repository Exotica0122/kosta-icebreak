import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import QRCode from "qrcode";
import { api } from "../../convex/_generated/api";
import { MIN_PLAYERS } from "../../convex/rules";
import type { Id } from "../../convex/_generated/dataModel";
import { PlayerList } from "../components/PlayerList";
import { navigate } from "../lib/route";
import { errorMessage, getHostKey, getSeatToken, joinUrl, setSeatToken } from "../lib/session";
import { Loading } from "../components/bits";
import { HostReview } from "./HostReview";
import { Round } from "./Round";
import { Unmask } from "./Unmask";
import { ProfileForm } from "./ProfileForm";
import { Final } from "./Final";
import { L, T } from "../lib/lang";
import { LangToggle } from "../components/chrome";

export function HostRoom({ code }: { code: string }) {
  const hostKey = getHostKey(code) ?? "";
  const isHost = useQuery(api.rooms.checkHost, { code, hostKey });
  const room = useQuery(api.rooms.get, { code });
  const [seatToken, setSeat] = useState(() => getSeatToken(code));
  if (isHost === undefined || room === undefined) return <Loading />;
  if (!isHost || !room) {
    return (
      <div className="stack">
        <h2>{T("이 방의 조장이 아니에요", "Not the host of this room", "이 방의 조장이 아니에요")}</h2>
        <p>{T(`이 폰은 ${code} 방의 조장이 아니에요. 방을 만든 폰만 진행할 수 있어요.`, `This phone isn't the host of room ${code}. Only the phone that created the room can run it.`)}</p>
        <button className="btn" onClick={() => navigate(`?room=${code}`)}>{T("플레이어로 들어가기", "Join as a player")}</button>
        <button className="btn secondary" onClick={() => navigate("")}>{T("처음으로", "Home")}</button>
      </div>
    );
  }
  const seat = room.hostPlays && seatToken ? seatToken : undefined;
  const auth = { code, hostKey, seatToken: seat };
  if (room.phase === "LOBBY") {
    return (
      <HostLobby
        code={code}
        hostKey={hostKey}
        playing={room.hostPlays}
        onSeat={(t) => {
          setSeatToken(code, t);
          setSeat(t);
        }}
      />
    );
  }
  if (room.phase === "PROFILE") {
    return seat ? (
      <HostProfile code={code} hostKey={hostKey} seatToken={seat} startedAt={room.profileStartedAt} />
    ) : (
      <HostReview code={code} hostKey={hostKey} />
    );
  }
  if (room.phase === "ROUND") return <Round auth={auth} />;
  if (room.phase === "UNMASK") return <Unmask auth={auth} />;
  return <Final auth={auth} />;
}

function HostProfile({ code, hostKey, seatToken, startedAt }: { code: string; hostKey: string; seatToken: string; startedAt?: number }) {
  const mine = useQuery(api.profiles.mine, { code, seatToken });
  if (mine === undefined) return <Loading />;
  if (!mine.submitted) return <ProfileForm code={code} seatToken={seatToken} startedAt={startedAt} />;
  return <HostReview code={code} hostKey={hostKey} playing />;
}

function PlayToo({ code, hostKey, onSeat }: { code: string; hostKey: string; onSeat: (token: string) => void }) {
  const hostJoin = useMutation(api.players.hostJoin);
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { seatToken } = await hostJoin({ code, hostKey, nickname });
      onSeat(seatToken);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form className="card sky stack" onSubmit={submit}>
      <b>{L("나도 참여", "Play too")}</b>
      <small style={{ color: "var(--ink)" }}>
        {T(
          "이 폰으로 진행하면서 같이 플레이해요. 대신 다른 친구들의 가면은 검토할 때 안 보여요.",
          "Run the game and play from this device. You won't see anyone else's mask while reviewing.",
        )}
      </small>
      <div className="row">
        <input
          style={{ flex: 1 }}
          autoComplete="nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={12}
          placeholder={T("내 닉네임", "Your nickname")}
          aria-label={T("내 닉네임", "Your nickname")}
        />
        <button className="btn small" disabled={busy || !nickname.trim()}>
          {L("참여", "Join")}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}

function HostLobby({ code, hostKey, playing, onSeat }: { code: string; hostKey: string; playing: boolean; onSeat: (token: string) => void }) {
  const players = useQuery(api.players.list, { code, hostKey });
  const kick = useMutation(api.rooms.kick);
  const startProfiles = useMutation(api.rooms.startProfiles);
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = joinUrl(code);

  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: "#161616", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [url]);

  async function onKick(playerId: Id<"players">, nickname: string) {
    setError(null);
    try {
      await kick({ code, hostKey, playerId });
    } catch (e) {
      setError(`${T(`${nickname} 내보내기 실패`, `Couldn't remove ${nickname}`)}: ${errorMessage(e)}`);
    }
  }

  const count = players?.length ?? 0;

  return (
    <>
      <div className="topbar">
        <span>{L("조장", "Host")}</span>
        <LangToggle />
      </div>

      <div className="lobby-split">
      <div className="card lemon stack" style={{ alignItems: "center" }}>
        <small style={{ color: "var(--ink)" }}>{T("QR 찍고 들어와!", "Scan to join", "Scan to join · QR 찍고 들어와!")}</small>
        {qr ? <img className="qr" src={qr} alt={`QR code for ${url}`} /> : <div className="qr" style={{ aspectRatio: "1" }} />}
        <div className="roomcode" aria-label={`Room code ${code.split("").join(" ")}`}>{code}</div>
        <small style={{ color: "var(--ink)", wordBreak: "break-all", textAlign: "center" }}>{url}</small>
      </div>

      <section className="stack">
        <h3>{L("들어온 친구들", "Players")} · {count} / 12</h3>
        {players === undefined ? <Loading /> : <PlayerList players={players} onKick={onKick} />}
        {error && <p className="error">{error}</p>}
        {!playing && <PlayToo code={code} hostKey={hostKey} onSeat={onSeat} />}
      </section>
      </div>

      <div className="spacer" />
      <p className="mute center-text">{T("다 들어왔어요? 모두의 폰에서 TMI 질문을 시작해요.", "Everyone in? Start the TMI form on every phone.")}</p>
      <button
        className="btn"
        disabled={count < MIN_PLAYERS}
        onClick={() => startProfiles({ code, hostKey }).catch((e) => setError(errorMessage(e)))}
      >
        {count < MIN_PLAYERS ? T(`${MIN_PLAYERS - count}명 더 필요해요`, `Need ${MIN_PLAYERS - count} more to start`) : L("TMI 시작", "Start profiles")}
      </button>
    </>
  );
}
