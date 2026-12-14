import { useSyncExternalStore } from "react";

export type Lang = "both" | "ko" | "en";
const KEY = "kosta.lang";
const listeners = new Set<() => void>();

function read(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    return v === "ko" || v === "en" ? v : "both";
  } catch {
    return "both";
  }
}

let current: Lang = read();

export function setLang(lang: Lang) {
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // private mode: keep it for this visit only
  }
  document.documentElement.lang = lang === "en" ? "en" : "ko";
  listeners.forEach((l) => l());
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

/** Short label; shows "ko · en" in both mode. */
export function L(ko: string, en: string): string {
  return current === "ko" ? ko : current === "en" ? en : `${ko} · ${en}`;
}

/** Sentence; shows `both` (English by default) in both mode. */
export function T(ko: string, en: string, both: string = en): string {
  return current === "ko" ? ko : current === "en" ? en : both;
}
