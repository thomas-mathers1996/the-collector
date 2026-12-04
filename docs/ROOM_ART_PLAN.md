# Room art pass: plan

Status: **approved by the user on 2026-12-05.** The split between Claude and PixelLab was agreed the same day. Steps 1 and 2 are done, and so are Claude's parts of steps 3, 5 and 7. Next: Tom generates the props in PixelLab (the table below), then Claude snaps them to the palette and puts them in.

## Goal

Make the bedroom look like the main room references chosen on 2026-12-05 (`references/bedroom-hub/room_collector-bedroom-plank-floor-rugs_ai-concept.png` first, `room_collector-bedroom-brick-floor_ai-concept.png` second; see STYLE_GUIDE.md §2). That means a collector's bedroom with a corner for each job, rugs grouping the furniture, a lot of collecting clutter and warm glows. It also means the detail level of the hand-drawn references, which needs smaller pixels.

The style is cosy hi-bit pixel art in a three-quarter top-down cutaway: warm brown outlines, soft shading, light from the top left. Take layout, props and mood from the reference, not measurements.

## Who builds what

- **Claude (in code):** the ×3 switch, the layout, the plank floor, the back wall and skirting board, the window, wall decor, rugs, drop shadows, light glows and the palette (`ROOM_PALETTE` in `src/game/room/roomArt.ts`). These are rule-based pieces, cheap to redraw.
- **PixelLab (Tom generates):** the detailed props, where its soft shading is better than code-drawn art. See the prop table.
- **Afterwards (Claude):** snap each PixelLab sprite to the room palette and the ink outline colour, crop it to its size and drop it in. Tom can touch up the key pieces in Aseprite.

Every piece of furniture is its own sprite, so each stays clickable and sorts in depth with the player. A single PixelLab image of the whole room would not work for this.

## Steps

1. ✓ **Switch the room layer from ×4 to ×3.**
2. ✓ **Lay out the zones** (blockout shapes for the props).
3. ✓ Floor and back wall: planks with seams, cream wall, skirting board, window with curtains, posters, cork board, photos.
4. Props from PixelLab (bed, desks, shelves, cabinet, bean bag, cat, plants), snapped to the palette.
5. ✓ Rugs and drop shadows.
6. Clutter: card boxes, packs, binders, figurines, headphones (mostly part of the PixelLab props).
7. ✓ Lighting: bedside lamp, string lights, monitor glow, an amber strip along the skirting board, window light on the floor. Glows over the real props may need retuning after step 4.
8. Small movement: a sleeping cat breathing, twinkling string lights, monitor flicker.

Check the room in the game after every step, at real size.

## What is in the game now (2026-12-05)

| What | Before | Now |
| --- | --- | --- |
| Room scale (`ROOM_SCALE`) | ×4 | **×3** |
| Room | 14×9 tiles (224×144) | **18×12 tiles (288×192)**, 864×576 on screen |
| Back wall | top 2 rows | **top 3 rows** (tall furniture rises into it) |
| Player sprite | 16×32 | **24×40** (placeholder) |
| Player hitbox, reach | 10×6, 6 | **14×8, 8** |
| Walk speed | 60 room px/s | **80 room px/s** (the same on screen) |
| Title screen preview | ×2 | ×2, moved left to fit |

Menus, portraits and card art stay at ×2.

Zones, after the main reference: the bed corner (bed and nightstand, back wall left), the window (back wall), the computer desk (back wall, centre right), the collection shelf (back wall right, the binder), the display cabinet (left wall, faced from the right), the card table on its rug (right side; "Use the desk" opens boosters and the deckbuilder), the lounge (bean bag on a round rug and a plant, bottom left), the cat bed (bottom right) and a doormat in the doorway (front wall). The armchair and floor lamp are gone. The usable pieces keep their ids, jobs and prompts.

## Dropping in a sprite

Put a PNG in `src/game/room/sprites/`, named after the furniture id in the table. It replaces the blockout under the same texture key (`src/game/room/roomSprites.ts`); nothing else changes. It must be exactly the size in the table, at 1 pixel per room pixel, with a transparent background. The game warns in the browser console if the size is wrong.

## PixelLab props

Settings for every prop (PixelLab's image tool, names as PixelLab shows them):

- **View:** high top-down (three-quarter: the top and the front face visible). Facing the camera.
- **Outline:** single colour, dark brown (or "selective outline" if offered).
- **Shading:** medium. **Detail:** high.
- **Size:** the exact size in the table if PixelLab allows a custom canvas; otherwise the smallest canvas that fits, and Claude crops it. Never scale pixel art up or down.
- **Background:** transparent. No floor and no drop shadow (the room paints its own shadows).
- **Colours:** honey wood (#A4661F, #C98A3C, #814328), cream (#F6E7C8, #F1E2C0), olive green (#8A9A48, #5F6C30), warm brown outline (#412B1C). Use the colour/palette reference input if offered, with `STYLE_GUIDE_palette.png`.

Start every prompt with the style line, then add the prop:

> **Style line:** cosy hi-bit pixel art, single object, three-quarter top-down view, warm dark brown outlines, soft shading, light from the top left, warm honey wood and cream and olive green palette, transparent background, no shadow, no floor

| File | Piece | Size (w×h) | Prompt (after the style line) |
| --- | --- | --- | --- |
| `bed.png` | Bed (Sleep) | 40×66 | single wooden bed seen from above at an angle, carved wooden headboard at the top, white pillow, cream sheet, olive green blanket folded over the lower half, small orange-and-white dog plush on the pillow, wooden footboard at the bottom |
| `nightstand.png` | Nightstand (optional) | 18×34 | small wooden bedside table with two drawers and brass knobs, a glowing round cream table lamp on top, two small books beside the lamp |
| `computer.png` | Computer desk | 64×52 | wooden computer desk against a wall, modern flat monitor with a glowing blue screen centred on the desk, keyboard and mouse, black headphones on a stand at the right, small glowing lamp at the left, a drawer pedestal on the right, an olive green office chair with a black five-wheel base pulled up in front |
| `bookshelf.png` | Collection shelf (binder) | 56×68 | tall wooden bookshelf, top row of colourful card binders in green, blue, red and yellow, middle row of small coloured card storage boxes, bottom row of shiny purple trading card booster packs and a cream box, three small figurines standing on top: a little orange dragon, a white deer and a purple crystal |
| `cabinet.png` | Display cabinet (favourites) | 22×48 | narrow wooden glass display cabinet, front view, glass door, three empty glass shelves softly lit from above, warm glow inside. Keep the shelves empty and evenly spaced: the game draws the player's six favourite cards on them, two per shelf, at y 8, 21 and 34 |
| `desk.png` | Card table (boosters and deckbuilder) | 64×54 | wooden card table seen from above at an angle, green play mat on top with six purple trading cards laid out, a short stack of cards, two booster packs at the right, two small card boxes at the left, two olive green cushioned stools in front of the table |
| `beanBag.png` | Bean bag | 34×30 | soft round olive green bean bag chair with a dent where you sit, fabric folds |
| `catBed.png` | Cat bed | 34×22 | round olive green cushion pet bed with a cream lining, an orange-and-white cat curled up asleep in it |
| `plant.png` | Floor plant (lounge) | 18×28 | leafy green house plant in a cream ceramic pot |
| `tallPlant.png` | Tall plant (by the shelf) | 16×38 | tall narrow leafy house plant with large green leaves in a terracotta pot |

Notes for specific props:

- **Computer:** the game blinks a text cursor at x 23, y 11 of the sprite (on the screen) and glows the wall behind it. If the screen ends up elsewhere, Claude moves `COMPUTER_CURSOR`.
- **Card table:** gold twinkles appear over x 44–58, y 9–21 while boosters wait (`TABLE_BOOSTERS`). Boosters near the top right of the table work best.
- **Display cabinet:** if PixelLab's shelves don't line up, Claude moves `CABINET_CARDS` to match the sprite rather than redrawing it.
- The nightstand is optional: the blockout can stay until a matching style is clear.

## Done so far (verified 2026-12-05)

- The room tests pass with the new layout (every usable spot free and facing its piece, random walks never end inside anything, every spot reachable from the start).
- `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` pass.
- In the game: the title preview and the room show the new layout at ×3; the arrow, the computer's cursor, the booster twinkles on the card table, the cabinet's favourites and the first-visit message all work; a test PNG dropped in as `bed.png` replaced the bed.
