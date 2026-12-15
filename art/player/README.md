# Player art sources

How the room's player (`src/game/room/player/player-walk.png`) was made, 2026-12-11. Details and every PixelLab call are in the NOTES.md files; the decision is in `docs/DECISIONS.md`.

- `base/v1/`: the first bare base body (8 directions; abandoned, its proportions differ from the dressed one).
- `dressed/v1/`: the dressed character from PixelLab (8 directions, 32×32).
- `layers/v1/`: the dressed sprite split into a bald base plus hair, glasses, sweater, trousers and shoe layers (4 directions), for dressing up later.
- `walk-test/`: the walk per direction: raw PixelLab frames, the chosen stand and steps, and `steady/` steps with the standing head pasted in.
- `final/`: the game sheet (a copy of `src/game/room/player/player-walk.png`) and preview GIFs.
- `tools/`: the Node scripts that cut, split and preview these (`node art/player/tools/<script>.mjs`; they use `pngjs`). They are not part of the game and are not linted.
- `refs/` (git-ignored): the reference images Tom picked.
