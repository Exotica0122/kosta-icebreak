import { useEffect, useState, useSyncExternalStore } from "react";
import { useConvexConnectionState } from "convex/react";
import { setLang, T, useLang, type Lang } from "../lib/lang";

const OPTIONS: { value: Lang; label: string }[] = [
  { value: "both", label: "같이" },
  { value: "ko", label: "한국어" },
  { value: "en", label: "EN" },
];

export function LangToggle() {
  const lang = useLang();
  return (
    <div className="lang" role="group" aria-label="Language">
      {OPTIONS.map((o) => (
        <button key={o.value} type="button" aria-pressed={lang === o.value} className={lang === o.value ? "on" : ""} onClick={() => setLang(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function ConnectionBanner() {
  const state = useConvexConnectionState();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine);
  const down = !online || !state.isWebSocketConnected;
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!down) return;
    const id = setTimeout(() => setShow(true), state.hasEverConnected ? 1500 : 4000);
    return () => {
      clearTimeout(id);
      setShow(false);
    };
  }, [down, state.hasEverConnected]);

  if (!down || !show) return null;
  return (
    <div className="netbar" role="status">
      {state.hasEverConnected
        ? T("연결이 끊겼어요. 다시 연결하는 중… 답은 저장돼 있어요.", "Connection lost. Reconnecting… your answers are safe.")
        : T("연결하는 중… 와이파이를 확인해 주세요.", "Connecting… check your Wi-Fi.")}
    </div>
  );
}
