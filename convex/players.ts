import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { MAX_PLAYERS, canSeeRoom, cleanNickname, randomToken, requireHost, roomByCode } from "./lib";

async function addPlayer(ctx: MutationCtx, room: Doc<"rooms">, nickname: string) {
  const name = cleanNickname(nickname);
  if (name.length < 1 || name.length > 12) {
    throw new ConvexError("Nickname must be 1–12 characters");
  }
  const nicknameKey = name.toLowerCase();
  const taken = await ctx.db
    .query("players")
    .withIndex("by_room_and_nicknameKey", (q) => q.eq("roomId", room._id).eq("nicknameKey", nicknameKey))
    .unique();
  if (taken) throw new ConvexError("Someone already has that nickname");

  const existing = await ctx.db
    .query("players")
    .withIndex("by_room", (q) => q.eq("roomId", room._id))
    .take(MAX_PLAYERS);
  if (existing.length >= MAX_PLAYERS) throw new ConvexError("This room is full");

  const seatToken = randomToken();
  const playerId = await ctx.db.insert("players", { roomId: room._id, nickname: name, nicknameKey, seatToken, score: 0 });
  return { seatToken, playerId };
}

export const join = mutation({
  args: { code: v.string(), nickname: v.string() },
  returns: v.object({ seatToken: v.string() }),
  handler: async (ctx, { code, nickname }) => {
    const room = await roomByCode(ctx, code);
    if (!room) throw new ConvexError("No room with that code");
    if (room.phase !== "LOBBY" && room.phase !== "PROFILE") {
      throw new ConvexError("This game has already started");
    }
    const { seatToken } = await addPlayer(ctx, room, nickname);
    return { seatToken };
  },
});

export const hostJoin = mutation({
  args: { code: v.string(), hostKey: v.string(), nickname: v.string() },
  returns: v.object({ seatToken: v.string() }),
  handler: async (ctx, { code, hostKey, nickname }) => {
    const room = await requireHost(ctx, code, hostKey);
    if (room.phase !== "LOBBY") throw new ConvexError("Join before the TMI form starts");
    if (room.hostPlayerId) throw new ConvexError("You're already playing");
    const { seatToken, playerId } = await addPlayer(ctx, room, nickname);
    await ctx.db.patch(room._id, { hostPlayerId: playerId });
    return { seatToken };
  },
});

export const me = query({
  args: { code: v.string(), seatToken: v.string() },
  returns: v.union(
    v.null(),
    v.object({ _id: v.id("players"), nickname: v.string(), score: v.number() }),
  ),
  handler: async (ctx, { code, seatToken }) => {
    const room = await roomByCode(ctx, code);
    const player = await ctx.db
      .query("players")
      .withIndex("by_seatToken", (q) => q.eq("seatToken", seatToken))
      .unique();
    if (!room || !player || player.roomId !== room._id) return null;
    return { _id: player._id, nickname: player.nickname, score: player.score };
  },
});

export const list = query({
  args: { code: v.string(), seatToken: v.optional(v.string()), hostKey: v.optional(v.string()) },
  returns: v.array(v.object({ _id: v.id("players"), nickname: v.string() })),
  handler: async (ctx, { code, seatToken, hostKey }) => {
    const room = await roomByCode(ctx, code);
    if (!room || !(await canSeeRoom(ctx, room, { seatToken, hostKey }))) return [];
    const players = await ctx.db
      .query("players")
      .withIndex("by_room", (q) => q.eq("roomId", room._id))
      .take(MAX_PLAYERS);
    return players.map((p) => ({ _id: p._id, nickname: p.nickname }));
  },
});
