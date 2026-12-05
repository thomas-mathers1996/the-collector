# Room art plan: the elevated top view

Current plan, revised on 2026-12-05 when Tom said to pivot to the elevated top view of the dark-plank image (`art/room/target-dark-plank.png`). Everything below is written for that view. What the earlier plans said that no longer applies is listed at the end, under "Superseded".

## 1. The view

The camera is high above the room and looks almost straight down, tilted only a little towards the back wall. This is the look of the target image, and every piece of art follows it.

- **Floor:** seen from directly above. Planks run left to right in straight rows; a rectangle on the floor (a rug, a table top) stays a true rectangle, and a circle (a stool, a pouf, a pot) stays nearly round.
- **Back wall:** only a short strip shows, **32 room pixels** (two tiles): 24 of plaster, then the wainscot down to the floor. Wall art hangs in it in a straight front view.
- **Side and front walls:** not drawn. The thick wooden frame stands in for them, with the doorway in the bottom edge.
- **Free-standing furniture** (bed, card table, stool, pouf, plants, low shelf): you see mostly the **top**. The front face is a thin band about **1/6 of the top's depth** (the card table: a 48-pixel-deep top and about 8 pixels of front and legs). Legs show only as short stubs below the front edge.
- **Furniture against the back wall** (computer desk, binder shelf, box shelf, nightstand): a thin top strip and the **full front face**, so drawers, binders and card boxes read. This is the one place the view cheats, as in the target image.
- **Things on top of furniture** (monitor, lanterns, figurines, plants in pots): drawn upright in front view, like the wall art, sitting on the top surface.
- **Light:** from the top left, plus warm lanterns. Outlines are a very dark warm brown (#3A1C10). Shading is soft, with little dithering.
- **Shadows:** short and soft, below and slightly to the right of each piece, because the camera is nearly overhead.

## 2. Scale and grid

- The room is **16×12 tiles of 16 room pixels (256×192)**, drawn at **×3** (768×576 on screen). Menus, portraits and card art stay at ×2.
- The floor is y 32–191. The back wall is y 0–31.
- Every floor footprint sits on the **8-pixel placement grid** (`GRID` in `src/world/room.ts`). That grid is what decorating moves pieces along.
- Each piece has a `placement`: `floor` (stands on the floor and blocks the way), `flat` (lies on the floor and can be walked over, such as rugs) or `wall` (hangs in the wall strip).

## 3. The player and characters

The current player (24×40, with a tall body seen side-on) was made for the old three-quarter view and looks too big and too upright in this room. The new player is drawn for the elevated top view:

- **Size:** about **16×24 room pixels** (one tile wide, a tile and a half tall), checked against the bed (36 pixels wide) with a test frame before the full set is made.
- **Angle:** seen from high above. The top of the head and hair take most of the sprite; the face is small and lower down; shoulders and arms frame the body; the legs are short and show mostly while walking.
- **Frames:** four facings (left may mirror right) and a 3-frame walk cycle for each, as today.
- **Hitbox:** about 12×6 at the feet (today 14×8), with the reach and the use spots re-checked by the room tests.
- **Shadow:** a small soft oval under the feet, drawn by the game, not in the sprite.
- **Rivals:** they appear only on the computer, as bust portraits, so the room view does not change them. The cat (later) follows the room view: curled up and seen from above.

## 4. Who builds what

- **The shell is Tom's empty-room image** (2026-12-06, `art/room/shell/source-plain.png`), turned into clean pixel art by `npm run art:shell -- <plain.png> <window.png>` (`scripts/art/shell.ts`) and saved as `src/game/room/shell/room-shell.png` (268×211: the 256×192 room plus the frame, 6 pixels at the sides, 8 at the top and 11 at the bottom for the doorway). Snapping alone broke the thin plank seams, so the script rebuilds the planks row by row from the image's own joints and board tones, the frame and wall from their colour profiles, and copies only the doorway. To change the shell, give Tom's new image to the script.
- **The window is a wall piece** (`window`, 40×24 at (29, 4)), so it can be moved when decorating. It was too small to snap cleanly, so Claude draws it in code after Tom's window image (`paintWindow`); a PixelLab `window.png` can replace it.
- **Claude, in code:** the string lights, the rug and doormat, the placement grid, the shadow and glow system for decorating, and fitting every sprite in.
- **Tom, in PixelLab:** the props and the player, from the prompts below. Claude then snaps each image to the palette and outline (`npm run art:snap`), crops it to its size and drops it in.

## 5. Decorating: shadows and glows that move with the pieces

Today the shadows and lantern glows are painted into the shell where the furniture stands. For decorating they become part of each piece:

- **The shell keeps only what never moves:** the floor, the wall, the window and its light, the string lights, the darkening near the walls and the frame.
- **Each piece's shadow is made from its footprint:** a short, soft, dithered shadow below and slightly right of it, drawn as its own texture just above the floor and moved with the piece. Wall pieces get a one-pixel shadow on the plaster. Flat pieces get none.
- **Light sources are data on the piece:** for example the nightstand's lantern as `{ x, y, radius, colour }` relative to its sprite. A glow layer, drawn above the floor and below the sprites, is worked out again whenever a piece moves, using the same `LightMap` as today.
- **Placement rules** (pure code in `src/world`, with tests): standing pieces may not overlap each other or leave the floor; flat pieces may lie under standing ones (a rug under a table); wall pieces stay in the wall strip without overlapping; every usable piece must stay reachable from the door, and its use spot moves with it.
- **Saving the layout** needs a new save version and a decorating screen. That is a new feature, so it waits for its own plan and Tom's approval. The shadow and glow change can come first, since it changes nothing for the player.

## 6. Steps

1. ✓ The empty shell, with the floor complete under the furniture: first in code (commit 21cc074), since 2026-12-06 from Tom's empty-room image.
2. ✓ The 16×12 layout like the target image, every piece a sprite on the 8-pixel grid.
3. **Tom:** the props in PixelLab (table below), one or two first to check the style, then the rest.
4. **Claude:** snap, crop and drop in each prop; move the computer's cursor, the booster twinkles and the favourites to match each sprite.
5. **Tom and Claude:** the player for this view: a test frame at 16×24, then the four facings and the walk cycle. Claude changes `PLAYER_SIZE`, the hitbox and the title preview.
6. **Claude:** shadows and glows per piece (section 5), so the shell holds nothing that moves.
7. **Claude:** small movement: twinkling string lights, lantern flicker, the monitor, later the cat breathing.
8. Later, with its own plan: the decorating screen and saving the layout.

Check the room in the game after every step, at real size.

## 7. Dropping in a sprite

Put a PNG in `src/game/room/sprites/`, named `<id>.png` after the id in the table. It replaces the blockout under the same texture key (`src/game/room/roomSprites.ts`); nothing else changes. It must be exactly the sprite size in the table, 1 pixel per room pixel, with a transparent background. The browser console warns if the size is wrong.

## 8. PixelLab settings

- **View:** "high top-down" (or the most overhead option PixelLab offers), never side view or isometric. For wall pieces and things that stand on furniture: straight front view.
- **Outline:** single colour, very dark brown (#3A1C10), or "selective outline" if offered.
- **Shading:** medium. **Detail:** medium to high.
- **Size:** the exact sprite size if PixelLab allows a custom canvas; otherwise the smallest canvas that fits, and Claude crops it. Never scale pixel art.
- **Background:** transparent. No floor and no shadow (the game draws them).
- **Style reference:** `art/room/target-dark-plank.png`, if PixelLab accepts one. Main colours: orange-brown wood (#A4661F, #C98A3C, #814328, #5E3020), olive green fabric (#8A9A48, #A9B763, #5F6C30), cream linen (#F1E2C0), plant green (#719744, #9CC25A), terracotta pots (#C8843A), warm lantern light (#FFD889).

Start every prompt with one of these style lines:

> **Floor pieces:** cosy pixel art, single object, elevated top-down view looking almost straight down, mostly the top surface visible with a thin front edge, dark brown outlines, soft shading, light from the top left, warm orange wood, olive green fabric and cream linen, transparent background, no shadow, no floor

> **Wall pieces:** cosy pixel art, single object hung on a wall, straight front view, dark brown outlines, soft shading, warm orange wood, olive green and cream, transparent background, no shadow, no wall

> **Player:** cosy pixel art character, elevated top-down view looking almost straight down, the top of the head and hair most visible, small face, short body, casual blue hoodie, dark brown outlines, soft shading, four directions with a walk cycle, transparent background

## 9. Props

"Footprint" is the floor area the piece blocks, in grid cells of 8 pixels (width × depth), and where it sits (room pixels, top-left). A piece against the back wall has a sprite taller than its footprint because its front face rises into the wall strip.

| File | Piece | Placement | Sprite (w×h) | Footprint (cells) at | Prompt (after the style line) |
| --- | --- | --- | --- | --- | --- |
| `bed.png` | Bed (Sleep) | floor | 40×88 | 5×10 at (0, 40) | single wooden bed seen from above, round posts at the four corners, white pillow at the top, cream sheet, olive green quilt with a gold diamond pattern over the lower two thirds |
| `nightstand.png` | Nightstand | floor, back wall | 16×36 | 2×3 at (40, 40) | small wooden bedside table against the wall, one drawer with a brass knob on its front, a glowing paper lantern on top |
| `computer.png` | Computer desk (computer) | floor, back wall | 64×54 | 8×5 at (72, 32) | wooden desk against the wall, drawers at both ends of its front, a small laptop with a glowing teal screen in the middle, headphones on a stand at the left, a glowing lantern at the right, a round olive green stool on a wheeled base in front |
| `bookshelf.png` | Binder shelf (binder) | floor, back wall | 40×44 | 5×3 at (144, 32) | low wooden shelf against the wall, front view of two rows of card binders with small gold symbols in olive, blue, red and gold, a leafy plant on top, a warm glow strip under the bottom shelf |
| `cabinet.png` | Box shelf (display cabinet, favourites) | floor, back wall | 40×44 | 5×3 at (184, 32) | low wooden shelf against the wall, front view of two rows of three card boxes in olive, blue and gold, three tiny figurines on top (a red dragon, a blue critter, a stone golem), a warm glow strip under the bottom shelf. Keep the six box fronts plain: the game draws the favourite cards there (`CABINET_CARDS`: 6×8 cards at x 6, 16, 26 and y 18, 29) |
| `tallPlant.png` | Plant by the shelf | floor | 20×32 | 2×2 at (232, 40) | leafy house plant in a terracotta pot, seen from above |
| `desk.png` | Card table (boosters and deckbuilder) | floor | 56×64 | 7×6 at (192, 80) | large wooden table seen from above, short legs below the front edge, a few trading cards and a small stack of booster packs near the top right, two card boxes |
| `stool.png` | Stool | floor | 16×20 | 2×1 at (176, 104) | small round stool seen from above, olive green cushion with a button, short wooden legs |
| `lowShelf.png` | Low shelf with a lantern | floor | 32×50 | 4×3 at (8, 160) | low wooden shelf seen from above at the front, two rows of colourful books, a pot of white flowers and a glowing lantern on top |
| `plant.png` | Floor plant | floor | 24×32 | 2×1 at (48, 176) | leafy house plant in a terracotta pot, seen from above |
| `pouf.png` | Pouf | floor | 28×32 | 3×2 at (200, 168) | round olive green floor pouf seen from above, stitched segments, a gold button in the middle |
| `cornerPlant.png` | Corner plant | floor | 22×36 | 2×2 at (232, 168) | leafy house plant in a terracotta pot, seen from above |
| `cushion.png` | Floor cushion | flat | 24×18 | none | square olive green floor cushion seen from above, tufted with a button |
| `rug.png` | Rug (optional, done in code) | flat | 96×64 | none | rectangular rug seen from above, olive green border with cream diamond motifs, woven cream middle, fringes on the short sides |
| `doormat.png` | Doormat (optional, done in code) | flat | 32×12 | none | small olive green doormat seen from above with a row of gold diamonds |
| `hangingPlant.png` | Hanging plant | wall | 18×30 | none | hanging plant in a pot on ropes from a hook, trailing leaves |
| `poster.png` | Poster | wall | 16×20 | none | small framed picture of a dragon in front of a castle at sunset |
| `corkBoard.png` | Cork board | wall | 36×16 | none | wide cork board with pinned cream notes and trading card sketches |
| `smallPoster.png` | Small picture | wall | 12×14 | none | tiny framed picture of a green tree |
| `window.png` | Window (optional, done in code) | wall | 40×24 | none | wooden window with a deep top rail and sill, two panes showing a purple dusk sky with an orange glow over purple mountains, straight front view |
| `picture.png` | Picture | wall | 14×14 | none | tiny framed landscape with a blue sky and a small castle |
| `cat.png` | Cat (later, its own piece) | floor | about 16×12 | 2×1, anywhere | orange and white cat curled up asleep, seen from above |
| `player.png` | Player (step 5) | moves | 16×24 per frame | 12×6 hitbox | see the player style line; a sheet of 4 facings × 3 walk frames |

Notes:

- **Placement (Tom, 2026-12-06):** design every piece to be placed and moved. Pieces that belong against a wall (bed, nightstand, desks, shelves) have a straight, finished back edge (and side edge for corner pieces) that sits flush on the wall line with no gap; their footprint starts on the wall row or column. Free-standing pieces are finished on every side. Nothing is drawn outside the sprite rectangle, so a piece looks right wherever it is put.
- **Computer:** the cursor blinks at x 33, y 10 of the sprite (`COMPUTER_CURSOR`). If the screen ends up elsewhere, Claude moves it.
- **Card table:** gold twinkles appear over x 34–50, y 6–18 while boosters wait (`TABLE_BOOSTERS`).
- **Lanterns:** once glows move with the pieces (step 6), Claude records where each lantern sits on its sprite.

## 10. Done so far (verified 2026-12-05)

- The shell from Tom's empty-room image (planks over the whole floor, the 32-pixel wall strip with the wainscot, the frame with the doorway), the window as a wall piece, the string lights and the lantern and shelf glows on top. Screenshots: `art/room/shell-empty.png` and `art/room/shell-with-blockouts.png`.
- The 16×12 layout with every piece on the grid; the room tests pass (every use spot free and facing its piece, random walks never end inside anything, every spot reachable, footprints on the grid, wall pieces in the wall strip).
- Sprite drop-in works: a PNG named after a piece replaces its blockout.
- `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` pass.

## Superseded

These earlier plans are replaced by this one. What changed:

- **Plan v1 (three-quarter cutaway, 18×12 at ×3):** the "top-down three-quarter" view with tall front faces, the three-row back wall, the honey plank floor, the cream wall with a skirting board, the display cabinet on the left wall, the bean bag, round rug and cat bed, and the PixelLab table with "three-quarter" prompts. The 24×40 player came from this plan and will be replaced (step 5).
- **Plan v2 (brick-floor reference):** cutting the brick-floor image into the game's art. The snap tool it produced (`scripts/art/snap.ts`, `npm run art:snap`) stays, for cleaning up PixelLab images. The brick floor, the purple under-shelf glow and the cut-out wall are dropped.
- **The first v3 draft (earlier on 2026-12-05):** asked PixelLab for "three-quarter" props with a visible front face. Free-standing props now show mostly their top.
