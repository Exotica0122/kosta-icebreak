import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { MIN_PLAYERS } from "../../convex/rules";
import type { Id } from "../../convex/_generated/dataModel";
import { Loading, Pill, Sticker } from "../components/bits";
import { errorMessage } from "../lib/session";
import { L, T } from "../lib/lang";

type Item = NonNullable<ReturnType<typeof useQuery<typeof api.characters.review>>>[number];

const STATUS: Record<string, { tone: "ok" | "wait" | "bad" | "plain"; ko: string; en: string }> = {
  ANSWERING: { tone: "plain", ko: "답하는 중", en: "Answering" },
  WRITING: { tone: "wait", ko: "이야기 쓰는 중", en: "Writing" },
  DRAWING: { tone: "wait", ko: "그리는 중", en: "Drawing" },
  READY: { tone: "wait", ko: "검토 필요", en: "Review" },
  APPROVED: { tone: "ok", ko: "승인", en: "Approved" },
  HIDDEN: { tone: "plain", ko: "숨김", en: "Hidden" },
  FAILED: { tone: "bad", ko: "실패", en: "Failed" },
};

export function HostReview({ code, hostKey, playing = false }: { code: string; hostKey: string; playing?: boolean }) {
  const items = useQuery(api.characters.review, { code, hostKey });
  const start = useMutation(api.game.start);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (items === undefined) return <Loading />;

  const submitted = items.filter((i) => i.answered).length;
  const approved = items.filter((i) => i.character?.status === "APPROVED").length;
  const pending = items.filter((i) => i.character && !["APPROVED", "HIDDEN"].includes(i.character.status)).length;
  const testMode = items.some((i) => i.character?.testMode);
  const blocker =
    pending > 0
      ? T(`가면 ${pending}개를 아직 결정해야 해요`, `${pending} mask${pending > 1 ? "s" : ""} still need a decision`)
      : approved < MIN_PLAYERS
        ? T(`가면을 ${MIN_PLAYERS}개 이상 승인해야 시작할 수 있어요`, `Approve at least ${MIN_PLAYERS} masks to start`)
        : null;

  async function onStart() {
    setBusy(true);
    setError(null);
    try {
      await start({ code, hostKey });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <>
      <div className="topbar">
        <span>{L("조장", "Review")}</span>
        <span className="tag" style={{ alignSelf: "center" }}>
          {submitted} / {items.length} {T("완료", "done")}
        </span>
      </div>
      <h2>{L("가면 검토", "Check the masks")}</h2>
      <p className="mute">{T("승인하기 전엔 아무도 가면을 못 봐요. 이상하거나 너무 뻔하면 다시 만들고, 빼고 싶으면 숨기세요.", "Nobody sees a mask until you approve it. Redo anything that feels off or too obvious, or hide it to leave that person out.")}</p>
      {playing && (
        <p className="notice">
          {T(
            "같이 플레이하니까 다른 친구들의 가면은 비밀이에요. AI가 친절하게 쓰도록 돼 있어요. 친구가 원하면 다시 만들거나 숨길 수 있어요.",
            "You're playing too, so everyone else's mask stays secret from you. The AI is set to keep them kind. If a friend asks, you can still redo or hide theirs.",
          )}
        </p>
      )}
      {testMode && <p className="notice">{T("테스트 모드: 임시 글과 그림이에요. API 키를 넣으면 진짜 AI가 켜져요.", "Test mode: placeholder writing and art. Real AI turns on once the API keys are set.")}</p>}

      <div className="stack review-grid">
        {items.map((item) => (
          <ReviewCard key={item.playerId} code={code} hostKey={hostKey} item={item} />
        ))}
      </div>

      <div className="spacer" />
      <div className="sticky-foot stack">
        {error && <p className="error">{error}</p>}
        {submitted < items.length && !blocker && (
          <p className="mute center-text">{T(`${items.length - submitted}명이 아직 답하는 중이에요. 지금 시작하면 가면 없이 참여해요.`, `${items.length - submitted} still answering. They'll play without a mask if you start now.`)}</p>
        )}
        <button className="btn" onClick={onStart} disabled={!!blocker || busy}>
          {blocker ?? L(`게임 시작 (${approved}개)`, `Start (${approved} masks)`)}
        </button>
      </div>
    </>
  );
}

function ReviewCard({ code, hostKey, item }: { code: string; hostKey: string; item: Item }) {
  const setStatus = useMutation(api.characters.setStatus);
  const regenerate = useMutation(api.characters.regenerate);
  const [error, setError] = useState<string | null>(null);
  const c = item.character;
  const status = STATUS[c?.status ?? "ANSWERING"];

  async function run(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  const id = c?._id as Id<"characters">;

  return (
    <article className={`card stack review ${c?.status === "HIDDEN" ? "dim" : ""}`}>
      <div className="row">
        <b style={{ flex: 1, fontFamily: "var(--display)", fontSize: 19 }}>{item.nickname}</b>
        <Pill tone={status.tone}>{L(status.ko, status.en)}</Pill>
      </div>
      {c && item.hidden && (c.status === "READY" || c.status === "APPROVED" || c.status === "HIDDEN") && (
        <p className="mute">{T("가면 준비 완료 · 내용은 비밀", "Mask ready · contents hidden")}</p>
      )}
      {c && !item.hidden && (c.status === "READY" || c.status === "APPROVED" || c.status === "HIDDEN") && (
        <>
          <div className="row" style={{ alignItems: "flex-start" }}>
            <Sticker url={c.imageUrl} alt={c.nameEn ?? ""} size={104} />
            <div className="stack" style={{ gap: 2, flex: 1 }}>
              <b>{c.name}</b>
              <small>{c.nameEn}</small>
            </div>
          </div>
          <ol className="clues-mini">
            {c.clues?.map((clue, i) => (
              <li key={i}>{clue}</li>
            ))}
          </ol>
          <small>{T("공개 후 질문", "Ask after")}: {c.askQuestion}</small>
        </>
      )}
      {c?.status === "FAILED" && <p className="error">{c.error}</p>}
      {error && <p className="error">{error}</p>}
      {c && (
        <div className="row wrap">
          {c.status !== "APPROVED" && (c.status === "READY" || c.status === "HIDDEN") && (
            <button className="btn small" onClick={() => run(() => setStatus({ code, hostKey, characterId: id, status: "APPROVED" }))}>
              {L("승인", "Approve")}
            </button>
          )}
          {c.status === "APPROVED" && (
            <button className="btn small secondary" onClick={() => run(() => setStatus({ code, hostKey, characterId: id, status: "READY" }))}>
              {L("취소", "Undo")}
            </button>
          )}
          {c.status !== "WRITING" && c.status !== "DRAWING" && (
            <button className="btn small secondary" onClick={() => run(() => regenerate({ code, hostKey, characterId: id }))}>
              {L("다시", "Redo")}
            </button>
          )}
          {c.status !== "HIDDEN" && c.status !== "WRITING" && c.status !== "DRAWING" && (
            <button className="btn small secondary" onClick={() => run(() => setStatus({ code, hostKey, characterId: id, status: "HIDDEN" }))}>
              {L("숨기기", "Hide")}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
