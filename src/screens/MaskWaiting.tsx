import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { MaskFox } from "../components/MaskFox";
import { Sticker } from "../components/bits";
import { L, T, useLang } from "../lib/lang";

export function MaskWaiting({ code, seatToken }: { code: string; seatToken: string }) {
  const mine = useQuery(api.characters.mine, { code, seatToken });
  const lang = useLang();
  const ready = mine && mine.imageUrl && (mine.status === "READY" || mine.status === "APPROVED");

  return (
    <>
      <div className="topbar">
        <span>{T("방", "Room")} {code}</span>
      </div>
      {ready ? (
        <>
          <h2>{T("네 가면이 완성됐어!", "Your mask is ready!", "네 가면이 완성됐어!")}</h2>
          <div className="center">
            <Sticker url={mine.imageUrl} alt={mine.nameEn ?? T("내 캐릭터", "Your character")} size={230} tilt={-3} />
          </div>
          <div className="card lemon tilt-l stack">
            <h3>{lang === "en" ? mine.nameEn : mine.name}</h3>
            {lang === "both" && <p>{mine.nameEn}</p>}
          </div>
          <div className="card stack">
            <b>{L("쉿, 비밀이야", "Keep it secret")}</b>
            <p>{T("아무한테도 화면 보여주지 마! 내 가면이 나오면 모르는 척 다른 친구들처럼 맞히는 척해요.", "Don't show anyone your screen. When your mask comes up, play along and guess like everyone else.")}</p>
          </div>
        </>
      ) : (
        <>
          <h2>{T("가면 만드는 중…", "Making your mask…", "가면 만드는 중…")}</h2>
          <div className="center">
            <div className="card sky wobble" style={{ padding: 8, borderRadius: 32 }}>
              <MaskFox size={170} />
            </div>
          </div>
          <p className="center-text">
            {T("답변 완료! 가면을 그리고 있어요. 30초 정도 걸려요.", "Your answers are in. Your mask is being drawn. It takes about half a minute.")}
          </p>
        </>
      )}
      <div className="spacer" />
      <p className="mute center-text">{L("조장이 게임을 시작하면 바로 넘어가요", "The game starts when your 조장 is ready.")}</p>
    </>
  );
}
