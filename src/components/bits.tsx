import { L, T } from "../lib/lang";
export function Sticker({ url, alt, size, tilt = 0 }: { url: string | null; alt: string; size: number | string; tilt?: number }) {
  return (
    <div className="sticker" style={{ width: size, transform: `rotate(${tilt}deg)` }}>
      {url ? <img src={url} alt={alt} /> : <div className="sticker-blank" aria-label={T("그림 준비 중", "Picture coming")} />}
    </div>
  );
}

export function Pill({ tone, children }: { tone: "ok" | "wait" | "bad" | "plain"; children: React.ReactNode }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

export function Loading() {
  return <p className="mute">{L("불러오는 중…", "Loading…")}</p>;
}
