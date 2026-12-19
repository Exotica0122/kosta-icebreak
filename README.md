# Youth KOSTA Icebreaker

A phone-based guessing game for small groups. Everyone fills in a short profile, and AI turns each one into a masked character with a picture and three clues. Each round shows one character, and the group guesses who is behind the mask as clues go from vague to specific.

It was built for a Korean-English youth camp in a loud hall without a projector, so everything shows on every player's phone at once and nobody needs to hear anything. Players are minors, so the clues come from personality answers only, never looks, and rooms are deleted after three days.

**Live:** https://kosta-icebreak.vercel.app

![One round on four phones: the host's, then three players'. The clues appear one by one, everyone guesses, and the mask comes off on every phone at once.](docs/media/round.gif)

<sub>One round, sped up. Left to right: the host's phone, then Sam, Mia and Jae. ▶ [Watch a whole game (2 min, MP4)](docs/media/full-game.mp4)</sub>

## Screenshots

| Lobby | Profile form | Host review | A round |
| :---: | :---: | :---: | :---: |
| <img src="docs/media/lobby.png" width="200" alt="Host lobby with a QR code and room code"> | <img src="docs/media/form.png" width="200" alt="Bilingual profile form with gender, MBTI and morning/night questions"> | <img src="docs/media/review.png" width="200" alt="Host reviewing a generated mask before the game"> | <img src="docs/media/round.png" width="200" alt="A round on clue 2 with the guess buttons"> |
| **Unmask** | **Leaderboard** | **Group card** | |
| <img src="docs/media/unmask.png" width="200" alt="Unmask screen showing who was behind the mask and the points"> | <img src="docs/media/final.png" width="200" alt="Final leaderboard, awards and sticker sheet"> | <img src="docs/media/group-card.jpg" width="200" alt="Saved group card image listing everyone's traits and clues"> | |

## How a game goes

1. The group leader creates a room and shows the QR code. Players scan it and pick a nickname, with no login.
2. Everyone answers about 3 minutes of curated questions (bilingual, Korean / English).
3. While they type, Claude writes each character (a name and three clues) and an image model draws them.
4. The host reviews every character and can approve, regenerate or hide it.
5. In each round, players guess on clue 1, 2 or 3 (300 / 200 / 100 points). The masked player scores for everyone they fooled.
6. Unmask, final leaderboard, and a group card everyone can save as an image.

The full design brief is in [`SPEC.md`](SPEC.md).

## Stack

- **Frontend:** React 19, Vite, TypeScript. Mobile-first, no UI framework.
- **Backend:** [Convex](https://convex.dev) for the database, realtime sync, file storage, scheduled jobs and crons.
- **AI:** Anthropic Claude for the characters and clues; OpenAI or Gemini for the images.
- **Hosting:** Vercel, which deploys Convex and the frontend together.

```
convex/        backend: rooms, players, profiles, game engine, AI pipeline
  ai/          story writer, image providers, offline test fakes
src/screens/   one file per game screen
src/lib/       session, routing, i18n, group card renderer
```

## Running locally

You need Node 22+ and a free Convex account.

```bash
npm install
npx convex dev        # first run creates a dev deployment and writes .env.local
npm run dev           # in a second terminal
```

Then set the AI keys on your Convex deployment (they live on Convex, not in `.env.local`):

```bash
npx convex env set ANTHROPIC_API_KEY sk-ant-...
npx convex env set OPENAI_API_KEY sk-...
```

To try the game without any API keys or cost, use offline fake characters:

```bash
npx convex env set AI_TEST_MODE 1
```

### Convex environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | yes, unless test mode | Writes the characters and clues |
| `OPENAI_API_KEY` | when `IMAGE_PROVIDER=openai` (default) | Draws the mask photos |
| `GEMINI_API_KEY` | when `IMAGE_PROVIDER=gemini` | Alternative image provider |
| `IMAGE_PROVIDER` | no | `openai` (default) or `gemini` |
| `IMAGE_MODEL` | no | Overrides the provider's default image model |
| `IMAGE_STYLE` | no | `cartoon` for chibi stickers; realistic photos by default |
| `AI_TEST_MODE` | no | `1` uses offline fakes instead of calling any AI |

## Deploying

The Vercel project builds with `npx convex deploy --cmd 'npm run build'` (see [`vercel.json`](vercel.json)), so it needs one Vercel environment variable: `CONVEX_DEPLOY_KEY`, a production deploy key from the Convex dashboard. Set the AI keys on the production Convex deployment with `npx convex env set --prod ...`.

Rooms have no login, so anyone with the site's URL can start a game and use your AI credit. Set a spending limit with your AI providers before sharing the link widely.

## License

[MIT](LICENSE)
