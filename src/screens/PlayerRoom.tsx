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
import { L, T } from "../lib/lang";
import { LangToggle } from "../components/chrome";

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
        <h2>{T("방을 못 찾았어요", "Room not found", "방을 못 찾았어요")}</h2>
        <p>{T(`${code} 방이 없어요. 조장한테 코드를 확인해 주세요. 게임이 끝났다면 방이 삭제됐을 수도 있어요.`, `There's no room with the code ${code}. Check it with your 조장. If the game is over, the room may have been deleted.`)}</p>
        <button className="btn" onClick={() => navigate("")}>{L("다시 입력", "Try again")}</button>
      </div>
    );
  }
  if ((!seatToken || !me) && room.phase !== "LOBBY" && room.phase !== "PROFILE") {
    return (
      <div className="stack">
        <h2>{T("이미 시작했어요", "Already started", "이미 시작했어요")}</h2>
        <p>{T(`${code} 방은 이미 게임 중이라 새로 들어갈 수 없어요. 원래 있던 방이면 조장한테 물어보세요.`, `Room ${code} is already playing, so new players can't join. Ask your 조장 if you were in it before.`)}</p>
        <button className="btn secondary" onClick={() => navigate("")}>{T("처음으로", "Home")}</button>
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
        <span>{T("방", "Room")} {code}</span>
        <LangToggle />
      </div>
      <div className="card sky tilt-r" style={{ alignSelf: "center", padding: 6, borderRadius: 28 }}>
        <MaskFox size={150} />
      </div>
      <h2>{T("가면 쓸 준비 됐어?", "Ready to wear a mask?", "가면 쓸 준비 됐어?")}</h2>
      <form className="stack" onSubmit={submit}>
        <label>
          {L("닉네임", "Nickname")}
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={12}
            autoComplete="nickname"
            enterKeyHint="go"
            placeholder={T("조에서 불리는 이름", "What your 조 calls you")}
            required
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn" type="submit" disabled={busy || nickname.trim().length === 0}>
          {busy ? T("들어가는 중…", "Joining…") : L("들어가기", "Join")}
        </button>
      </form>
      <div className="spacer" />
      <small>
        {T("답변과 캐릭터는 우리 조만 봐요. 수련회가 끝나면 모두 삭제돼요.", "Only your 조 sees your answers and character. Everything is deleted after KOSTA.", "Only your 조 sees your answers and character. Everything is deleted after KOSTA. · 답변과 캐릭터는 수련회 후 모두 삭제돼요.")}
      </small>
    </>
  );
}

function PlayerLobby({ code, seatToken, meId, nickname }: { code: string; seatToken: string; meId: Id<"players">; nickname: string }) {
  const players = useQuery(api.players.list, { code, seatToken });
  return (
    <>
      <div className="topbar">
        <span>{T("방", "Room")} {code}</span>
        <LangToggle />
      </div>
      <div className="card lemon tilt-l stack">
        <h2>{T(`${nickname}, 들어왔어!`, `You're in, ${nickname}!`, `${nickname}, 들어왔어!`)}</h2>
        <p>{T("조장이 시작할 때까지 기다려 주세요. 이 화면을 켜 두세요. 꺼져도 QR을 다시 찍으면 원래 자리로 돌아와요.", "Wait for your 조장 to start. Keep this page open; if it closes, scanning the QR again puts you back in your seat.", "You're in. Wait for your 조장 to start. Keep this page open; if it closes, scanning the QR again puts you back in your seat.")}</p>
      </div>
      <h3>{L("같은 조", "Your 조")} · {players?.length ?? 0}</h3>
      {players === undefined ? <Loading /> : <PlayerList players={players} meId={meId} />}
    </>
  );
}
