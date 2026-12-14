import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { phase } from "./schema";
import { randomCode, randomToken, requireHost, roomByCode } from "./lib";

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
  returns: v.union(v.null(), v.object({ code: v.string(), phase })),
  handler: async (ctx, { code }) => {
    const room = await roomByCode(ctx, code);
    return room && { code: room.code, phase: room.phase };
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
    const player = await ctx.db.get(playerId);
    if (player?.roomId === room._id) await ctx.db.delete(playerId);
    return null;
  },
});
