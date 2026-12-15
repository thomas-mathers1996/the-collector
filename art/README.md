# Art bible

The short, practical rules for every piece of art in The Collector. The numbers live in `art/style.json`, which the art scripts read. `STYLE_GUIDE.md` explains the look and its references; this file says how to make art that fits it.

## The look

- Cosy hi-bit pixel art, elevated top view (camera almost straight down). Free-standing pieces show mostly their top with a thin front edge; back-wall pieces, wall pieces and things on top of furniture show their front.
- Light from the top left. Soft shading: 3 tones per material plus 1 highlight. No dithering inside small pieces.
- Outlines 1 pixel, warm dark brown `#412B1C` (darkest `#302616`), never black. Lighter inner lines are fine.
- Chunky, simple shapes: frames, posts and legs at least 2 pixels thick, no detail under 2×2 except a highlight.
- Keep purple for Luna (Spellcasting).

## Scale and sizes

- The room is drawn at ×3, menus, cards and portraits at ×2. One scale per layer, never rotated or freely scaled.
- The measuring stick is the player: a 22×30 figure in a 32×32 cell, feet on row 30.
- Every piece of furniture has a size type (`sizeTypes` and `pieceTypes` in `art/style.json`, Tom's standard of 2026-12-11): bed 32×48, desk 64×32 with a separate 20×16 chair, table 32×40, tall shelf 40×44, low shelf 32×40, side table 16×24, stool 16×16, pouf 28×26, and so on. A new piece takes its type's size; only a piece that fits no type is worked out from scratch (1 metre = 3 cells of 8 pixels).
- A piece's real size is its def in `src/content/furniture.ts` (`footprint` in cells, `sprite` in pixels). The art must match it exactly.

## Palette

- `art/style.json` has 40 colours reduced from the room sprites Tom approved. It is **proposed** until Tom locks it (`"status": "locked"`).
- `npm run art:palette` writes `art/palette.gpl` (load it as the palette in Aseprite, LibreSprite, Pixelorama or GIMP) and `art/palette.png` (swatches).
- Draw with the palette. Off-palette colours are allowed while it is proposed; `art:check` reports them.

## Making a piece: what works

1. **Start from bigger art, never from words alone.** Trim or cut down existing art, or convert a crop of Tom's concept image (`art/room/target-*.png`) with PixelLab's image-to-pixel-art, then touch up by hand. PixelLab text-to-image at small sizes comes out blurred or too orange, and Tom rejected it.
2. Use an approved sprite as PixelLab's style reference when the tool allows one.
3. Never scale pixel art. Crop, trim or redraw.
4. Keep raw generations and crops in `art/inbox/` (not committed) or `art/room/<topic>/` (committed when worth keeping), never in `src/game/room/sprites/`.
5. Note which tool made a piece and from what, in the commit message.

## Tools

| Command | What it does |
| --- | --- |
| `npm run art:import -- <image.png> <id>[-<turn>] [--pad] [--palette] [--keep-background] [--dry]` | Cleans a raw image (removes a flat background, makes pixels fully opaque or clear, trims), checks it is the def's size (or pads it bottom-centre with `--pad`), optionally snaps it to the palette, writes `src/game/room/sprites/<id>.png` (the old one goes to `art/inbox/replaced/`), and writes `art/inbox/out/<id>-compare.png`: old, new, and new beside the player, at ×6 |
| `npm run art:check` | Checks every room sprite. Errors (fail `npm test` too): a file that matches no piece, a size that differs from the def, half-transparent pixels. Warnings: more than 32 colours, more than 5% off the palette, stray single pixels, a def size that is not the size standard for its type |
| `npm run art:palette` | Exports the palette for drawing apps; `-- --propose 40` prints a new palette reduced from today's sprites |
| `npm run art:snap -- <image.png> <outDir> [colours] [columns]` | Snaps AI "pixel art" with uneven pixels onto a true pixel grid |
| F2 in the game (development) | The tweak panel: pick a piece, nudge its sprite offset and lights, try colourways with hue, saturation and brightness sliders; the room redraws at once. **Copy changes** puts a list of what you changed on the clipboard to paste to Claude; nothing is saved, and a reload undoes it. Lighting sliders come after the room branch merges |
| `npm run dev` | While it runs, saving a PNG in `src/game/room/sprites/` swaps it into the open room within a second, with no page reload (development only). A brand-new file reloads the page |

## The loop for Tom

1. Run `npm run dev` and open the room.
2. Draw or edit `src/game/room/sprites/<id>.png` in Aseprite with `art/palette.gpl` loaded, and save: the room updates at once.
3. Or drop a generated image into `art/inbox/` and run `npm run art:import -- art/inbox/<file>.png <id>`; look at the compare image.
4. Press F2 to nudge a piece or try colours; Copy changes and paste the list to Claude.
5. `npm run art:check` before committing.
