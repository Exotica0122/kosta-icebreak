import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Loading, Pill, Sticker } from "../components/bits";
import { errorMessage } from "../lib/session";

type Item = NonNullable<ReturnType<typeof useQuery<typeof api.characters.review>>>[number];

const STATUS: Record<string, { tone: "ok" | "wait" | "bad" | "plain"; label: string }> = {
  ANSWERING: { tone: "plain", label: "답하는 중 · Answering" },
  WRITING: { tone: "wait", label: "이야기 쓰는 중 · Writing" },
  DRAWING: { tone: "wait", label: "그리는 중 · Drawing" },
  READY: { tone: "wait", label: "검토 필요 · Review" },
  APPROVED: { tone: "ok", label: "승인 · Approved" },
  HIDDEN: { tone: "plain", label: "숨김 · Hidden" },
  FAILED: { tone: "bad", label: "실패 · Failed" },
};

export function HostReview({ code, hostKey }: { code: string; hostKey: string }) {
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
    pending > 0 ? `${pending} mask${pending > 1 ? "s" : ""} still need a decision` : approved < 3 ? "Approve at least 3 masks to start" : null;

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
        <span>조장 · Review</span>
        <span className="tag" style={{ alignSelf: "center" }}>
          {submitted} / {items.length} done
        </span>
      </div>
      <h2>가면 검토 · Check the masks</h2>
      <p className="mute">Nobody sees a mask until you approve it. Redo anything that feels off or too obvious, or hide it to leave that person out.</p>
      {testMode && <p className="notice">Test mode: placeholder writing and art. Real AI turns on once the API keys are set.</p>}

      <div className="stack">
        {items.map((item) => (
          <ReviewCard key={item.playerId} code={code} hostKey={hostKey} item={item} />
        ))}
      </div>

      <div className="spacer" />
      <div className="sticky-foot stack">
        {error && <p className="error">{error}</p>}
        {submitted < items.length && !blocker && (
          <p className="mute center-text">{items.length - submitted} still answering. They'll play without a mask if you start now.</p>
        )}
        <button className="btn" onClick={onStart} disabled={!!blocker || busy}>
          {blocker ?? `게임 시작 · Start (${approved} masks)`}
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
        <Pill tone={status.tone}>{status.label}</Pill>
      </div>
      {c && (c.status === "READY" || c.status === "APPROVED" || c.status === "HIDDEN") && (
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
          <small>Ask after: {c.askQuestion}</small>
        </>
      )}
      {c?.status === "FAILED" && <p className="error">{c.error}</p>}
      {error && <p className="error">{error}</p>}
      {c && (
        <div className="row wrap">
          {c.status !== "APPROVED" && (c.status === "READY" || c.status === "HIDDEN") && (
            <button className="btn small" onClick={() => run(() => setStatus({ code, hostKey, characterId: id, status: "APPROVED" }))}>
              승인 · Approve
            </button>
          )}
          {c.status === "APPROVED" && (
            <button className="btn small secondary" onClick={() => run(() => setStatus({ code, hostKey, characterId: id, status: "READY" }))}>
              취소 · Undo
            </button>
          )}
          {c.status !== "WRITING" && c.status !== "DRAWING" && (
            <button className="btn small secondary" onClick={() => run(() => regenerate({ code, hostKey, characterId: id }))}>
              다시 · Redo
            </button>
          )}
          {c.status !== "HIDDEN" && c.status !== "WRITING" && c.status !== "DRAWING" && (
            <button className="btn small secondary" onClick={() => run(() => setStatus({ code, hostKey, characterId: id, status: "HIDDEN" }))}>
              숨기기 · Hide
            </button>
          )}
        </div>
      )}
    </article>
  );
}
