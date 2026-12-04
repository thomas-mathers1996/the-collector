# Room art pass: plan

## Plan v2 (2026-12-05): match the brick-floor reference as closely as possible

Status: **proposed, waiting for Tom's go-ahead** (one decision below). It replaces the approach in "Plan v1" further down. Tom wants the room to look like `references/bedroom-hub/room_collector-bedroom-brick-floor_ai-concept.png` as closely as possible. That image becomes the target, and external tools are allowed.

### Why v1 can't get there

The first pass redraws the room in code and asks PixelLab for each prop separately. However well each piece is done, the result is a new drawing *inspired by* the reference. Every layer drifts a little: colours, outline weight, shading, proportions. Together they never look like the image. The only way to get "this image" is to **build the room from the image itself**, then fix it up.

### The approach in one line

Snap the reference onto a real pixel grid, cut it into layers (frame, wall, floor and one sprite per prop), rebuild only what is hidden behind other things, and lay the game's room out exactly like the picture.

### Decision needed from Tom

The style guide says reference images must never be used as game assets, because most of them are other people's work. This image is an AI concept. **If you made it yourself with an AI tool whose terms let you use the output in your own game, it can become the art.** If it came from somewhere else, we can't ship it, and we fall back to option C below.

### How each layer gets made

| Layer | How | Who |
| --- | --- | --- |
| Pixel grid and palette | The reference's "pixels" are about 4.5–5 screen pixels, uneven and blurred (normal for AI art). A script finds the grid, takes the main colour of each cell and reduces the image to a fixed palette of about 48 colours. Output: a clean image about 256×192 true pixels. | Claude (a small Node script in `scripts/art/`, using `pngjs`, about 30 kB with no other dependencies). If the result needs a second opinion, compare it with Phaser's free *Tidy Pixel Art* tool or *Pixel Snapper*. |
| Room size | The reference is 4:3; the game's room is 3:2. Change the room to **16×12 tiles (256×192)** at ×3 (768×576 on screen), so the picture fits without stretching. | Claude (`src/world`, tests) |
| Layout and collision | Lay the furniture out exactly where it is in the picture: bed and nightstand top left, desk and computer, the binder shelf, the box shelf with figurines (the display cabinet, for the favourites), card table and stool right, small bookshelf and plants bottom left, round rug and bean bag bottom right, doormat at the door. New footprints and use spots for each piece. | Claude |
| Floor | Honey brick tiles. Redrawn in code from the snapped image's own colours and brick size, so the floor is complete under the furniture and in the gaps. | Claude |
| Back wall | Cut straight from the snapped image (cream wall, window and curtains, string lights, cork board, photos, posters, hanging plant). Gaps left by furniture cut-outs are filled with wall. | Claude |
| Frame and door | Cut from the snapped image (light orange wood), repeated where needed. | Claude |
| Props (about 14) | Each cut out along its outline into its own PNG with a transparent background: bed, nightstand, desk with monitor and chair, binder shelf, box shelf, card table, stool, small bookshelf, three plants, bean bag, round rug, doormat. Parts hidden behind another prop (a chair leg, the far side of the bean bag) are filled in. | Claude cuts and fills; Tom checks and touches up the 4–5 main pieces in Aseprite (about 1–2 hours) |
| Glows | The lamp, monitor and under-shelf glows become separate layers, so they can flicker or twinkle later. Purple under-shelf glow turned amber (violet is Luna's colour in the style guide), unless you want to keep it. | Claude |
| Player | The current 24×40 placeholder won't match. A new character in the same style, four directions with a walk cycle, made in PixelLab from the snapped room as a style reference, then palette-snapped. | Tom generates (PixelLab, about US$12 for a month); Claude cleans and fits |
| Interaction touches | The arrow, cursor blink, booster twinkles, favourites on the box shelf and dust in the window light are moved to the new spots. | Claude |

### Order of the steps

1. **Tom:** confirm the image can be used, and send the original full-size PNG if the one in `references/` isn't the original.
2. **Claude:** snap the image to the grid and palette; show it at ×3 beside the original for a yes or no. *(About a session; this is the go or no-go check.)*
3. **Claude:** change the room to 16×12, lay it out like the picture, update the room tests.
4. **Claude:** brick floor in code, cut the wall and frame, cut all props, fill hidden parts, put them in. Screenshot beside the reference.
5. **Tom:** touch up the main props in Aseprite where the cut or fill looks wrong (Claude lists which).
6. **Tom and Claude:** the player in PixelLab, cleaned and fitted.
7. **Claude:** glow layers and small movement (string lights, cat breathing, monitor flicker), checks, commit.

### What it costs

- Steps 2–5 and 7: **nothing** beyond Claude's time. `pngjs` is free and open source (MIT).
- Aseprite for touch-ups: about US$20 once, if you don't have it (LibreSprite is a free alternative).
- PixelLab for the player and any new props later: about US$12 for one month.
- Not needed: Retro Diffusion (US$20–65 for the Aseprite extension). LimeZu's Modern Interiors pack (about US$1.50, CC-BY) is a good, cheap, consistent library, but it looks like a different game, so it's option C only.

### Risks

- **Rights:** see the decision above. This is the main risk.
- **Snapping artefacts:** AI pixel art has blurred, uneven pixels; some edges and small details (cards on the table, figurines) will come out muddy and need hand fixes. Step 2 shows this early.
- **Hidden parts:** anything behind a prop has to be invented. The floor is easy (it's code); the wall and props need small fills.
- **New things must match:** every future prop or animation has to be drawn to match this image's style. PixelLab with the room as a style reference gets close, not exact.
- **Room proportions change:** 16×12 is narrower than today's 18×12; every use spot moves, and the room tests cover that.

### Fallback options

- **B: reference as a style guide only.** Keep the code-drawn room and get every prop from PixelLab or Retro Diffusion with the reference as a style image (Plan v1 below). Closer than today, never "this image".
- **C: a ready-made pack.** LimeZu Modern Interiors: cheap and consistent, quick, but a different look.

---

## Plan v1 (superseded by v2 if Tom approves it)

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
