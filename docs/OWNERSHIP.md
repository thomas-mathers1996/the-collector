# Ownership: who is working on what

Every agent reads this before starting work and follows `AGENTS.md` §3: claim the files you will change by adding a row, never change files in another active row, and remove your row when your pull request is merged or closed. Tom settles any overlap.

## Active work

| Agent | Branch | Files and folders | Started | Status |
| --- | --- | --- | --- | --- |
| Claude | `claude/project-thread-2nzlw5` | Room art: `src/game/room/` (sprites, lighting, palette, room drawing), `src/content/furniture.ts`, `src/content/roomLayout.ts`, `src/world/`, `src/game/scenes/RoomScene.ts`, `src/game/scenes/DecorateScene.ts`, `art/room/`, `docs/ROOM_ART_PLAN.md`, `docs/ROOM_PLACEMENT_PLAN.md`, `tests/world/` | 2026-12-05 | Merged into `main` 2026-12-15; room art continues here |
| Claude | `claude/project-thread-bw95i0` | Development tools: `src/game/dev/`, `scripts/art/` (except `shell.ts`, `planks.ts`, `snap.ts`), `scripts/shots*.ts`, `tests/art/`, `.github/`, `AGENTS.md`, `docs/OWNERSHIP.md`, the folder `CLAUDE.md` files' structure | 2026-12-13 | Tweak panel and agent rules; lighting sliders next |
| Claude | `claude/project-thread-sk58bv` | Computer Classic Desktop: `src/game/scenes/ComputerScene.ts`, `src/game/computer/computerArt.ts`, `src/game/computer/desktopWallpaper.ts`, `src/game/computer/osButton.ts`, `tests/game/desktopWallpaper.test.ts`, `STYLE_GUIDE.md` §6.2 | 2026-12-17 | Started from `main` with Tom's OK while GPT's PR #8 (which also changes `ComputerScene.ts`) is parked; Tournament shortcut left out until the Cup is integrated |

## Free areas

Everything not listed above is free to claim, for example the rules engine (`src/engine/`), cards and rivals (`src/content/cards.ts`, `decks.ts`, `rivals.ts`), the AI (`src/ai/`), collection, economy and saves (`src/meta/`), the battle and menu screens (`src/game/battle/`, `src/game/ui/`, most of `src/game/scenes/`), the computer apps (`src/game/computer/`) and the simulation scripts (`scripts/sim.ts`, `scripts/economy.ts`).
