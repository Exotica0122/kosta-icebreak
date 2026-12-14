import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { MaskFox } from "../components/MaskFox";
import { PlayerList } from "../components/PlayerList";
import { navigate } from "../lib/route";
import { errorMessage, getSeatToken, setSeatToken } from "../lib/session";
import { Loading } from "../components/bits";
import { ProfileForm } from "./ProfileForm";
import { MaskWaiting } from "./MaskWaiting";
import { Round } from "./Round";
import { Unmask } from "./Unmask";
import { Final } from "./Final";

export function PlayerRoom({ code }: { code: string }) {
  const [seatToken, setToken] = useState(() => getSeatToken(code));
  const room = useQuery(api.rooms.get, { code });
  const me = useQuery(api.players.me, seatToken ? { code, seatToken } : "skip");

  if (room === undefined || (seatToken && me === undefined)) {
    return <Loading />;
  }
  if (room === null) {
    return (
      <div className="stack">
        <h2>방을 못 찾았어요</h2>
        <p>There's no room with the code <b>{code}</b>. Check it with your 조장. If the game is over, the room may have been deleted.</p>
        <button className="btn" onClick={() => navigate("")}>다시 입력 · Try again</button>
      </div>
    );
  }
  if ((!seatToken || !me) && room.phase !== "LOBBY" && room.phase !== "PROFILE") {
    return (
      <div className="stack">
        <h2>이미 시작했어요</h2>
        <p>Room {code} is already playing, so new players can't join. Ask your 조장 if you were in it before.</p>
        <button className="btn secondary" onClick={() => navigate("")}>Home</button>
      </div>
    );
  }
  if (!seatToken || !me) {
    return (
      <JoinForm
        code={code}
        onJoined={(t) => {
          setSeatToken(code, t);
          setToken(t);
        }}
      />
    );
  }
  const auth = { code, seatToken };
  if (room.phase === "LOBBY") return <PlayerLobby code={code} seatToken={seatToken} meId={me._id} nickname={me.nickname} />;
  if (room.phase === "PROFILE") return <Profile code={code} seatToken={seatToken} startedAt={room.profileStartedAt} />;
  if (room.phase === "ROUND") return <Round auth={auth} />;
  if (room.phase === "UNMASK") return <Unmask auth={auth} />;
  return <Final auth={auth} />;
}

function Profile({ code, seatToken, startedAt }: { code: string; seatToken: string; startedAt?: number }) {
  const mine = useQuery(api.profiles.mine, { code, seatToken });
  if (mine === undefined) return <Loading />;
  return mine.submitted ? <MaskWaiting code={code} seatToken={seatToken} /> : <ProfileForm code={code} seatToken={seatToken} startedAt={startedAt} />;
}

function JoinForm({ code, onJoined }: { code: string; onJoined: (token: string) => void }) {
  const join = useMutation(api.players.join);
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { seatToken } = await join({ code, nickname });
      onJoined(seatToken);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <>
      <div className="topbar">
        <span>Room {code}</span>
      </div>
      <div className="card sky tilt-r" style={{ alignSelf: "center", padding: 6, borderRadius: 28 }}>
        <MaskFox size={150} />
      </div>
      <h2>가면 쓸 준비 됐어?</h2>
      <form className="stack" onSubmit={submit}>
        <label>
          닉네임 · Nickname
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={12}
            autoComplete="nickname"
            enterKeyHint="go"
            placeholder="What your 조 calls you"
            required
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn" type="submit" disabled={busy || nickname.trim().length === 0}>
          {busy ? "들어가는 중…" : "들어가기 · Join"}
        </button>
      </form>
      <div className="spacer" />
      <small>
        Only your 조 sees your answers and character. Everything is deleted after KOSTA. · 답변과 캐릭터는 수련회 후 모두 삭제돼요.
      </small>
    </>
  );
}

function PlayerLobby({ code, seatToken, meId, nickname }: { code: string; seatToken: string; meId: Id<"players">; nickname: string }) {
  const players = useQuery(api.players.list, { code, seatToken });
  return (
    <>
      <div className="topbar">
        <span>Room {code}</span>
        <span className="tag" style={{ alignSelf: "center" }}>{players?.length ?? 0}명</span>
      </div>
      <div className="card lemon tilt-l stack">
        <h2>{nickname}, 들어왔어!</h2>
        <p>You're in. Wait for your 조장 to start. Keep this page open; if it closes, scanning the QR again puts you back in your seat.</p>
      </div>
      <h3>같은 조 · Your 조</h3>
      {players === undefined ? <p className="mute">Loading…</p> : <PlayerList players={players} meId={meId} />}
    </>
  );
}
