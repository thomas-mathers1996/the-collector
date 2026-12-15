# Player base body v1 (PixelLab, 2026-12-12)

- PixelLab character id: `fa83b1ca-9e7c-4560-9aeb-484571598ef8` (group `54a42f52-fab5-44ec-901b-286f10a43e62`, state "Idle")
- Cost: 2 generations (paid from the daily bonus; plan generations were already 0). Daily bonus left after: 18.

## Call

`create_character` with:

- mode: `v3` (8 directions, drawn from text; no reference image: v3 takes one only as the finished south sprite, and the style image is a Pro-mode option at 10+ generations)
- size: 32, view: `high top-down`, outline: `single color outline`, detail: `medium detail`
- name: "Player base body v1"
- description: "chibi base body mannequin for a cosy bedroom game: bald round head about half the total height with tiny dot eyes, warm peach skin, small short body, short legs, small hands, wearing a plain light grey-beige full bodysuit, simple light beige shoes, standing relaxed with arms at sides. Cosy hi-bit pixel art, warm dark brown outline (#3A1C10), soft shading, light from top-left"

## Files

- `base-<direction>.png`: the 8 rotations, each 32x32 RGBA, transparent background.
- `base-spritesheet.zip`: PixelLab's sheet PNG + layout JSON for this state.
- `preview-x8.png`: all 8 at x8 on a brown backdrop (south, SE, E, NE, N, NW, W, SW), made locally for viewing.

## Figure sizes (opaque pixels)

South and north 18x30, side views 16x30, diagonals 16-17x30; rows 1-30, so the feet sit on the bottom row but one.
The head is about 13 px of the 30.

## Observations

- Outline came out dark red-brown rather than exactly #3A1C10.
- Feet read as bare peach rather than shoes.
- A few dark navy pixels at the collar and shoulders on some views (stray).
- No animations made yet.
