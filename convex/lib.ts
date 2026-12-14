import { ConvexError } from "convex/values";
import type { QueryCtx } from "./_generated/server";

export const MAX_PLAYERS = 12;

// No I, O, 0 or 1: easy to misread on a phone.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";

export function randomCode(length = 4): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function randomToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

export async function roomByCode(ctx: QueryCtx, code: string) {
  return await ctx.db
    .query("rooms")
    .withIndex("by_code", (q) => q.eq("code", normalizeCode(code)))
    .unique();
}

export async function requireHost(ctx: QueryCtx, code: string, hostKey: string) {
  const room = await roomByCode(ctx, code);
  if (!room || room.hostKey !== hostKey) {
    throw new ConvexError("Not the host of this room");
  }
  return room;
}
