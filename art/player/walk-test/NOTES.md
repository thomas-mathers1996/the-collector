# Walk test, south (2026-12-12)

The dressed player (PixelLab character `00f5568b-17d5-48c2-a1d4-08354d7f87b7`, see `art/player/layers/v1/NOTES.md`)
walking toward the camera, then split into the same layers as the standing sprite. 3 generations spent.

## Tries (all `animate_character`, `directions: ["south"]`)

| Try | Call | Cost | Result | Frames |
| --- | --- | --- | --- | --- |
| 1 | mode `template`, `template_animation_id: "walking-4-frames"`, name `walk-test-4` (group `7a7c1439-1a9e-485d-ae56-8f069b235b86`) | 1 | **Unusable.** Redrawn smaller (16x24–27 instead of 22x30), no glasses, feet off the bottom row, looks like another boy. | `south/raw-template/` (4 frames, 32x32) |
| 2 | mode `v3`, `frame_count: 4`, "walking in place toward the viewer, small steps, left foot then right foot, arms swinging slightly", name `walk-test-v3` (group `8baddff9-7abd-45b9-aeaa-77b85eabb3fa`) | 1 | Right size and look, but the glasses fade out and the eyes close after frame 1; steps barely visible. | `south/raw-v3/` (5 frames, 44x44, frame 0 = standing) |
| 3 | mode `v3`, `frame_count: 8`, "walking toward the viewer with clear alternating steps: left leg forward, legs together, right leg forward, legs together; arms swing gently; eyes open, round glasses stay on, head steady", name `walk-test-v3-8` (group `ebcfc9d2-3308-48d0-a645-33cd090cc429`) | 1 | **Used.** Glasses stay, eyes open in most frames, clear alternating feet. | `south/raw-v3-8/` (9 frames, 44x44, frame 0 = standing) |

`south/other-tries-x8.png` shows tries 1 and 2.

## Try 3 measured (`node art/player/tools/measure-frames.mjs`)

v3 frames come on a 44x44 canvas with the standing sprite at offset (6, 6). Every frame's figure is 22 px wide at
x11–32 (no sideways drift). The feet stay on the same row (y36, row 30 of the 32 cell) in every frame. Frames 2–4 lift
the head 1 px (figure 31 tall); the others are 30 tall like the standing sprite. Fitting the standing sprite at the
best offset, frames differ by 8–18 head pixels and 10–47 body pixels: the head is nearly unchanged, the legs and arms move.

## Chosen frames

Cropped at offset (6, 6) to the standing sprite's 32x32 cell, so the feet line up with it:
- `south/stand.png` = frame 0 (identical to the dressed standing sprite)
- `south/stepL.png` = frame 2 (his left foot forward, the right one on screen; head up 1 px)
- `south/stepR.png` = frame 4 (his right foot forward; head up 1 px)

Frame 6 is the other clean step but keeps the head down and half-closes the eyes, so 2 and 4 make the more even pair.
The steps are small: the lifted foot moves about 1–2 px.

## Layers

`node art/player/tools/build-layers.mjs --frame <png> --dir south --dy -1 --name stepL --out art/player/walk-test/south/layers`
(and `stepR`; `stand` with no `--dy`). Same split as the standing layers, with the head settings moved up 1 px and shoe
colours recognised wherever the foot is. Stacked result: 0 pixels differ from the frame on any layer pixel, same silhouette
(only face skin re-shaded, as before). Files: `south/layers/<layer>/<stand|stepL|stepR>.png`, `south/layers/composite/`.

**The head barely changes while walking:** the standing hair layer moved up 1 px differs from the step frames' hair in
only 4–6 of 214 pixels, and the glasses in 4–5 of 36. So a game could draw hair and glasses once per direction and just
move them with the head bob; only the body layers need drawing per frame.

## Previews

- `south/preview-x8.png`: row 1 the 9 raw frames of try 3; then stand, stepL and stepR, each as: frame, base, hair,
  glasses, sweater, trousers, shoes, stacked.
- `south/walk-x8.gif`: stand, stepL, stand, stepR at 8 fps (130 ms a frame, GIF timing is in 1/100 s), 8x.
- `south/walk-layers-x8.gif`: the same from the stacked layers.
- GIFs are written by `art/player/tools/make-gif.mjs` (no new dependency).

## Credits

PixelLab trial, daily bonus: 16 before, 13 after.

# Walk, north and east, then west and the final sheet (2026-12-12)

2 generations (13 credits before, 11 after). Same character and the same 8-frame v3 wording as south try 3, with the
direction swapped in (not the ready-made template):

| Dir | Call (`animate_character`, mode `v3`, `frame_count: 8`) | Group | Raw frames |
| --- | --- | --- | --- |
| north | "walking away from the viewer with clear alternating steps: left leg forward, legs together, right leg forward, legs together; arms swing gently; hair and head steady", name `walk-north-v3-8` | `21427759-82f6-4209-affe-7723afce591b` | `north/raw/` |
| east | "walking to the right in side view with clear alternating steps: ...; arms swing gently; eyes open, round glasses stay on, head steady", name `walk-east-v3-8` | `4aee90c1-9ce7-4397-980a-9b31741737e8` | `east/raw/` |

Both are 9 frames on 44x44 with the standing sprite at (6, 6), the figure the same width and the feet on cell row 30 in
every frame (no drift, no size change). East keeps the glasses in every frame. North redraws the hair a little in each
frame (60–100 head pixels differ), which the steady head removes. `north/raw-x6.png` and `east/raw-x6.png` show all frames.

Chosen frames (`node art/player/tools/walk-cut.mjs walk-test/<dir> 2 6 18`): stand = frame 0, stepL = frame 2,
stepR = frame 6 (the two frames with the legs furthest apart).

**Steady head:** the standing frame's cell rows 0–17 (hair, ears, face, glasses, down to the chin; row 18 is the collar)
pasted over each step at the offset with the fewest differing pixels: north 1 px **up** (like south), east 1 px **down**
(the side walk dips when the legs spread). Results in `<dir>/steady/`. One stray grey pixel under the back shoe of
east frame 6 (cell 13,30, colour #6d584b) was set to the outline colour in `east/steady/stepR.png`.

**West** = east mirrored (`west/stand.png`, `west/steady/stepL.png`, `stepR.png`); east faces right, west left.

## Final

`node art/player/tools/walk-final.mjs` writes:
- `art/player/final/player-walk.png`: 96x128, 32x32 cells, columns stand, stepL, stepR; rows down (south), up (north),
  left (west), right (east). Feet on row 30 in every cell; the figure keeps its width in each row.
- `art/player/final/walk-<down|up|left|right>-x8.gif`: stand, stepL, stand, stepR at 8 fps, 8x.
- `walk-test/final-sheet-x6.png`: the sheet at 6x on the floor colour.
