import { ConvexError } from "convex/values";
import type { QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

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

export function cleanNickname(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .trim()
    .replace(/\s+/g, " ");
}

export async function canSeeRoom(
  ctx: QueryCtx,
  room: Doc<"rooms">,
  auth: { seatToken?: string; hostKey?: string },
) {
  if (auth.hostKey && auth.hostKey === room.hostKey) return true;
  if (!auth.seatToken) return false;
  const player = await ctx.db
    .query("players")
    .withIndex("by_seatToken", (q) => q.eq("seatToken", auth.seatToken!))
    .unique();
  return player?.roomId === room._id;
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

export async function requirePlayer(ctx: QueryCtx, code: string, seatToken: string) {
  const room = await roomByCode(ctx, code);
  const player = await ctx.db
    .query("players")
    .withIndex("by_seatToken", (q) => q.eq("seatToken", seatToken))
    .unique();
  if (!room || !player || player.roomId !== room._id) {
    throw new ConvexError("You're not in this room");
  }
  return { room, player };
}

export async function roomPlayers(ctx: QueryCtx, roomId: Id<"rooms">) {
  return await ctx.db
    .query("players")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .take(MAX_PLAYERS);
}
