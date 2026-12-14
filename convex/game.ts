import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { canSeeRoom, requireHost, requirePlayer, roomByCode, roomPlayers } from "./lib";
import { MIN_PLAYERS } from "./rules";
import { SHARED_QUESTIONS } from "./questions";

export const CLUE_MS = 35_000;
const POINTS = [0, 300, 200, 100];
const FOOL_POINTS = 100;
const FOOL_CAP = 400;

async function startClue(ctx: MutationCtx, room: Doc<"rooms">, patch: Partial<Doc<"rooms">>) {
  const step = (room.step ?? 0) + 1;
  await ctx.db.patch(room._id, { ...patch, step, clueEndsAt: Date.now() + CLUE_MS });
  await ctx.scheduler.runAfter(CLUE_MS, internal.game.tick, { roomId: room._id, step });
}

async function advance(ctx: MutationCtx, room: Doc<"rooms">) {
  const clueIdx = room.clueIdx ?? 1;
  if (clueIdx < 3) {
    await startClue(ctx, room, { clueIdx: clueIdx + 1 });
    return;
  }
  await scoreRound(ctx, room);
  await ctx.db.patch(room._id, { phase: "UNMASK", clueEndsAt: undefined, step: (room.step ?? 0) + 1 });
}

async function scoreRound(ctx: MutationCtx, room: Doc<"rooms">) {
  const roundIdx = room.roundIdx ?? 0;
  const characterId = room.order![roundIdx];
  const character = (await ctx.db.get(characterId))!;
  const maskPlayerId = character.playerId;
  const guesses = await ctx.db
    .query("guesses")
    .withIndex("by_room_round", (q) => q.eq("roomId", room._id).eq("roundIdx", roundIdx))
    .take(50);

  const correct: { playerId: Id<"players">; atClue: number; points: number }[] = [];
  let fooled = 0;
  for (const g of guesses) {
    if (g.playerId === maskPlayerId) continue;
    if (g.targetId === maskPlayerId) {
      const points = POINTS[g.atClue] ?? 100;
      correct.push({ playerId: g.playerId, atClue: g.atClue, points });
      const player = await ctx.db.get(g.playerId);
      if (player) await ctx.db.patch(player._id, { score: player.score + points });
    } else {
      fooled++;
    }
  }
  const foolPoints = Math.min(FOOL_CAP, fooled * FOOL_POINTS);
  const mask = await ctx.db.get(maskPlayerId);
  if (mask && foolPoints > 0) await ctx.db.patch(mask._id, { score: mask.score + foolPoints });

  correct.sort((a, b) => a.atClue - b.atClue);
  await ctx.db.insert("rounds", { roomId: room._id, roundIdx, characterId, maskPlayerId, correct, fooled, foolPoints });
}

export const tick = internalMutation({
  args: { roomId: v.id("rooms"), step: v.number() },
  returns: v.null(),
  handler: async (ctx, { roomId, step }) => {
    const room = await ctx.db.get(roomId);
    if (!room || room.phase !== "ROUND" || room.step !== step) return null;
    await advance(ctx, room);
    return null;
  },
});

export const start = mutation({
  args: { code: v.string(), hostKey: v.string() },
  returns: v.null(),
  handler: async (ctx, { code, hostKey }) => {
    const room = await requireHost(ctx, code, hostKey);
    if (room.phase !== "PROFILE") return null;
    const characters = await ctx.db
      .query("characters")
      .withIndex("by_room", (q) => q.eq("roomId", room._id))
      .take(20);
    const undecided = characters.filter((c) => c.status !== "APPROVED" && c.status !== "HIDDEN");
    if (undecided.length > 0) throw new ConvexError("Approve or hide every mask first");
    const order = characters.filter((c) => c.status === "APPROVED").map((c) => c._id);
    if (order.length < MIN_PLAYERS) throw new ConvexError(`You need at least ${MIN_PLAYERS} approved masks`);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    await startClue(ctx, room, { phase: "ROUND", order, roundIdx: 0, clueIdx: 1 });
    return null;
  },
});

export const nextClue = mutation({
  args: { code: v.string(), hostKey: v.string(), step: v.number() },
  returns: v.null(),
  handler: async (ctx, { code, hostKey, step }) => {
    const room = await requireHost(ctx, code, hostKey);
    if (room.phase !== "ROUND" || room.step !== step) return null;
    await advance(ctx, room);
    return null;
  },
});

export const nextRound = mutation({
  args: { code: v.string(), hostKey: v.string(), step: v.number() },
  returns: v.null(),
  handler: async (ctx, { code, hostKey, step }) => {
    const room = await requireHost(ctx, code, hostKey);
    if (room.phase !== "UNMASK" || room.step !== step) return null;
    const next = (room.roundIdx ?? 0) + 1;
    if (next >= (room.order?.length ?? 0)) {
      await ctx.db.patch(room._id, { phase: "FINAL", step: (room.step ?? 0) + 1 });
      return null;
    }
    await startClue(ctx, room, { phase: "ROUND", roundIdx: next, clueIdx: 1 });
    return null;
  },
});

const LATE_GRACE_MS = 4000;

// A first guess that reaches the server just after the next clue opened scores at the clue the player saw.
function clueForGuess(room: Doc<"rooms">, seenClue?: number): number {
  const current = room.clueIdx ?? 1;
  if (seenClue !== current - 1 || !room.clueEndsAt) return current;
  const openedAt = room.clueEndsAt - CLUE_MS;
  return Date.now() - openedAt <= LATE_GRACE_MS ? seenClue : current;
}

export const guess = mutation({
  args: {
    code: v.string(),
    seatToken: v.string(),
    targetId: v.id("players"),
    seenRound: v.optional(v.number()),
    seenClue: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, { code, seatToken, targetId, seenRound, seenClue }) => {
    const { room, player } = await requirePlayer(ctx, code, seatToken);
    if (room.phase !== "ROUND") throw new ConvexError("Guessing is closed");
    const roundIdx = room.roundIdx ?? 0;
    if (seenRound !== undefined && seenRound !== roundIdx) return null;
    const character = await ctx.db.get(room.order![roundIdx]);
    if (!character) throw new ConvexError("Round not found");
    if (character.playerId === player._id) throw new ConvexError("You can't guess your own mask");
    const target = await ctx.db.get(targetId);
    if (!target || target.roomId !== room._id || target._id === player._id) {
      throw new ConvexError("Pick someone else in your 조");
    }
    const existing = await ctx.db
      .query("guesses")
      .withIndex("by_room_round_player", (q) =>
        q.eq("roomId", room._id).eq("roundIdx", roundIdx).eq("playerId", player._id),
      )
      .unique();
    if (!existing) {
      const atClue = clueForGuess(room, seenClue);
      await ctx.db.insert("guesses", { roomId: room._id, roundIdx, playerId: player._id, targetId, atClue });
    } else if (existing.targetId !== targetId) {
      await ctx.db.patch(existing._id, { targetId, atClue: room.clueIdx ?? 1 });
    }
    return null;
  },
});

const auth = { code: v.string(), seatToken: v.optional(v.string()), hostKey: v.optional(v.string()) };

async function viewer(ctx: QueryCtx, args: { code: string; seatToken?: string; hostKey?: string }) {
  const room = await roomByCode(ctx, args.code);
  if (!room || !(await canSeeRoom(ctx, room, args))) return null;
  let me: Doc<"players"> | null = null;
  if (args.seatToken) {
    me = await ctx.db
      .query("players")
      .withIndex("by_seatToken", (q) => q.eq("seatToken", args.seatToken!))
      .unique();
  }
  return { room, me };
}

async function upcomingImages(ctx: QueryCtx, ids: Id<"characters">[]): Promise<string[]> {
  const urls: string[] = [];
  for (const id of ids) {
    const c = await ctx.db.get(id);
    const url = c?.imageId ? await ctx.storage.getUrl(c.imageId) : null;
    if (url) urls.push(url);
  }
  return urls;
}

export const round = query({
  args: auth,
  returns: v.union(
    v.null(),
    v.object({
      step: v.number(),
      roundIdx: v.number(),
      total: v.number(),
      clueIdx: v.number(),
      clueEndsAt: v.union(v.null(), v.number()),
      name: v.string(),
      nameEn: v.string(),
      imageUrl: v.union(v.null(), v.string()),
      upcomingImageUrls: v.array(v.string()),
      clues: v.array(v.string()),
      guessed: v.number(),
      guessers: v.number(),
      isMask: v.boolean(),
      meId: v.union(v.null(), v.id("players")),
      myGuess: v.union(v.null(), v.object({ targetId: v.id("players"), atClue: v.number() })),
      players: v.array(v.object({ _id: v.id("players"), nickname: v.string() })),
    }),
  ),
  handler: async (ctx, args) => {
    const view = await viewer(ctx, args);
    if (!view) return null;
    const { room, me } = view;
    if ((room.phase !== "ROUND" && room.phase !== "UNMASK") || !room.order) return null;
    const roundIdx = room.roundIdx ?? 0;
    const character = await ctx.db.get(room.order[roundIdx]);
    if (!character) return null;
    const clueIdx = room.phase === "UNMASK" ? 3 : (room.clueIdx ?? 1);
    const players = await roomPlayers(ctx, room._id);
    const guesses = await ctx.db
      .query("guesses")
      .withIndex("by_room_round", (q) => q.eq("roomId", room._id).eq("roundIdx", roundIdx))
      .take(50);
    const mine = me ? guesses.find((g) => g.playerId === me._id) : undefined;
    return {
      step: room.step ?? 0,
      roundIdx,
      total: room.order.length,
      clueIdx,
      clueEndsAt: room.phase === "ROUND" ? (room.clueEndsAt ?? null) : null,
      name: character.name ?? "",
      nameEn: character.nameEn ?? "",
      imageUrl: character.imageId ? await ctx.storage.getUrl(character.imageId) : null,
      upcomingImageUrls: await upcomingImages(ctx, room.order.slice(roundIdx + 1)),
      clues: (character.clues ?? []).slice(0, clueIdx),
      guessed: guesses.length,
      guessers: Math.max(players.length - 1, 0),
      isMask: me?._id === character.playerId,
      meId: me?._id ?? null,
      myGuess: mine ? { targetId: mine.targetId, atClue: mine.atClue } : null,
      players: players.map((p) => ({ _id: p._id, nickname: p.nickname })),
    };
  },
});

export const reveal = query({
  args: auth,
  returns: v.union(
    v.null(),
    v.object({
      step: v.number(),
      roundIdx: v.number(),
      total: v.number(),
      maskNickname: v.string(),
      maskIsMe: v.boolean(),
      name: v.string(),
      imageUrl: v.union(v.null(), v.string()),
      askQuestion: v.string(),
      correct: v.array(v.object({ nickname: v.string(), atClue: v.number(), points: v.number(), isMe: v.boolean() })),
      fooled: v.number(),
      foolPoints: v.number(),
      myResult: v.union(v.literal("mask"), v.literal("correct"), v.literal("wrong"), v.literal("none"), v.literal("host")),
    }),
  ),
  handler: async (ctx, args) => {
    const view = await viewer(ctx, args);
    if (!view) return null;
    const { room, me } = view;
    if (room.phase !== "UNMASK") return null;
    const roundIdx = room.roundIdx ?? 0;
    const result = await ctx.db
      .query("rounds")
      .withIndex("by_room_round", (q) => q.eq("roomId", room._id).eq("roundIdx", roundIdx))
      .unique();
    if (!result) return null;
    const character = await ctx.db.get(result.characterId);
    const mask = await ctx.db.get(result.maskPlayerId);
    const correct = await Promise.all(
      result.correct.map(async (c) => ({
        nickname: (await ctx.db.get(c.playerId))?.nickname ?? "?",
        atClue: c.atClue,
        points: c.points,
        isMe: me?._id === c.playerId,
      })),
    );
    let myResult: "mask" | "correct" | "wrong" | "none" | "host" = "host";
    if (me) {
      if (me._id === result.maskPlayerId) myResult = "mask";
      else if (result.correct.some((c) => c.playerId === me._id)) myResult = "correct";
      else {
        const g = await ctx.db
          .query("guesses")
          .withIndex("by_room_round_player", (q) =>
            q.eq("roomId", room._id).eq("roundIdx", roundIdx).eq("playerId", me._id),
          )
          .unique();
        myResult = g ? "wrong" : "none";
      }
    }
    return {
      step: room.step ?? 0,
      roundIdx,
      total: room.order?.length ?? 0,
      maskNickname: mask?.nickname ?? "?",
      maskIsMe: me?._id === result.maskPlayerId,
      name: character?.name ?? "",
      imageUrl: character?.imageId ? await ctx.storage.getUrl(character.imageId) : null,
      askQuestion: character?.askQuestion ?? "",
      correct,
      fooled: result.fooled,
      foolPoints: result.foolPoints,
      myResult,
    };
  },
});

export const final = query({
  args: auth,
  returns: v.union(
    v.null(),
    v.object({
      ranking: v.array(v.object({ _id: v.id("players"), nickname: v.string(), score: v.number(), isMe: v.boolean() })),
      bestFooler: v.union(v.null(), v.object({ nickname: v.string(), fooled: v.number() })),
      sharpestEye: v.union(v.null(), v.object({ nickname: v.string(), count: v.number() })),
      stickers: v.array(
        v.object({
          nickname: v.string(),
          name: v.string(),
          nameEn: v.string(),
          imageUrl: v.union(v.null(), v.string()),
          isMe: v.boolean(),
          clues: v.array(v.string()),
          traits: v.record(v.string(), v.string()),
        }),
      ),
    }),
  ),
  handler: async (ctx, args) => {
    const view = await viewer(ctx, args);
    if (!view) return null;
    const { room, me } = view;
    if (room.phase !== "FINAL") return null;
    const players = await roomPlayers(ctx, room._id);
    const nick = new Map(players.map((p) => [p._id, p.nickname]));
    const byId = new Map(players.map((p) => [p._id, p]));
    const rounds = await ctx.db
      .query("rounds")
      .withIndex("by_room_round", (q) => q.eq("roomId", room._id))
      .take(20);

    let bestFooler: { nickname: string; fooled: number } | null = null;
    const clueOne = new Map<Id<"players">, number>();
    for (const r of rounds) {
      if (r.fooled > 0 && (!bestFooler || r.fooled > bestFooler.fooled)) {
        bestFooler = { nickname: nick.get(r.maskPlayerId) ?? "?", fooled: r.fooled };
      }
      for (const c of r.correct) if (c.atClue === 1) clueOne.set(c.playerId, (clueOne.get(c.playerId) ?? 0) + 1);
    }
    let sharpestEye: { nickname: string; count: number } | null = null;
    for (const [id, count] of clueOne) {
      if (!sharpestEye || count > sharpestEye.count) sharpestEye = { nickname: nick.get(id) ?? "?", count };
    }

    const stickers = await Promise.all(
      (room.order ?? []).map(async (id) => {
        const c = await ctx.db.get(id);
        const answers = (c && byId.get(c.playerId)?.answers) ?? {};
        const traits: Record<string, string> = {};
        for (const q of SHARED_QUESTIONS) if (answers[q.id]) traits[q.id] = answers[q.id];
        return {
          nickname: (c && nick.get(c.playerId)) ?? "?",
          name: c?.name ?? "",
          nameEn: c?.nameEn ?? "",
          imageUrl: c?.imageId ? await ctx.storage.getUrl(c.imageId) : null,
          isMe: !!c && me?._id === c.playerId,
          clues: c?.clues ?? [],
          traits,
        };
      }),
    );

    return {
      ranking: [...players]
        .sort((a, b) => b.score - a.score)
        .map((p) => ({ _id: p._id, nickname: p.nickname, score: p.score, isMe: me?._id === p._id })),
      bestFooler,
      sharpestEye,
      stickers,
    };
  },
});
