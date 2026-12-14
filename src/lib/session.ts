import { ConvexError } from "convex/values";

const hostKeyName = (code: string) => `kosta.host.${code}`;
const seatKeyName = (code: string) => `kosta.seat.${code}`;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private mode: the seat lasts only for this tab.
  }
}

export const getHostKey = (code: string) => read(hostKeyName(code));
export const setHostKey = (code: string, key: string) => write(hostKeyName(code), key);
export const getSeatToken = (code: string) => read(seatKeyName(code));
export const setSeatToken = (code: string, token: string | null) => write(seatKeyName(code), token);

export function errorMessage(e: unknown): string {
  if (e instanceof ConvexError && typeof e.data === "string") return e.data;
  return "Something went wrong. Check your connection and try again.";
}

export const joinUrl = (code: string) => `${location.origin}/?room=${code}`;
