---
name: room-sprite
description: Add, replace, resize or split a room furniture sprite (PixelLab, trimmed old art or hand-drawn). Use for any change to a PNG in src/game/room/sprites/ or a piece's size in furniture.ts.
---

# Room sprite

How a furniture sprite gets into the bedroom. Read `src/world/CLAUDE.md` and `src/game/CLAUDE.md` for the rules this relies on.

## Before you start

- Room art has one owning thread and branch (see "Current status" in the root `CLAUDE.md`). Don't commit room files from another thread; message that thread instead.
- Read `art/README.md` (the art bible). Sizes follow the player-relative size standard in `art/style.json` (`sizeTypes`); background: https://claude.ai/artifact/L5Aq6NrM5DWp6bywG5gRJU. The def's `footprint` (8-pixel cells) and `sprite` (room pixels) in `src/content/furniture.ts` are the truth.

## What works, and what doesn't (Tom's verdicts)

1. **Best:** trim or cut down the existing art to the new size, or image-to-pixel-art in PixelLab from a crop of Tom's concept image (`art/room/target-*.png`, crops in `art/room/concept-crops/`), then hand touch-up.
2. **Avoid:** PixelLab text-to-image at small sizes. It comes out blurred or too orange and yellow, and Tom called it a "massive downgrade". Never ship it without a side-by-side.
3. Generations are scarce (often only the free daily bonus). Say how many you'll use before generating, and record how many you used.
4. Never scale pixel art. Crop, trim or redraw.

## Steps

1. Read the piece's def in `src/content/furniture.ts`: `sprite` size and offset, `footprint`, `lights`, `anchors`, `turned` views and `onTop` slots that depend on the art.
2. Make the PNG exactly the `sprite` size, 1 pixel per room pixel, transparent background, no floor and no shadow (the game draws shadows and glows from `lights`). Outline dark brown, light from the top left. PixelLab settings and prompt style lines are in `docs/ROOM_ART_PLAN.md` §8.
3. Snap AI output to a true pixel grid with `npm run art:snap -- <input.png> <outDir> [colours] [columns]` when the pixels are uneven.
4. Bring it in with `npm run art:import -- <image.png> <id>[-<turn>]` (add `--pad`, `--palette` or `--dry` as needed): it removes a flat background, trims, checks the size, writes `src/game/room/sprites/<id>.png` and makes `art/inbox/out/<id>-compare.png` (old, new, beside the player, ×6). Keep raw generations in `art/inbox/` or `art/room/<topic>/`, not in `sprites/`.
5. If the size changed: update `sprite` and `footprint`, then check anchors, lights and `onTop` slots still sit on the art, and that the default layout still passes the placement tests.
6. Run `npm run art:check`: errors must be fixed; judge the warnings (colours, palette, stray pixels, size standard). With `npm run dev` running, saved sprites appear in the open room at once.
7. Show Tom the compare image before committing, plus a room screenshot at ×3. Save these under `/mnt/project-files/<topic>/` and attach them.
8. Run typecheck, lint, tests and build, then commit (`room: ...`) and push.
