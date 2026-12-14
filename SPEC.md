# TMI 복면가왕 — Youth KOSTA Icebreaker Web Game

## Context

- Event: Youth KOSTA (Korean Christian youth camp, NZ). I'm a 조장 (small-group leader).
- Players: mostly Year 12–13 students (16–18). Bilingual Korean/English.
- Goal: an icebreaker focused on **getting to know each other**.
- Environment constraints (important):
  - **Loud hall** with lots of people: players can't easily hear each other. All game info must be **read on screen**, not spoken.
  - **Seated**: players can't move around. Only interaction is tapping on phones.
  - Players can use their own phones. There may be **no projector**, so every reveal must show on **every player's phone at the same time**.
  - Hall Wi-Fi/signal may be weak.

## Concept

Inspired by Korean variety show 복면가왕 (The Masked Singer) plus 일심동체 / 나를 맞혀봐 style guessing games.
Each player fills in a profile about their personality, traits and TMIs. AI turns it into a **masked fantasy character**
(an image plus a 3-part story). In each round, one masked character is shown and everyone guesses which group member it is.
Clues are revealed gradually, and earlier correct guesses score more. Then the real person is unmasked.

## Game Flow

1. **Host creates room** (the 조장, on their own phone) and gets a room code + QR.
2. **Players join**: scan the QR, enter a nickname. No login.
3. **Profile form** (~3 min), curated prompts only (no free-for-all):
   - Vague: MBTI, morning/night person, birth month, favourite food
   - Medium: a weird habit, last thing I searched, go-to 편의점 snack
   - Specific: childhood nickname, something only my family knows about me
   - **No photos and no appearance-related questions.**
4. **AI generation** starts as soon as each profile is submitted (in parallel, in the background):
   - Story: LLM returns JSON `{ characterName, clue1, clue2, clue3, imagePrompt }`, with clues ordered vague to specific.
   - Image: generated from `imagePrompt`, in **one fixed art style for everyone** (e.g. cute chibi fantasy RPG). Based on traits, not looks.
5. **조장 review screen**: the host sees every story and image and can approve, regenerate or hide each one. The game can't start until all are approved.
6. **Rounds** (one per player, in random order, ~2 min each):
   - All phones show the character image + name + clue 1, and players tap a guess from the member list.
   - Clue 2, then clue 3 are revealed (host advances or on a timer). Players can change their guess.
   - Scoring: correct on clue 1 = 300, clue 2 = 200, clue 3 = 100.
   - The masked person earns points for each player still fooled after clue 3 (encourages clever, not obvious, answers).
   - The masked person can't guess in their own round.
   - **Unmask**: a reveal animation on all phones showing the real person beside their character, plus who guessed right.
7. **Final leaderboard**, plus a "save my character" button to download your own image as a keepsake.

## AI Guardrails (players are minors)

- System prompt: playful, kind, never mocking. Avoid sensitive topics (body, family problems, relationships, health).
- Clean up or refuse inappropriate inputs. Never reference anyone else's name in a story.
- Generate characters from personality only. No likeness or appearance input.
- Delete all profiles and images after the event (tell players this on the join screen).

## Tech

- My stack: TypeScript, React, Node, Prisma.
- Realtime sync: Supabase Realtime or Socket.io (pick whichever is simpler to deploy).
- Mobile-first UI with big tap targets. Must work on iOS Safari and Android Chrome.
- LLM for stories: Anthropic API (Claude). Image: one image API (OpenAI / Gemini / Flux via fal), behind a provider interface so it can be swapped.
- Pre-generate everything before the game starts. Nothing should call AI during rounds.
- Handle reconnects: a player who refreshes or drops connection rejoins the same seat with the same score.
- Bilingual UI (Korean/English toggle) would be nice to have.

## Open Questions

- Group size: ~6–10 per 조?
- Just my 조, or several 조 at once (with an optional 조-vs-조 hall scoreboard)?
- Which API keys are available?
- Run profile entry earlier (e.g. the night before) so generation is done before game time?

## Suggested Build Order

1. Room + join + realtime player list
2. Profile form + DB
3. AI story/image generation pipeline + host review screen
4. Round engine (clues, guesses, scoring, unmask)
5. Leaderboard + save image
6. Polish: animations, reconnect handling, i18n
