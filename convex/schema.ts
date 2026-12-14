import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const phase = v.union(
  v.literal("LOBBY"),
  v.literal("PROFILE"),
  v.literal("ROUND"),
  v.literal("UNMASK"),
  v.literal("FINAL"),
);

export const characterStatus = v.union(
  v.literal("WRITING"),
  v.literal("DRAWING"),
  v.literal("READY"),
  v.literal("APPROVED"),
  v.literal("HIDDEN"),
  v.literal("FAILED"),
);

export default defineSchema({
  rooms: defineTable({
    code: v.string(),
    hostKey: v.string(),
    phase,
    profileStartedAt: v.optional(v.number()),
    order: v.optional(v.array(v.id("characters"))),
    roundIdx: v.optional(v.number()),
    clueIdx: v.optional(v.number()),
    clueEndsAt: v.optional(v.number()),
    step: v.optional(v.number()),
    hostPlayerId: v.optional(v.id("players")),
  }).index("by_code", ["code"]),

  players: defineTable({
    roomId: v.id("rooms"),
    nickname: v.string(),
    nicknameKey: v.string(),
    seatToken: v.string(),
    score: v.number(),
    answers: v.optional(v.record(v.string(), v.string())),
    submittedAt: v.optional(v.number()),
  })
    .index("by_room", ["roomId"])
    .index("by_room_and_nicknameKey", ["roomId", "nicknameKey"])
    .index("by_seatToken", ["seatToken"]),

  characters: defineTable({
    roomId: v.id("rooms"),
    playerId: v.id("players"),
    status: characterStatus,
    attempt: v.number(),
    name: v.optional(v.string()),
    nameEn: v.optional(v.string()),
    clues: v.optional(v.array(v.string())),
    imagePrompt: v.optional(v.string()),
    askQuestion: v.optional(v.string()),
    imageId: v.optional(v.id("_storage")),
    testMode: v.optional(v.boolean()),
    error: v.optional(v.string()),
  })
    .index("by_room", ["roomId"])
    .index("by_player", ["playerId"]),

  guesses: defineTable({
    roomId: v.id("rooms"),
    roundIdx: v.number(),
    playerId: v.id("players"),
    targetId: v.id("players"),
    atClue: v.number(),
  })
    .index("by_room_round", ["roomId", "roundIdx"])
    .index("by_room_round_player", ["roomId", "roundIdx", "playerId"]),

  rounds: defineTable({
    roomId: v.id("rooms"),
    roundIdx: v.number(),
    characterId: v.id("characters"),
    maskPlayerId: v.id("players"),
    correct: v.array(v.object({ playerId: v.id("players"), atClue: v.number(), points: v.number() })),
    fooled: v.number(),
    foolPoints: v.number(),
  }).index("by_room_round", ["roomId", "roundIdx"]),
});
