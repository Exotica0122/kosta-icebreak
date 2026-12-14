import { useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { navigate } from "../lib/route";
import { errorMessage, setHostKey } from "../lib/session";
import { MaskFox } from "../components/MaskFox";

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
      <span className="tag">Youth KOSTA · 조 icebreaker</span>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <h1 style={{ flex: 1 }}>
          TMI
          <br />
          복면가왕
        </h1>
        <div className="card sky tilt-r" style={{ padding: 6, borderRadius: 24 }}>
          <MaskFox size={110} />
        </div>
      </div>
      <p>Everyone becomes a masked character made from their own TMI. Guess who's behind each mask! · 가면 뒤의 친구를 맞혀봐!</p>

      <form className="card stack tilt-l" onSubmit={join}>
        <label>
          방 코드 · Room code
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
          참여하기 · Join
        </button>
      </form>

      <div className="spacer" />
      <div className="stack">
        <small>조장이세요? Leaders make the room on their own phone.</small>
        <button className="btn secondary" onClick={host} disabled={busy}>
          {busy ? "만드는 중…" : "방 만들기 · Create room"}
        </button>
        {error && <p className="error">{error}</p>}
      </div>
    </>
  );
}
