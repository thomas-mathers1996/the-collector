# Player layers v1 (2026-12-12)

A bare base plus five clothing layers that stack on it pixel for pixel, for the four main directions.
Made by splitting PixelLab's dressed player (`art/player/dressed/v1`) with `art/player/tools/build-layers.mjs`.
No generations were spent on this step.

## How it was made

1. **Dressed character** (2 generations): `create_character`, mode `v3`, size 32, view `high top-down`,
   outline `single color outline`, detail `medium detail`, name "Player dressed v1",
   id `00f5568b-17d5-48c2-a1d4-08354d7f87b7`. Description: "chibi boy, big round head about half the total height,
   messy fluffy warm brown hair with slightly spiky tips covering the top of the head and partly the ears, small round
   glasses with thin dark brown frames, tiny dot eyes, warm peach skin, deep brownish mustard-yellow knit sweater with a
   darker brown collar, dark brown trousers, dark brown-grey shoes, small short body, short legs, small hands, standing
   relaxed with arms at sides. Cosy hi-bit pixel art, warm dark brown outline (#3A1C10), soft shading, light from top-left".
   Files: `art/player/dressed/v1/dressed-<direction>.png` (8 directions), `dressed-spritesheet.zip`, `base-vs-dressed-x8.png`.
2. **Why not layers on base v1:** the dressed figure is not aligned with base v1 (`art/player/base/v1`). Its head is
   bigger (face 3–4 rows lower, hair 4–5 px wider) and its body shorter; only the feet row (30) and the top row (1) match.
   Hair and glasses copied onto base v1 would have covered its eyes, so the base was rebuilt to the dressed proportions instead.
   Base v1 is kept as it was.
3. **Split** (`node art/player/tools/build-layers.mjs`, `--labels` prints the label map): each pixel of the dressed sprite
   goes to exactly one of base, hair, glasses, sweater, trousers or shoes, by colour and zone (head above row 19, shoes from
   row 28/29, glasses frames from a hand-set area per direction). Outline pixels join their neighbour's layer.
   The base then gets:
   - a bald skull (an ellipse per direction) where the hair was, shaded as one round form lit from the top-left;
   - skin where the glasses were, and the whole face re-shaded the same way (removes lens and hair-shadow patches);
   - a grey-beige bodysuit in the same shape as the clothes, toned by brightness;
   - a few hand fixes on the side views' faces where the glasses had drawn the face's edge.
   Outline colour is #3A1C10 everywhere (PixelLab drew #310003).
4. **Check** (printed by the script): base + layers = the dressed sprite with 0 differing pixels on every layer pixel and the
   same silhouette in all four directions. Only visible face skin differs, on purpose (re-shaded): 33 px south, 27 east,
   25 west, 5 north.

## Files

- `base/<dir>.png`, `hair/`, `glasses/`, `sweater/`, `trousers/`, `shoes/`: 32x32 transparent layers, same cell, no offset.
  Directions: south, east, north, west. `glasses/north.png` is empty (glasses can't be seen from behind).
- Stacking order: base, shoes, trousers, sweater, hair, glasses (layers do not overlap, so order only matters for future items).
- `composite/<dir>.png`: everything stacked.
- `preview-x8.png`: one row per direction (south, east, north, west): base, hair, glasses, sweater, trousers, shoes, composite,
  PixelLab's dressed original.
- Tools: `art/player/tools/build-layers.mjs` (split, needs the repo's `pngjs`), `art/player/tools/sprite-tools.ps1`
  (previews, stacking, pixel dumps).

## Limits and notes

- The layers fit only this base. A sweater on another body shape would need redrawing.
- The bodysuit has the clothes' exact outline, so it shows a seam where the sweater hem was.
- Side-view trousers and shoes are small (15 and 12 px), since the sweater covers most of the legs.
- Diagonals (south-east etc.) are not split yet; the dressed PNGs exist for them.
- No animation yet. Walking frames would need the same split per frame, or layers redrawn per frame.

## Credits

PixelLab trial, plan generations 0. Daily bonus: 18 before this step, 16 after (2 for the dressed character).
