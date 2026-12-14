import { useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { navigate } from "../lib/route";
import { errorMessage, setHostKey } from "../lib/session";
import { MaskFox } from "../components/MaskFox";
import { L, T } from "../lib/lang";
import { LangToggle } from "../components/chrome";

export function Home() {
  const createRoom = useMutation(api.rooms.create);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function host() {
    setBusy(true);
    setError(null);
    try {
      const room = await createRoom({});
      setHostKey(room.code, room.hostKey);
      navigate(`?host=${room.code}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  function join(e: FormEvent) {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (clean.length === 4) navigate(`?room=${clean}`);
  }

  return (
    <>
      <div className="row">
        <span className="tag">{L("조 TMI 게임", "TMI guessing game")}</span>
        <div className="spacer" />
        <LangToggle />
      </div>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <h1 style={{ flex: 1 }}>
          Youth KOSTA
          <br />
          Icebreaker
        </h1>
        <div className="card sky tilt-r" style={{ padding: 6, borderRadius: 24 }}>
          <MaskFox size={110} />
        </div>
      </div>
      <p>{T("모두가 자기 TMI로 만든 가면 캐릭터가 돼요. 가면 뒤의 친구를 맞혀봐!", "Everyone becomes a masked character made from their own TMI. Guess who's behind each mask!", "Everyone becomes a masked character made from their own TMI. Guess who's behind each mask! · 가면 뒤의 친구를 맞혀봐!")}</p>

      <form className="card stack" onSubmit={join}>
        <label>
          {L("방 코드", "Room code")}
          <input
            className="code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^a-zA-Z]/g, "").slice(0, 4))}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="MASK"
            aria-label="Room code"
          />
        </label>
        <button className="btn" type="submit" disabled={code.trim().length !== 4}>
          {L("참여하기", "Join")}
        </button>
      </form>

      <div className="spacer" />
      <div className="stack">
        <small>{T("조장이세요? 조장 폰으로 방을 만들어 주세요.", "Small-group leader? Make the room on your own phone.", "조장이세요? Leaders make the room on their own phone.")}</small>
        <button className="btn secondary" onClick={host} disabled={busy}>
          {busy ? T("만드는 중…", "Creating…") : L("방 만들기", "Create room")}
        </button>
        {error && <p className="error">{error}</p>}
      </div>
    </>
  );
}
