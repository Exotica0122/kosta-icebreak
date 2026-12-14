import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import QRCode from "qrcode";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { PlayerList } from "../components/PlayerList";
import { navigate } from "../lib/route";
import { errorMessage, getHostKey, joinUrl } from "../lib/session";
import { Loading } from "../components/bits";
import { HostReview } from "./HostReview";
import { Round } from "./Round";
import { Unmask } from "./Unmask";
import { Final } from "./Final";
import { L, T } from "../lib/lang";
import { LangToggle } from "../components/chrome";

export function HostRoom({ code }: { code: string }) {
  const hostKey = getHostKey(code) ?? "";
  const isHost = useQuery(api.rooms.checkHost, { code, hostKey });
  const room = useQuery(api.rooms.get, { code });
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
  const auth = { code, hostKey };
  if (room.phase === "LOBBY") return <HostLobby code={code} hostKey={hostKey} />;
  if (room.phase === "PROFILE") return <HostReview code={code} hostKey={hostKey} />;
  if (room.phase === "ROUND") return <Round auth={auth} />;
  if (room.phase === "UNMASK") return <Unmask auth={auth} />;
  return <Final auth={auth} />;
}

function HostLobby({ code, hostKey }: { code: string; hostKey: string }) {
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
      <div className="card lemon stack tilt-l" style={{ alignItems: "center" }}>
        <small style={{ color: "var(--ink)" }}>{T("QR 찍고 들어와!", "Scan to join", "Scan to join · QR 찍고 들어와!")}</small>
        {qr ? <img className="qr" src={qr} alt={`QR code for ${url}`} /> : <div className="qr" style={{ aspectRatio: "1" }} />}
        <div className="roomcode" aria-label={`Room code ${code.split("").join(" ")}`}>{code}</div>
        <small style={{ color: "var(--ink)", wordBreak: "break-all", textAlign: "center" }}>{url}</small>
      </div>

      <section className="stack">
        <h3>{L("들어온 친구들", "Players")} · {count} / 12</h3>
        {players === undefined ? <Loading /> : <PlayerList players={players} onKick={onKick} />}
        {error && <p className="error">{error}</p>}
      </section>
      </div>

      <div className="spacer" />
      <p className="mute center-text">{T("다 들어왔어요? 모두의 폰에서 TMI 질문을 시작해요.", "Everyone in? Start the TMI form on every phone.")}</p>
      <button
        className="btn"
        disabled={count < 3}
        onClick={() => startProfiles({ code, hostKey }).catch((e) => setError(errorMessage(e)))}
      >
        {count < 3 ? T(`${3 - count}명 더 필요해요`, `Need ${3 - count} more to start`) : L("TMI 시작", "Start profiles")}
      </button>
    </>
  );
}
