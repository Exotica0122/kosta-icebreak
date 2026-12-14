import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const phase = v.union(
  v.literal("LOBBY"),
  v.literal("PROFILE"),
  v.literal("REVIEW"),
  v.literal("ROUND"),
  v.literal("UNMASK"),
  v.literal("FINAL"),
);

export default defineSchema({
  rooms: defineTable({
    code: v.string(),
    hostKey: v.string(),
    phase,
  }).index("by_code", ["code"]),

  players: defineTable({
    roomId: v.id("rooms"),
    nickname: v.string(),
    nicknameKey: v.string(),
    seatToken: v.string(),
    score: v.number(),
  })
    .index("by_room", ["roomId"])
    .index("by_room_and_nicknameKey", ["roomId", "nicknameKey"])
    .index("by_seatToken", ["seatToken"]),
});
