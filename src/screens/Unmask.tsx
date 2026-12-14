import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Loading, Sticker } from "../components/bits";
import { type Auth } from "../lib/hooks";
import { L, T } from "../lib/lang";

export function Unmask({ auth }: { auth: Auth }) {
  const r = useQuery(api.game.reveal, auth);
  const nextRound = useMutation(api.game.nextRound);
  if (!r) return <Loading />;

  const last = r.roundIdx + 1 >= r.total;
  const mine = r.correct.find((c) => c.isMe);
  const banner = {
    mask: { cls: "lemon", text: r.foolPoints > 0 ? T(`${r.fooled}명 속였다! +${r.foolPoints}`, `You fooled ${r.fooled}! +${r.foolPoints}`) : T("다 들켰다! 너무 쉬웠나?", "Everyone got you! Too easy") },
    correct: { cls: "sky", text: T(`맞혔다! 힌트 ${mine?.atClue ?? ""}에서 +${mine?.points ?? 0}`, `Got it! +${mine?.points ?? 0} on clue ${mine?.atClue ?? ""}`, `맞혔다! +${mine?.points ?? 0} on clue ${mine?.atClue ?? ""}`) },
    wrong: { cls: "pink", text: T("속았다!", "Fooled this time!", "속았다! Fooled this time") },
    none: { cls: "", text: T("이번엔 안 골랐어요", "No guess this round") },
    host: null,
  }[r.myResult];

  return (
    <>
      <div className="topbar">
        <span>
          {T("라운드", "Round")} {r.roundIdx + 1} / {r.total} · {T("정체 공개!", "Unmasked!", "정체 공개!")}
        </span>
      </div>
      <div className="reveal" key={r.roundIdx}>
        <div className="peel">
          <Sticker url={r.imageUrl} alt={r.name} size={150} tilt={-8} />
        </div>
        <div className="namecard stamp">{r.maskNickname}</div>
      </div>
      <h1 className="center-text pop" style={{ fontSize: 36 }}>
        {r.maskIsMe ? T("그건 너였어!", "It was you!", "그건 너였어!") : T(`정체는 ${r.maskNickname}!`, `It was ${r.maskNickname}!`)}
      </h1>
      <p className="center-text" style={{ marginTop: -8 }}>{r.name}</p>

      {banner && <div className={`banner ${banner.cls}`}>{banner.text}</div>}

      <div className="card stack" style={{ gap: 8 }}>
        {r.correct.length === 0 && <p className="mute">{T("아무도 못 맞혔어요.", "Nobody guessed right.")}</p>}
        {r.correct.map((c) => (
          <div key={c.nickname} className="score-row">
            <span>
              {c.nickname} · {T("힌트", "clue", "힌트")} {c.atClue}
            </span>
            <b>+{c.points}</b>
          </div>
        ))}
        <div className="score-row hi">
          <span>
            {T(`${r.maskNickname} ${r.fooled}명 속임`, `${r.maskNickname} fooled ${r.fooled}`)}
          </span>
          <b>+{r.foolPoints}</b>
        </div>
      </div>

      {r.askQuestion && (
        <div className="card lemon tilt-l stack" style={{ gap: 4 }}>
          <b style={{ fontFamily: "var(--display)", color: "var(--tomato-ink)" }}>{T(`${r.maskNickname}한테 물어보기`, `Ask ${r.maskNickname}`, `${r.maskNickname}한테 물어보기 · Ask`)}</b>
          <p>{r.askQuestion}</p>
        </div>
      )}

      <div className="spacer" />
      {auth.hostKey ? (
        <button className="btn" onClick={() => nextRound({ code: auth.code, hostKey: auth.hostKey!, step: r.step })}>
          {last ? L("최종 결과", "Final results") : L("다음 가면", "Next mask")}
        </button>
      ) : (
        <p className="mute center-text">{T("잠깐 얘기 나눠요. 조장이 다음 가면을 열어줄 거예요.", "Chat for a moment. Your 조장 will bring up the next mask.")}</p>
      )}
    </>
  );
}
