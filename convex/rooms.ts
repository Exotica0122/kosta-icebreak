import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { phase } from "./schema";
import { randomCode, randomToken, requireHost, roomByCode, roomPlayers } from "./lib";
import { MIN_PLAYERS } from "./rules";

export const create = mutation({
  args: {},
  returns: v.object({ code: v.string(), hostKey: v.string() }),
  handler: async (ctx) => {
    let code = randomCode();
    for (let tries = 0; await roomByCode(ctx, code); tries++) {
      if (tries >= 20) throw new ConvexError("Couldn't make a room code. Try again.");
      code = randomCode();
    }
    const hostKey = randomToken();
    await ctx.db.insert("rooms", { code, hostKey, phase: "LOBBY" });
    return { code, hostKey };
  },
});

export const get = query({
  args: { code: v.string() },
  returns: v.union(
    v.null(),
    v.object({ code: v.string(), phase, profileStartedAt: v.optional(v.number()), hostPlays: v.boolean() }),
  ),
  handler: async (ctx, { code }) => {
    const room = await roomByCode(ctx, code);
    return (
      room && { code: room.code, phase: room.phase, profileStartedAt: room.profileStartedAt, hostPlays: !!room.hostPlayerId }
    );
  },
});

export const checkHost = query({
  args: { code: v.string(), hostKey: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { code, hostKey }) => {
    const room = await roomByCode(ctx, code);
    return room?.hostKey === hostKey;
  },
});

export const kick = mutation({
  args: { code: v.string(), hostKey: v.string(), playerId: v.id("players") },
  returns: v.null(),
  handler: async (ctx, { code, hostKey, playerId }) => {
    const room = await requireHost(ctx, code, hostKey);
    if (playerId === room.hostPlayerId) throw new ConvexError("That's you: you can't remove your own seat");
    const player = await ctx.db.get(playerId);
    if (player?.roomId === room._id) await ctx.db.delete(playerId);
    return null;
  },
});

export const startProfiles = mutation({
  args: { code: v.string(), hostKey: v.string() },
  returns: v.null(),
  handler: async (ctx, { code, hostKey }) => {
    const room = await requireHost(ctx, code, hostKey);
    if (room.phase !== "LOBBY") return null;
    const players = await roomPlayers(ctx, room._id);
    if (players.length < MIN_PLAYERS) throw new ConvexError(`You need at least ${MIN_PLAYERS} players to start`);
    await ctx.db.patch(room._id, { phase: "PROFILE", profileStartedAt: Date.now() });
    return null;
  },
});

async function deleteRoom(ctx: MutationCtx, roomId: Id<"rooms">) {
  for (const table of ["guesses", "rounds"] as const) {
    const rows = await ctx.db
      .query(table)
      .withIndex("by_room_round", (q) => q.eq("roomId", roomId))
      .take(1000);
    for (const row of rows) await ctx.db.delete(row._id);
  }
  const characters = await ctx.db
    .query("characters")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .take(50);
  for (const c of characters) {
    if (c.imageId) await ctx.storage.delete(c.imageId);
    await ctx.db.delete(c._id);
  }
  for (const p of await roomPlayers(ctx, roomId)) await ctx.db.delete(p._id);
  await ctx.db.delete(roomId);
}

export const remove = mutation({
  args: { code: v.string(), hostKey: v.string() },
  returns: v.null(),
  handler: async (ctx, { code, hostKey }) => {
    const room = await requireHost(ctx, code, hostKey);
    await deleteRoom(ctx, room._id);
    return null;
  },
});

const ROOM_TTL_MS = 3 * 24 * 60 * 60 * 1000;

export const cleanupOld = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const old = await ctx.db
      .query("rooms")
      .withIndex("by_creation_time", (q) => q.lt("_creationTime", Date.now() - ROOM_TTL_MS))
      .take(5);
    for (const room of old) await deleteRoom(ctx, room._id);
    if (old.length === 5) await ctx.scheduler.runAfter(0, internal.rooms.cleanupOld, {});
    return null;
  },
});
