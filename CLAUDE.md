# CLAUDE.md — The Collector

Core instructions for working on this project. Read this at the start of every session.

**More than one AI agent works on this repository (Claude and GPT).** `AGENTS.md` sets how agents work together: branches (`claude/` or `gpt/`), claiming files in `docs/OWNERSHIP.md` before changing them, checks before every commit, and pull requests that only Tom approves. Read it before starting any work.

## Project

The Collector is a cosy single-player 2D pixel-art game. The whole world is one bedroom. From their computer the player duels fictional rivals in a 1v1 deckbuilding card game, earns coins, opens booster packs and improves a 15-card deck. The MVP is complete when the player can beat the champion and keep playing.

- **Primary design document:** `THE_COLLECTOR_MVP.md` (the GDD). It is the design baseline.
- **Style guide:** `STYLE_GUIDE.md` (with `STYLE_GUIDE_palette.png`) sets the visual direction, palette, pixel scale, character design and UI references. Read it before any art or UI work. The practical art rules, size standard, palette and art tools are in `art/README.md` (numbers in `art/style.json`). The reference images it cites are in `references/`. They are inspiration only, are git-ignored, and must never be used as game assets.
- Anything the GDD marks as *suggested* or *proposed* (numbers, card effects, rewards, deck limits, unlocks) is a working default to tune, not a fixed requirement.
- **The question to answer first:** is a duel against another card player enjoyable on its own, and does it make the player want to discover new combinations?

## Current status

- **Combat Lab (2026-12-16)** Development-only practice, local two-player duels, seeded AI batches and a simultaneous planning trial (2026-12-17). See `docs/COMBAT_LAB_PLAN.md`. Whole-turn Phaser practice is available in development at `/?stacks` (see `docs/COMBAT_REINVENTION.md`).

- **Phases 1–6 (complete 2026-12-03 to 2026-12-05).** Combat prototype, cards and rivals, collection and deckbuilder, economy and packs, the bedroom, saves and polish. Each phase's status notes, approved scope and milestones are in `docs/HISTORY.md`; decisions and tuning results are in `docs/DECISIONS.md`.
- **The MVP is complete (2026-12-05).** The player can beat the champion and keep playing (GDD §11). Anything further (GDD §10a ideas, new cards and mechanics, a stalemate rule, final art) needs a new plan approved by the user.
- **Room art pass (started 2026-12-05, plan, prop table and status in `docs/ROOM_ART_PLAN.md`, approved by the user).** The room is ×3, 16×12 tiles, in the elevated top view of Tom's dark-plank target (`art/room/target-dark-plank.png`): an empty shell (`npm run art:shell`) with every piece as its own sprite on the 8-pixel placement grid. The player is done (2026-12-11): a PixelLab chibi, about 22×30 in 32×32 cells (`src/game/room/player/player-walk.png`; art sources, layers and scripts in `art/player/`). The cat is still to come. Furniture follows one size per type relative to the player (2026-12-11, `art/README.md`); the desk chair and the shelves' top items are their own pieces, and the bed can turn (T). Merged to `main` 2026-12-15; further room-art work goes on `claude/project-thread-2nzlw5`.
- **Decorating (plan in `docs/ROOM_PLACEMENT_PLAN.md`, done 2026-12-06).** Furniture catalogue and placement rules, the layout saved in the profile (save version 4), and the decorate screen (R in the room). The first version only rearranges today's pieces.
- **Card review and energy ramp (done 2026-12-11, plans in `docs/CARD_REVIEW_PLAN.md` and `docs/RAMP_PROPOSAL.md`).** Grow, Haymaker, Shatter and Antidote joined (from boosters); Field Remedy, Brace, Momentum and Reinforce were retired, and saves turn their copies into the new cards (`RETIRED_CARDS`). The pool stays at 24 cards.
- **Classic Desktop (merged 2026-12-17).** The computer has a top strip (Room, day, coins, boosters) instead of a taskbar, a code-drawn sunset wallpaper and a left shortcut column (`docs/DECISIONS.md`). The Tournament shortcut waits until the Beginner's Cup is integrated.
- Update this section whenever a milestone or phase is finished. Keep it short: details go in `docs/HISTORY.md` and the plan documents.

## Working rules

1. Build one phase at a time (GDD §9). Do not build later-phase features without the user's explicit approval.
2. Raise major design conflicts with the user before changing the game's direction. Small tuning changes are fine, but record them.
3. Make small, testable changes. Every milestone ends with something that can be run or tested.
4. Before calling a task done, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` must all pass. If they could not be run, say so plainly.
5. Record meaningful design and architecture decisions in `docs/DECISIONS.md`, each with a date, the decision and the reason. Add a one-line summary of the important ones to `docs/KEY_DECISIONS.md`.
6. Placeholder graphics are fine. Never hold up testing for art.
7. Respect the out-of-scope list in GDD §10.
8. The user develops on Windows, so npm scripts must work on every platform: no bash-only syntax.

## Version control

- The project is a git repository, created in milestone 1.1. Work happens on `claude/...` branches (one per piece of work), and `main` is the last verified state.
- Push every verified commit to its branch straight away, so no work exists only on one machine. Merge a branch into `main` at each milestone (a fast-forward where possible), not only at the end of the work. If a push is blocked, say so and give the user the command to run.
- Commit after every finished, verified step (typecheck, lint, tests and build all pass). Never leave `main` broken.
- Keep commits small and focused. The message says what changed and why, for example `engine: poison ticks at end of the poisoned player's turn`.
- `.gitignore` covers `node_modules/`, `dist/`, `coverage/`, `.env*`, and editor and OS files. Commit `package-lock.json`.
- `.gitattributes` contains `* text=auto eol=lf` so Windows line endings don't clutter diffs.
- Never commit secrets.
- The remote `origin` is the private GitHub repository https://github.com/thomas-mathers1996/the-collector, set up in milestone 1.1. It is the backup, so it must stay current (see above).
- Keep the repository private. Ask the user before changing its visibility, adding another remote, force-pushing or rewriting history.
- The user signs in to GitHub themselves. Never handle their passwords or tokens.

## Tech stack

- Phaser 4 (latest 4.x), TypeScript in strict mode, Vite, Vitest, ESLint.
- npm, with Node.js 22 or 24 LTS (`package.json` requires 22.13+; the user's machine runs 24.13).
- TypeScript is pinned to 6.0.x because `typescript-eslint` does not yet support TypeScript 7.
- No backend, no network calls and no language models at runtime.

## Architecture

The rules engine is the single source of truth. The presentation layer only displays engine state and sends actions to it.

```
src/
  engine/    Pure TypeScript rules engine. No Phaser, DOM, timers, Math.random or Date.
  content/   Data: card definitions, decks, rivals and AI profiles.
  ai/        Pure TypeScript opponent AI. Reads a PlayerView and returns an Action.
  meta/      Pure TypeScript for everything outside a duel: collection, deck, economy, progression, saves and settings.
  world/     Pure TypeScript for the bedroom: layout, collision and which furniture the player can use.
  game/      Phaser layer: scenes, UI widgets, BattleController, the room's and computer's art and apps.
  main.ts    Phaser bootstrap.
tests/       Vitest tests that mirror src/ (engine, content, ai, meta, world), plus architecture/ for the boundary rules and game/ for the Phaser-free parts of the game layer (BattleController, combat log lines; no Phaser imports).
scripts/     Headless tools such as the AI-vs-AI simulation.
docs/        DECISIONS.md and other design notes.
```

Dependency rules, enforced by ESLint (`no-restricted-imports` in `eslint.config.js`, tested in `tests/architecture/boundaries.test.ts`):

- `engine` imports nothing from the other folders.
- `content` may import `engine` types. `ai` may import `engine` and `content`. `meta` may import `engine` and `content`; `engine`, `content` and `ai` may not import `meta`. `world` may import `engine`, `content` and `meta`; only `game` may import `world`.
- Only `game` and `main.ts` may import Phaser.
- `engine`, `content`, `ai`, `meta` and `world` may not use `Math.random`, `Date`, timers, `window` or `document`. `tsconfig.pure.json` also type-checks them with no DOM or Node types.

## Area guides (read the one for the folder you work in)

Each source folder has its own `CLAUDE.md` with the detailed rules for that area. Claude Code loads it when working in that folder; read it before changing code there.

| File | Covers |
| --- | --- |
| `src/engine/CLAUDE.md` | Engine contract: state, actions, views, events, RNG, `RULES` |
| `src/content/CLAUDE.md` | Card data and effect operations, Powers, card tests |
| `src/ai/CLAUDE.md` | The opponent search, profiles and scoring, headless matches |
| `src/meta/CLAUDE.md` | Profile, collection, decks, matches and rewards, boosters, saves, display, settings |
| `src/world/CLAUDE.md` | Room layout, furniture data, placement rules, movement |
| `src/game/CLAUDE.md` | Phaser layer: scenes, battle presentation, room drawing and lighting, decorating, text and fonts, card faces, sound, effects, debug aids |
| `docs/KEY_DECISIONS.md` | The most important decisions, one line each |
| `docs/OPEN_QUESTIONS.md` | Design questions still open (stalemates, shield and poison balance) |
| `docs/DECISIONS.md` | Every decision with its reason and sim results (large: search it, don't read it whole) |

Step-by-step procedures are project skills in `.claude/skills/`, loaded only when needed: `room-sprite` (adding or resizing furniture art), `balance-sim` (running and reporting sims), `merge-milestone` (finishing a branch) and `tom-pc` (working on Tom's PC checkout).

### Engine essentials (apply everywhere)

- `BattleState` is plain JSON-serialisable data, including the RNG state. `applyAction` never mutates its input and returns an error, changing nothing, for an illegal action.
- **The UI and the AI read redacted views (`getView`, `getEventsView`), never the raw state or raw events.**
- The combat log and all animations come from engine events. The UI never works out game results itself.
- Every `switch` over actions, events and effect operations is exhaustive and ends with `assertNever`.
- Code outside `src/engine`, `src/meta` and `src/world` imports them through their `index.ts`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server (http://localhost:5173) |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run typecheck` | Run `tsc` with `tsconfig.json`, then with `tsconfig.pure.json` |
| `npm run lint` | Run ESLint, including the architecture boundary rules |
| `npm run build` | Make a production build in `dist/` |
| `npm run preview` | Serve the production build |
| `npm run shots` | Screenshot every screen the same way each time (fresh save, seeded randomness) into `shots/current/`. Options: `-- --out <dir> --root <project dir> --only room,title`. Needs `npx playwright install chromium` once per machine |
| `npm run shots:review -- <before> <after>` | Compare two screenshot runs: a review page (`shots/review/index.html`) with before, after and the changed pixels, most changed first |
| `npm run art:check` | Check every room sprite's size, transparency, colours and palette (`art/README.md`; size errors also fail `npm test`) |
| `npm run art:import -- <image.png> <id>` | Clean, trim and check a raw image, write it as a room sprite and make a ×6 compare in `art/inbox/out/` (`art/README.md`) |
| `npm run art:palette` | Export the art palette (`art/style.json`) for drawing apps as `art/palette.gpl` and `art/palette.png` |
| `npm run sim` | Run headless AI-vs-AI matches and print summary statistics. Options: `-- --games N --seed S --decks id,id --noise on|off --rules key=value,...` (for example `--rules startingHealth=60`). `-- --rivals [--player-decks id,...]` instead plays each rival, with its own deck and AI, against each player deck (played by Max's AI). Both modes end with health checks: first-player rate, match length, largest hand, plays per turn and burst damage. `-- --economy [--careers N --max-matches N --policy push|smart|both --player-ai rivalId --eval-games N]` plays whole careers from a fresh save (real rewards, boosters, deck rebuilt from owned cards) and reports matches to each unlock, the champion, all cards and a full playset, coins per match and new cards per booster (`scripts/economy.ts`; about 4 minutes at the defaults) |

## Continuous integration

`.github/workflows/ci.yml` runs typecheck, lint, tests, build and the art check on every push. On every pull request it screenshots the base branch and the pull request and attaches the review page (artifact `screenshot-review`, with a summary table on the run page). For a visual change, show Tom the review page.

## Testing guidelines

- Every rule and every card effect has a deterministic test with a fixed seed.
- Build test states directly with helpers (setting hands, piles and health) instead of relying on shuffles.
- For illegal actions, check that an error comes back and that the state is deeply equal to before.
- Invariant (fuzz) test: play random legal actions across many seeds and check that cards are conserved (hand + draw + discard + powers = deck size for each player), that no value goes negative, that health never exceeds its maximum and that every game ends.
- AI fairness test: two states that differ only in hidden information must produce the same AI decision.
- Keep the engine fast enough to simulate thousands of matches in a few seconds.

## Coding conventions

- TypeScript strict mode, with no `any` in `engine`, `content` or `ai`.
- Engine code is made of small pure functions over plain data.
- Prefer clear names to comments. Comment non-obvious rules and cite the GDD section.
- Do not add a dependency without saying why it is needed.
