import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { MAX_ANSWER, PROFILE_PAGES, type Question } from "../../convex/questions";
import { Loading } from "../components/bits";
import { useNow } from "../lib/hooks";
import { errorMessage } from "../lib/session";
import { L, T, useLang } from "../lib/lang";

const PROFILE_MS = 3 * 60 * 1000;
const draftKey = (code: string) => `kosta.draft.${code}`;

function readDraft(code: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(draftKey(code)) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

export function ProfileForm({ code, seatToken, startedAt }: { code: string; seatToken: string; startedAt?: number }) {
  const mine = useQuery(api.profiles.mine, { code, seatToken });
  if (mine === undefined) return <Loading />;
  return <Form code={code} seatToken={seatToken} startedAt={startedAt} initial={{ ...mine.answers, ...readDraft(code) }} />;
}

function Form({ code, seatToken, startedAt, initial }: { code: string; seatToken: string; startedAt?: number; initial: Record<string, string> }) {
  const save = useMutation(api.profiles.save);
  const submit = useMutation(api.profiles.submit);
  const [answers, setAnswers] = useState(initial);
  const [pageIdx, setPageIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const now = useNow(true, 1000);

  const page = PROFILE_PAGES[pageIdx];
  const last = pageIdx === PROFILE_PAGES.length - 1;
  const pageDone = page.questions.every((q) => (answers[q.id] ?? "").trim());
  const left = startedAt ? Math.max(0, startedAt + PROFILE_MS - now) : null;

  useEffect(() => () => clearTimeout(timer.current), []);

  function set(id: string, value: string) {
    const next = { ...answers, [id]: value };
    setAnswers(next);
    localStorage.setItem(draftKey(code), JSON.stringify(next));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save({ code, seatToken, answers: next }).catch(() => {}), 700);
  }

  async function next() {
    setError(null);
    if (!last) {
      setPageIdx(pageIdx + 1);
      scrollTo({ top: 0 });
      return;
    }
    clearTimeout(timer.current);
    setBusy(true);
    try {
      await submit({ code, seatToken, answers });
      localStorage.removeItem(draftKey(code));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <>
      <div className="topbar">
        <span>
          TMI {pageIdx + 1} / {PROFILE_PAGES.length}
        </span>
        {left !== null && (
          <span className="tag" style={{ alignSelf: "center" }}>
            {left > 0 ? `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}` : L("천천히", "No rush")}
          </span>
        )}
      </div>
      <div className="dots" aria-hidden="true">
        {PROFILE_PAGES.map((_, i) => (
          <i key={i} className={i <= pageIdx ? "on" : ""} />
        ))}
      </div>
      <div>
        <h2>
          {L(page.ko, page.en)}
        </h2>
        <p className="mute">{T(page.noteKo, page.note)}</p>
      </div>

      {page.questions.map((q) => (
        <Field key={q.id} q={q} value={answers[q.id] ?? ""} onChange={(v) => set(q.id, v)} />
      ))}

      <p className="mute">{T("다른 사람 이름이나 외모 얘기는 빼주세요.", "Don't use anyone's name, and nothing about how you look.", "Don't use anyone's name, and nothing about how you look. · 다른 사람 이름이나 외모 얘기는 빼주세요.")}</p>
      {error && <p className="error">{error}</p>}
      <div className="row">
        {pageIdx > 0 && (
          <button className="btn secondary" style={{ flex: 1 }} onClick={() => setPageIdx(pageIdx - 1)} disabled={busy}>
            {L("이전", "Back")}
          </button>
        )}
        <button className="btn" style={{ flex: 2 }} onClick={next} disabled={!pageDone || busy}>
          {last ? (busy ? T("보내는 중…", "Sending…") : L("가면 만들기", "Make my mask")) : L("다음", "Next")}
        </button>
      </div>
    </>
  );
}

function Field({ q, value, onChange }: { q: Question; value: string; onChange: (v: string) => void }) {
  if (q.kind === "choice") {
    const compact = q.options!.length > 6;
    return (
      <fieldset className="card stack">
        <legend className="qlabel">
          <QLabel q={q} />
        </legend>
        <div className={`chips ${compact ? "many" : ""}`}>
          {q.options!.map((o) => (
            <button
              key={o.value}
              type="button"
              className={`chip ${value === o.value ? "on" : ""} ${o.value === "?" ? "wide" : ""}`}
              aria-pressed={value === o.value}
              onClick={() => onChange(o.value)}
            >
              {!o.labelKo ? o.label : compact && o.value !== "?" ? T(o.labelKo, o.label, o.labelKo) : L(o.labelKo, o.label)}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <label className="card stack">
      <span className="qlabel">
        <QLabel q={q} />
      </span>
      <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={MAX_ANSWER} placeholder={`${T("예:", "e.g.")} ${q.example}`} enterKeyHint="next" />
    </label>
  );
}

function QLabel({ q }: { q: Question }) {
  const lang = useLang();
  const shared = q.shared && <span className="shared-tag">{L("조 카드에 공개", "Shown on your group card")}</span>;
  if (lang === "ko") return <>{q.ko}{shared}</>;
  if (lang === "en") return <>{q.en}{shared}</>;
  return (
    <>
      {q.ko} <small>· {q.en}</small>
      {shared}
    </>
  );
}
