import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { MaskFox } from "../components/MaskFox";
import { Sticker } from "../components/bits";

export function MaskWaiting({ code, seatToken }: { code: string; seatToken: string }) {
  const mine = useQuery(api.characters.mine, { code, seatToken });
  const ready = mine && mine.imageUrl && (mine.status === "READY" || mine.status === "APPROVED");

  return (
    <>
      <div className="topbar">
        <span>Room {code}</span>
      </div>
      {ready ? (
        <>
          <h2>네 가면이 완성됐어!</h2>
          <div className="center">
            <Sticker url={mine.imageUrl} alt={mine.nameEn ?? "Your character"} size={230} tilt={-3} />
          </div>
          <div className="card lemon tilt-l stack">
            <h3>{mine.name}</h3>
            <p>{mine.nameEn}</p>
          </div>
          <div className="card stack">
            <b>쉿, 비밀이야 · Keep it secret</b>
            <p>Don't show anyone your screen. When your mask comes up, play along and guess like everyone else.</p>
          </div>
        </>
      ) : (
        <>
          <h2>가면 만드는 중…</h2>
          <div className="center">
            <div className="card sky wobble" style={{ padding: 8, borderRadius: 32 }}>
              <MaskFox size={170} />
            </div>
          </div>
          <p className="center-text">
            Your answers are in. Your mask is being drawn. It takes about half a minute.
          </p>
        </>
      )}
      <div className="spacer" />
      <p className="mute center-text">조장이 게임을 시작하면 바로 넘어가요 · The game starts when your 조장 is ready.</p>
    </>
  );
}
