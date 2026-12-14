import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Loading, Sticker } from "../components/bits";
import { useNow, type Auth } from "../lib/hooks";
import { errorMessage } from "../lib/session";

const POINTS = [0, 300, 200, 100];
const CLUE_MS = 35_000;

export function Round({ auth }: { auth: Auth }) {
  const r = useQuery(api.game.round, auth);
  const guess = useMutation(api.game.guess);
  const nextClue = useMutation(api.game.nextClue);
  const [pending, setPending] = useState<Id<"players"> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = useNow(!!r?.clueEndsAt);
  if (!r) return <Loading />;

  const isHost = !!auth.hostKey;
  const left = r.clueEndsAt ? Math.max(0, r.clueEndsAt - now) : 0;
  const picked = pending ?? r.myGuess?.targetId ?? null;
  const target = r.players.find((p) => p._id === picked);
  const others = r.players.filter((p) => p._id !== r.meId);

  async function pick(id: Id<"players">) {
    setPending(id);
    setError(null);
    try {
      await guess({ code: auth.code, seatToken: auth.seatToken!, targetId: id });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(null);
    }
  }

  return (
    <>
      <div className="topbar">
        <span>
          Round {r.roundIdx + 1} / {r.total}
        </span>
        <span className="tag" style={{ alignSelf: "center", transform: "rotate(3deg)" }}>
          {POINTS[r.clueIdx]}점
        </span>
      </div>
      <div className="timer" role="progressbar" aria-label="Time left for this clue" aria-valuemin={0} aria-valuemax={35} aria-valuenow={Math.ceil(left / 1000)}>
        <i style={{ width: `${(left / CLUE_MS) * 100}%` }} />
      </div>

      <div className="round-head">
        <Sticker url={r.imageUrl} alt={r.nameEn} size={150} tilt={-4} />
        <div className="stack" style={{ gap: 6 }}>
          <h2 style={{ fontSize: 24 }}>{r.name}</h2>
          <small style={{ color: "var(--ink)" }}>{r.nameEn}</small>
          <span className="tag small-tag">누구게? · Who am I?</span>
        </div>
      </div>

      <div className="stack" style={{ gap: 10 }}>
        {[0, 1, 2].map((i) =>
          i < r.clues.length ? (
            <div key={`${r.roundIdx}-${i}`} className={`clue ${i === r.clues.length - 1 ? "new" : ""}`}>
              <b>힌트 {i + 1}{i === r.clues.length - 1 && r.clues.length > 1 ? " · NEW" : ""}</b> {r.clues[i]}
            </div>
          ) : (
            <div key={i} className="clue locked">
              힌트 {i + 1} · {i === r.clues.length ? `opens in 0:${String(Math.ceil(left / 1000)).padStart(2, "0")}` : "locked"}
            </div>
          ),
        )}
      </div>

      {isHost ? (
        <div className="card stack">
          <b>
            {r.guessed} / {r.guessers} guessed
          </b>
          <button className="btn lemon" onClick={() => nextClue({ code: auth.code, hostKey: auth.hostKey!, step: r.step })}>
            {r.clueIdx < 3 ? `다음 힌트 · Next clue now` : "정체 공개 · Unmask now"}
          </button>
        </div>
      ) : r.isMask ? (
        <div className="card lemon tilt-l stack">
          <h3>이건 너야! 쉿 · This is you</h3>
          <p>
            Act natural. You score 100 for every friend who guesses wrong. {r.guessed} of {r.guessers} have guessed so far.
          </p>
        </div>
      ) : (
        <>
          <h3>가면 속 친구는? · Who's behind the mask?</h3>
          <div className="picks">
            {others.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  className={`pick ${picked === p._id ? "on" : ""}`}
                  aria-pressed={picked === p._id}
                  onClick={() => pick(p._id)}
                >
                  {p.nickname}
                </button>
            ))}
          </div>
          {error && <p className="error">{error}</p>}
          <p className="mute center-text">
            {target && r.myGuess
              ? `${target.nickname}, locked in at clue ${r.myGuess.atClue} for ${POINTS[r.myGuess.atClue]} if right. Changing now scores ${POINTS[r.clueIdx]}.`
              : `Guess early for more points: ${POINTS[r.clueIdx]} right now.`}
          </p>
        </>
      )}
    </>
  );
}
