import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, mutation, query, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { characterStatus } from "./schema";
import { requireHost, requirePlayer, roomPlayers } from "./lib";

export async function startGeneration(ctx: MutationCtx, roomId: Id<"rooms">, playerId: Id<"players">) {
  const existing = await ctx.db
    .query("characters")
    .withIndex("by_player", (q) => q.eq("playerId", playerId))
    .unique();
  let characterId: Id<"characters">;
  let attempt = 1;
  if (existing) {
    attempt = existing.attempt + 1;
    if (existing.imageId) await ctx.storage.delete(existing.imageId);
    await ctx.db.replace(existing._id, { roomId, playerId, status: "WRITING", attempt });
    characterId = existing._id;
  } else {
    characterId = await ctx.db.insert("characters", { roomId, playerId, status: "WRITING", attempt });
  }
  await ctx.scheduler.runAfter(0, internal.gen.run, { characterId, attempt });
}

async function hostCharacter(ctx: MutationCtx, code: string, hostKey: string, characterId: Id<"characters">) {
  const room = await requireHost(ctx, code, hostKey);
  const character = await ctx.db.get(characterId);
  if (!character || character.roomId !== room._id) throw new ConvexError("Character not found");
  if (room.phase !== "PROFILE") throw new ConvexError("The game has already started");
  return { room, character };
}

const reviewItem = v.object({
  playerId: v.id("players"),
  hidden: v.boolean(),
  nickname: v.string(),
  answered: v.boolean(),
  character: v.union(
    v.null(),
    v.object({
      _id: v.id("characters"),
      status: characterStatus,
      name: v.optional(v.string()),
      nameEn: v.optional(v.string()),
      clues: v.optional(v.array(v.string())),
      askQuestion: v.optional(v.string()),
      imageUrl: v.union(v.null(), v.string()),
      testMode: v.boolean(),
      error: v.optional(v.string()),
    }),
  ),
});

export const review = query({
  args: { code: v.string(), hostKey: v.string() },
  returns: v.array(reviewItem),
  handler: async (ctx, { code, hostKey }) => {
    const room = await requireHost(ctx, code, hostKey);
    const players = await roomPlayers(ctx, room._id);
    return await Promise.all(
      players.map(async (p) => {
        const c = await ctx.db
          .query("characters")
          .withIndex("by_player", (q) => q.eq("playerId", p._id))
          .unique();
        // A host who also plays must not see anyone else's mask.
        const hidden = !!room.hostPlayerId && p._id !== room.hostPlayerId;
        return {
          playerId: p._id,
          hidden,
          nickname: p.nickname,
          answered: p.submittedAt !== undefined,
          character: c && {
            _id: c._id,
            status: c.status,
            name: hidden ? undefined : c.name,
            nameEn: hidden ? undefined : c.nameEn,
            clues: hidden ? undefined : c.clues,
            askQuestion: hidden ? undefined : c.askQuestion,
            imageUrl: !hidden && c.imageId ? await ctx.storage.getUrl(c.imageId) : null,
            testMode: c.testMode ?? false,
            error: c.error,
          },
        };
      }),
    );
  },
});

export const setStatus = mutation({
  args: {
    code: v.string(),
    hostKey: v.string(),
    characterId: v.id("characters"),
    status: v.union(v.literal("APPROVED"), v.literal("HIDDEN"), v.literal("READY")),
  },
  returns: v.null(),
  handler: async (ctx, { code, hostKey, characterId, status }) => {
    const { character } = await hostCharacter(ctx, code, hostKey, characterId);
    const done = character.status === "READY" || character.status === "APPROVED" || character.status === "HIDDEN";
    if (status !== "HIDDEN" && !done) throw new ConvexError("This mask isn't finished yet");
    if (status !== "HIDDEN" && !character.imageId) throw new ConvexError("This mask has no picture yet");
    await ctx.db.patch(characterId, { status });
    return null;
  },
});

export const regenerate = mutation({
  args: { code: v.string(), hostKey: v.string(), characterId: v.id("characters") },
  returns: v.null(),
  handler: async (ctx, { code, hostKey, characterId }) => {
    const { room, character } = await hostCharacter(ctx, code, hostKey, characterId);
    await startGeneration(ctx, room._id, character.playerId);
    return null;
  },
});

export const mine = query({
  args: { code: v.string(), seatToken: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      status: characterStatus,
      name: v.optional(v.string()),
      nameEn: v.optional(v.string()),
      imageUrl: v.union(v.null(), v.string()),
    }),
  ),
  handler: async (ctx, { code, seatToken }) => {
    const { player } = await requirePlayer(ctx, code, seatToken);
    const c = await ctx.db
      .query("characters")
      .withIndex("by_player", (q) => q.eq("playerId", player._id))
      .unique();
    if (!c) return null;
    return {
      status: c.status,
      name: c.name,
      nameEn: c.nameEn,
      imageUrl: c.imageId ? await ctx.storage.getUrl(c.imageId) : null,
    };
  },
});

export const genInput = internalQuery({
  args: { characterId: v.id("characters") },
  returns: v.union(
    v.null(),
    v.object({ attempt: v.number(), answers: v.record(v.string(), v.string()), names: v.array(v.string()) }),
  ),
  handler: async (ctx, { characterId }) => {
    const c = await ctx.db.get(characterId);
    if (!c) return null;
    const player = await ctx.db.get(c.playerId);
    if (!player) return null;
    const players = await roomPlayers(ctx, c.roomId);
    return { attempt: c.attempt, answers: player.answers ?? {}, names: players.map((p) => p.nickname) };
  },
});

export const saveStory = internalMutation({
  args: {
    characterId: v.id("characters"),
    attempt: v.number(),
    name: v.string(),
    nameEn: v.string(),
    clues: v.array(v.string()),
    askQuestion: v.string(),
    imagePrompt: v.string(),
    testMode: v.boolean(),
  },
  returns: v.boolean(),
  handler: async (ctx, { characterId, attempt, ...story }) => {
    const c = await ctx.db.get(characterId);
    if (!c || c.attempt !== attempt) return false;
    await ctx.db.patch(characterId, { ...story, status: "DRAWING" });
    return true;
  },
});

export const saveImage = internalMutation({
  args: { characterId: v.id("characters"), attempt: v.number(), imageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { characterId, attempt, imageId }) => {
    const c = await ctx.db.get(characterId);
    if (!c || c.attempt !== attempt) {
      await ctx.storage.delete(imageId);
      return null;
    }
    if (c.imageId && c.imageId !== imageId) await ctx.storage.delete(c.imageId);
    await ctx.db.patch(characterId, { imageId, status: "READY", error: undefined });
    return null;
  },
});

export const setFailed = internalMutation({
  args: { characterId: v.id("characters"), attempt: v.number(), error: v.string() },
  returns: v.null(),
  handler: async (ctx, { characterId, attempt, error }) => {
    const c = await ctx.db.get(characterId);
    if (!c || c.attempt !== attempt) return null;
    await ctx.db.patch(characterId, { status: "FAILED", error: error.slice(0, 300) });
    return null;
  },
});
