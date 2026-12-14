import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Loading, Sticker } from "../components/bits";
import { type Auth } from "../lib/hooks";
import { navigate } from "../lib/route";
import { errorMessage } from "../lib/session";
import { L, T } from "../lib/lang";

export function Final({ auth }: { auth: Auth }) {
  const f = useQuery(api.game.final, auth);
  const remove = useMutation(api.rooms.remove);
  const [confirming, setConfirming] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!f) return <Loading />;

  const mine = f.stickers.find((s) => s.isMe);

  async function save() {
    if (!mine?.imageUrl) return;
    setSaveMsg(null);
    try {
      const blob = await (await fetch(mine.imageUrl)).blob();
      const ext = blob.type.includes("svg") ? "svg" : blob.type.includes("png") ? "png" : "webp";
      const file = new File([blob], `tmi-mask.${ext}`, { type: blob.type });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: mine.name });
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setSaveMsg(T("자동 저장이 안 됐어요. 스티커를 꾹 눌러서 저장하세요.", "Couldn't save automatically. Press and hold the sticker to save it."));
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

      {auth.hostKey && (
        <div className="card stack" style={{ marginTop: 8 }}>
          <b>{L("끝나면 데이터 삭제", "Delete when you're done")}</b>
          <p className="mute">{T("이 방의 답변, 캐릭터, 그림이 모두 지워져요. 먼저 모두 스티커를 저장하게 해 주세요.", "Removes every answer, character and picture from this room. Let everyone save their sticker first.")}</p>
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
