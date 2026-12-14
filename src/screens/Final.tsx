import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Loading, Sticker } from "../components/bits";
import { type Auth } from "../lib/hooks";
import { navigate } from "../lib/route";
import { errorMessage } from "../lib/session";
import { L, T } from "../lib/lang";
import { SHARED_QUESTIONS } from "../../convex/questions";
import { drawGroupCard, type CardMember } from "../lib/groupCard";

const TRAIT_LABEL: Record<string, [string, string]> = {
  mbti: ["MBTI", "MBTI"],
  hobby: ["취미", "Hobby"],
  superpower: ["초능력", "Superpower"],
};

type Member = NonNullable<ReturnType<typeof useQuery<typeof api.game.final>>>["stickers"][number];

function traitsOf(s: Member): CardMember["traits"] {
  return SHARED_QUESTIONS.flatMap((q) => {
    const raw = s.traits[q.id];
    if (!raw) return [];
    const opt = q.options?.find((o) => o.value === raw);
    const value = opt ? (opt.labelKo ? L(opt.labelKo, opt.label) : opt.label) : raw;
    const label = TRAIT_LABEL[q.id];
    return [{ label: label ? `${T(label[0], label[1], label[0])}:` : "", value }];
  });
}

async function saveBlob(blob: Blob, filename: string, title: string) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export function Final({ auth }: { auth: Auth }) {
  const f = useQuery(api.game.final, auth);
  const remove = useMutation(api.rooms.remove);
  const [confirming, setConfirming] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cardBusy, setCardBusy] = useState(false);
  const [cardMsg, setCardMsg] = useState<string | null>(null);
  if (!f) return <Loading />;

  const mine = f.stickers.find((s) => s.isMe);

  async function save() {
    if (!mine?.imageUrl) return;
    setSaveMsg(null);
    try {
      const blob = await (await fetch(mine.imageUrl)).blob();
      const ext = blob.type.includes("svg") ? "svg" : blob.type.includes("png") ? "png" : "webp";
      await saveBlob(blob, `tmi-mask.${ext}`, mine.name);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setSaveMsg(T("자동 저장이 안 됐어요. 스티커를 꾹 눌러서 저장하세요.", "Couldn't save automatically. Press and hold the sticker to save it."));
    }
  }

  async function saveCard() {
    setCardMsg(null);
    setCardBusy(true);
    try {
      const members = f!.stickers.map((s) => ({ nickname: s.nickname, name: s.name, imageUrl: s.imageUrl, traits: traitsOf(s), clues: s.clues }));
      const date = new Date().toLocaleDateString();
      const blob = await drawGroupCard("Youth KOSTA Icebreaker", `${T("우리 조", "Our 조", "우리 조 · Our group")} · ${date}`, members);
      await saveBlob(blob, `tmi-jo-${auth.code}.png`, T("우리 조 카드", "Our 조 card"));
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        setCardMsg(T("카드를 저장하지 못했어요. 이 화면을 스크린샷으로 남겨 주세요.", "Couldn't save the card. Take a screenshot of this section instead."));
      }
    } finally {
      setCardBusy(false);
    }
  }

  async function wipe() {
    setError(null);
    try {
      await remove({ code: auth.code, hostKey: auth.hostKey! });
      navigate("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <>
      <div className="topbar">
        <span>{L("최종 결과", "Final")}</span>
        <span className="tag" style={{ alignSelf: "center" }}>{f.ranking.length}{T("명", " players", "명")}</span>
      </div>
      <h1>{L("순위", "Leaderboard")}</h1>

      <ol className="ranking">
        {f.ranking.map((p) => (
          <li key={p._id} className={`${p.isMe ? "me" : ""} ${p.score === f.ranking[0].score ? "first" : ""}`}>
            <span className="rank">{f.ranking.findIndex((q) => q.score === p.score) + 1}</span>
            <span className="who">{p.nickname}</span>
            <b>{p.score}</b>
          </li>
        ))}
      </ol>

      <div className="awards">
        <div className="card lemon">
          <small style={{ color: "var(--ink)" }}>{L("최고의 연기자", "Best fooler")}</small>
          <h3>{f.bestFooler ? f.bestFooler.nickname : T("없음!", "Nobody!")}</h3>
          <small style={{ color: "var(--ink)" }}>{f.bestFooler ? T(`한 라운드에 ${f.bestFooler.fooled}명 속임`, `fooled ${f.bestFooler.fooled} in one round`) : T("다들 너무 쉽게 들켰어요", "Everyone was too easy to guess")}</small>
        </div>
        <div className="card sky">
          <small style={{ color: "var(--ink)" }}>{L("매의 눈", "Sharpest eye")}</small>
          <h3>{f.sharpestEye ? f.sharpestEye.nickname : T("없음!", "Nobody!")}</h3>
          <small style={{ color: "var(--ink)" }}>{f.sharpestEye ? T(`첫 힌트에서 ${f.sharpestEye.count}번 맞힘`, `${f.sharpestEye.count} right on clue 1`) : T("첫 힌트에서 맞힌 사람 없음", "No first-clue guesses")}</small>
        </div>
      </div>

      <h2 className="sheet-title">{L("우리 조 스티커", "Our sticker sheet")}</h2>
      <div className="sheet">
        {f.stickers.map((s, i) => (
          <figure key={i} className={s.isMe ? "me" : ""}>
            <Sticker url={s.imageUrl} alt={s.name} size="100%" tilt={[-2, 2, -1, 1.5][i % 4]} />
            <figcaption>
              <b>{s.nickname}</b>
              <small>{s.name}</small>
            </figcaption>
          </figure>
        ))}
      </div>

      {mine && (
        <div className="stack">
          <button className="btn lemon" onClick={save}>
            {L("내 스티커 저장", "Save my sticker")}
          </button>
          {saveMsg && <p className="mute">{saveMsg}</p>}
        </div>
      )}

      <h2 className="sheet-title">{L("우리 조 카드", "Our 조 card")}</h2>
      <p className="mute">
        {T("게임 끝나도 서로 기억할 수 있게! 방이 삭제되기 전에 저장하세요.", "So you remember each other after the game. Save it before the room is deleted.")}
      </p>
      <div className="stack group-card">
        {f.stickers.map((s, i) => (
          <article key={i} className="card stack member">
            <div className="row" style={{ alignItems: "center" }}>
              <Sticker url={s.imageUrl} alt={s.name} size={72} />
              <div className="stack" style={{ gap: 0, flex: 1 }}>
                <h3>{s.nickname}</h3>
                <small>{s.name}</small>
              </div>
            </div>
            <div className="row wrap" style={{ gap: 6 }}>
              {traitsOf(s).map((t, k) => (
                <span key={k} className={`trait t${k % 4}`}>
                  {t.label} {t.value}
                </span>
              ))}
            </div>
            <ol className="clues-mini">
              {s.clues.map((c, k) => (
                <li key={k}>{c}</li>
              ))}
            </ol>
          </article>
        ))}
      </div>
      <div className="stack">
        <button className="btn" onClick={saveCard} disabled={cardBusy}>
          {cardBusy ? T("만드는 중…", "Making it…") : L("조 카드 저장", "Save our 조 card")}
        </button>
        {cardMsg && <p className="mute">{cardMsg}</p>}
      </div>

      {auth.hostKey && (
        <div className="card stack" style={{ marginTop: 8 }}>
          <b>{L("끝나면 데이터 삭제", "Delete when you're done")}</b>
          <p className="mute">{T("이 방의 답변, 캐릭터, 그림이 모두 지워져요. 먼저 모두 스티커와 조 카드를 저장하게 해 주세요.", "Removes every answer, character and picture from this room. Let everyone save their sticker and 조 card first.")}</p>
          {error && <p className="error">{error}</p>}
          {confirming ? (
            <div className="row">
              <button className="btn small secondary" onClick={() => setConfirming(false)}>
                {L("취소", "Cancel")}
              </button>
              <button className="btn small" onClick={wipe}>
                {L("정말 삭제", "Delete everything")}
              </button>
            </div>
          ) : (
            <button className="btn secondary" onClick={() => setConfirming(true)}>
              {L("방 삭제", "Delete room")}
            </button>
          )}
        </div>
      )}
    </>
  );
}
