import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Loading, Sticker } from "../components/bits";
import { type Auth } from "../lib/hooks";

export function Unmask({ auth }: { auth: Auth }) {
  const r = useQuery(api.game.reveal, auth);
  const nextRound = useMutation(api.game.nextRound);
  if (!r) return <Loading />;

  const last = r.roundIdx + 1 >= r.total;
  const mine = r.correct.find((c) => c.isMe);
  const banner = {
    mask: { cls: "lemon", text: r.foolPoints > 0 ? `You fooled ${r.fooled}! +${r.foolPoints}` : "Everyone got you! Too easy" },
    correct: { cls: "sky", text: `맞혔다! +${mine?.points ?? 0} on clue ${mine?.atClue ?? ""}` },
    wrong: { cls: "pink", text: "속았다! Fooled this time" },
    none: { cls: "", text: "No guess this round" },
    host: null,
  }[r.myResult];

  return (
    <>
      <div className="topbar">
        <span>
          Round {r.roundIdx + 1} / {r.total} · 정체 공개!
        </span>
      </div>
      <div className="reveal" key={r.roundIdx}>
        <div className="peel">
          <Sticker url={r.imageUrl} alt={r.name} size={150} tilt={-8} />
        </div>
        <div className="namecard stamp">{r.maskNickname}</div>
      </div>
      <h1 className="center-text pop" style={{ fontSize: 36 }}>
        {r.maskIsMe ? "그건 너였어!" : `It was ${r.maskNickname}!`}
      </h1>
      <p className="center-text" style={{ marginTop: -8 }}>{r.name}</p>

      {banner && <div className={`banner ${banner.cls}`}>{banner.text}</div>}

      <div className="card stack" style={{ gap: 8 }}>
        {r.correct.length === 0 && <p className="mute">Nobody guessed right.</p>}
        {r.correct.map((c) => (
          <div key={c.nickname} className="score-row">
            <span>
              {c.nickname} · 힌트 {c.atClue}
            </span>
            <b>+{c.points}</b>
          </div>
        ))}
        <div className="score-row hi">
          <span>
            {r.maskNickname} fooled {r.fooled}
          </span>
          <b>+{r.foolPoints}</b>
        </div>
      </div>

      {r.askQuestion && (
        <div className="card lemon tilt-l stack" style={{ gap: 4 }}>
          <b style={{ fontFamily: "var(--display)", color: "var(--tomato-ink)" }}>{r.maskNickname}한테 물어보기 · Ask</b>
          <p>{r.askQuestion}</p>
        </div>
      )}

      <div className="spacer" />
      {auth.hostKey ? (
        <button className="btn" onClick={() => nextRound({ code: auth.code, hostKey: auth.hostKey!, step: r.step })}>
          {last ? "최종 결과 · Final results" : "다음 가면 · Next mask"}
        </button>
      ) : (
        <p className="mute center-text">Chat for a moment. Your 조장 will bring up the next mask.</p>
      )}
    </>
  );
}
