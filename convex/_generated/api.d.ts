/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as ai_fake from "../ai/fake.js";
import type * as ai_images from "../ai/images.js";
import type * as ai_writer from "../ai/writer.js";
import type * as characters from "../characters.js";
import type * as crons from "../crons.js";
import type * as game from "../game.js";
import type * as gen from "../gen.js";
import type * as lib from "../lib.js";
import type * as players from "../players.js";
import type * as profiles from "../profiles.js";
import type * as questions from "../questions.js";
import type * as rooms from "../rooms.js";
import type * as rules from "../rules.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "ai/fake": typeof ai_fake;
  "ai/images": typeof ai_images;
  "ai/writer": typeof ai_writer;
  characters: typeof characters;
  crons: typeof crons;
  game: typeof game;
  gen: typeof gen;
  lib: typeof lib;
  players: typeof players;
  profiles: typeof profiles;
  questions: typeof questions;
  rooms: typeof rooms;
  rules: typeof rules;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
