import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireHost, requirePlayer, roomPlayers } from "./lib";
import { MAX_ANSWER, QUESTIONS, isComplete } from "./questions";
import { startGeneration } from "./characters";

function clean(answers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of QUESTIONS) {
    const raw = answers[q.id];
    if (typeof raw !== "string") continue;
    const value = raw.normalize("NFKC").replace(/[\p{Cc}\p{Cf}]/gu, "").slice(0, MAX_ANSWER);
    if (q.kind === "choice" && !q.options?.some((o) => o.value === value)) continue;
    out[q.id] = value;
  }
  return out;
}

export const mine = query({
  args: { code: v.string(), seatToken: v.string() },
  returns: v.object({ answers: v.record(v.string(), v.string()), submitted: v.boolean() }),
  handler: async (ctx, { code, seatToken }) => {
    const { player } = await requirePlayer(ctx, code, seatToken);
    return { answers: player.answers ?? {}, submitted: player.submittedAt !== undefined };
  },
});

export const save = mutation({
  args: { code: v.string(), seatToken: v.string(), answers: v.record(v.string(), v.string()) },
  returns: v.null(),
  handler: async (ctx, { code, seatToken, answers }) => {
    const { room, player } = await requirePlayer(ctx, code, seatToken);
    if (room.phase !== "PROFILE" || player.submittedAt !== undefined) return null;
    await ctx.db.patch(player._id, { answers: clean(answers) });
    return null;
  },
});

export const submit = mutation({
  args: { code: v.string(), seatToken: v.string(), answers: v.record(v.string(), v.string()) },
  returns: v.null(),
  handler: async (ctx, { code, seatToken, answers }) => {
    const { room, player } = await requirePlayer(ctx, code, seatToken);
    if (room.phase !== "PROFILE") throw new ConvexError("Profiles are closed");
    if (player.submittedAt !== undefined) return null;
    const cleaned = clean(answers);
    if (!isComplete(cleaned)) throw new ConvexError("Answer every question first");
    await ctx.db.patch(player._id, { answers: cleaned, submittedAt: Date.now() });
    await startGeneration(ctx, room._id, player._id);
    return null;
  },
});

export const progress = query({
  args: { code: v.string(), hostKey: v.string() },
  returns: v.array(
    v.object({
      _id: v.id("players"),
      nickname: v.string(),
      answered: v.number(),
      submitted: v.boolean(),
    }),
  ),
  handler: async (ctx, { code, hostKey }) => {
    const room = await requireHost(ctx, code, hostKey);
    const players = await roomPlayers(ctx, room._id);
    return players.map((p) => ({
      _id: p._id,
      nickname: p.nickname,
      answered: QUESTIONS.filter((q) => (p.answers?.[q.id] ?? "").trim()).length,
      submitted: p.submittedAt !== undefined,
    }));
  },
});
