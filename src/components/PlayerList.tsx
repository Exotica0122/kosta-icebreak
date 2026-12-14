import { L, T } from "../lib/lang";
import type { Id } from "../../convex/_generated/dataModel";

const DOTS = ["#ffe14d", "#7cc6ff", "#ff5a3c", "#ff9db0", "#9be15d", "#c7a6ff"];

type Props = {
  players: { _id: Id<"players">; nickname: string }[];
  meId?: Id<"players">;
  onKick?: (id: Id<"players">, nickname: string) => void;
};

export function PlayerList({ players, meId, onKick }: Props) {
  if (players.length === 0) {
    return <p className="empty">{L("아직 아무도 없어요", "Nobody here yet")}</p>;
  }
  return (
    <ul className="players">
      {players.map((p, i) => (
        <li key={p._id} className={`sticker-in ${p._id === meId ? "me" : ""}`}>
          <i className="dot" style={{ background: DOTS[i % DOTS.length] }} />
          <span>{p.nickname}</span>
          {onKick && (
            <button type="button" aria-label={T(`${p.nickname} 내보내기`, `Remove ${p.nickname}`)} onClick={() => onKick(p._id, p.nickname)}>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M2 2l10 10M12 2L2 12" stroke="#161616" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
