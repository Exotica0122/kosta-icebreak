import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { findNames, writeStory } from "./ai/writer";
import { draw } from "./ai/images";
import { fakeDraw, fakeStory } from "./ai/fake";

export const run = internalAction({
  args: { characterId: v.id("characters"), attempt: v.number() },
  returns: v.null(),
  handler: async (ctx, { characterId, attempt }) => {
    const input = await ctx.runQuery(internal.characters.genInput, { characterId });
    if (!input || input.attempt !== attempt) return null;
    const testMode = process.env.AI_TEST_MODE === "1";
    const seed = `${characterId}:${attempt}`;

    try {
      let story;
      if (testMode) {
        story = fakeStory(input.answers, seed);
        if (findNames(story, input.names).length > 0) story = { ...story, clue3: "Long ago I had a secret name." };
      } else {
        const key = process.env.ANTHROPIC_API_KEY;
        if (!key) throw new Error("ANTHROPIC_API_KEY isn't set on Convex yet.");
        story = await writeStory(key, input.answers, input.names);
      }

      const current = await ctx.runMutation(internal.characters.saveStory, {
        characterId,
        attempt,
        name: story.characterName,
        nameEn: story.characterNameEn,
        clues: [story.clue1, story.clue2, story.clue3],
        askQuestion: story.askQuestion,
        imagePrompt: story.imagePrompt,
        testMode,
      });
      if (!current) return null;

      const image = testMode ? fakeDraw(seed) : await draw(story.imagePrompt, input.answers.gender);
      const imageId = await ctx.storage.store(new Blob([image.bytes as BlobPart], { type: image.mime }));
      await ctx.runMutation(internal.characters.saveImage, { characterId, attempt, imageId });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Generation failed";
      console.error("generation failed", characterId, message);
      await ctx.runMutation(internal.characters.setFailed, { characterId, attempt, error: message });
    }
    return null;
  },
});
