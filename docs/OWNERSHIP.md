# Ownership: who is working on what

Every agent reads this before starting work and follows `AGENTS.md` §3: claim the files you will change by adding a row, never change files in another active row, and remove your row when your pull request is merged or closed. Tom settles any overlap.

## Active work

| Agent | Branch | Files and folders | Started | Status |
| --- | --- | --- | --- | --- |
| GPT | `gpt/combat-reinvention` | `index.html`, `src/game/reinvention/` (except `scene.ts`, transferred to Claude 2026-12-17), `tests/game/reinvention.test.ts`, `docs/COMBAT_REINVENTION.md` | 2026-12-17 | Phaser practice and study ready for playtest. Guided seed 37, desktop integrated via development entry only. |
| GPT | `gpt/combat-lab` | `src/game/battle/describeEvent.ts`, `src/game/lab/`, `src/game/scenes/MenuScene.ts`, `tests/game/lab.test.ts`, `docs/COMBAT_LAB_PLAN.md` | 2026-12-16 | Draft PR #9 · guided simultaneous duel ready for playtest (seed 8) |
| Claude | `claude/project-thread-2nzlw5` | Room art: `src/game/room/` (sprites, lighting, palette, room drawing), `src/content/furniture.ts`, `src/content/roomLayout.ts`, `src/world/`, `src/game/scenes/RoomScene.ts`, `src/game/scenes/DecorateScene.ts`, `art/room/`, `docs/ROOM_ART_PLAN.md`, `docs/ROOM_PLACEMENT_PLAN.md`, `tests/world/` | 2026-12-05 | Merged into `main` 2026-12-15; room art continues here |
| Claude | `claude/project-thread-bw95i0` | Development tools: `src/game/dev/`, `scripts/art/` (except `shell.ts`, `planks.ts`, `snap.ts`), `scripts/shots*.ts`, `tests/art/`, `.github/`, `AGENTS.md`, `docs/OWNERSHIP.md`, the folder `CLAUDE.md` files' structure | 2026-12-13 | Tweak panel and agent rules; lighting sliders next |
| Claude | `claude/combat-stability` | `src/game/reinvention/scene.ts` (transferred from GPT by Tom 2026-12-17; GPT stays design reviewer), `src/game/practice/` (except the brief 003 study files below), `tests/game/stackFeedback.test.ts` | 2026-12-18 | Brief 002: combat stability and clarity, Ready for review at `41ce7ce`. Its `docs/briefs/` and `docs/ROADMAP.md` claims moved to `claude/response-study` |
| Claude | `claude/response-study` | `src/game/practice/responseStudy.ts`, `src/game/practice/responseStudyRun.ts`, `tests/game/responseStudy.test.ts`, `docs/briefs/`, `docs/ROADMAP.md` | 2026-12-18 | Brief 003: response strategy investigation from `41ce7ce`. Study only, no rules or UI changes |

## Free areas

Everything not listed above is free to claim, for example the rules engine (`src/engine/`), cards and rivals (`src/content/cards.ts`, `decks.ts`, `rivals.ts`), the AI (`src/ai/`), collection, economy and saves (`src/meta/`), the battle and menu screens (`src/game/battle/`, `src/game/ui/`, most of `src/game/scenes/`), the computer apps (`src/game/computer/`) and the simulation scripts (`scripts/sim.ts`, `scripts/economy.ts`).
