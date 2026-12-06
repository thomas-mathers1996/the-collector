# Room placement plan: decorating on the grid

A plan for letting the player place, move and store furniture in the bedroom, written 2026-12-05. Tom approved it the same day, grid first: the cell size, every piece's kind and footprint are locked so PixelLab props can be made to fit, and the decorate screen follows while furniture is made.

**Status (2026-12-06):** steps 1, 4 and 5 are done too: every piece's shadow and glow is drawn from where it stands (`roomLightTexture` in `src/game/room/roomArt.ts`), the layout is saved in the profile (save version 4, `Profile.room`), the room and the title preview draw the saved layout (`RoomView`), and R in the room opens the decorate screen (`DecorateScene`): click a piece to pick it up, move it on the grid (green where it fits, red with the reason where it doesn't), click to put it down, X to store it, the storage list to take it back out, S to save, "Default room" (two clicks) to start over, Esc to cancel or leave. Only today's starter pieces can be moved; there is no new furniture yet.

**Earlier status (2026-12-05):** steps 2 and 3 are done (section 11): the catalogue (`src/content/furniture.ts`), the default layout in cells, `resolveLayout` with use spots worked out from footprints, the placement rules, the reachability check from the door, storage, and tests including a fuzz test of random moves. A dev overlay (G in the room) shows the grid, footprints by kind, the doorway and the use spots. The sizes are listed in `docs/ROOM_ART_PLAN.md` §9a. Differences from the draft below: the bed (5×11 cells) and the nightstand (2×4) have footprints that reach the wall line, covering the small gap behind them; the card table's footprint grows to 7×7 cells to cover its legs, so its use spot is 8 pixels lower; the wall pieces moved by at most 5 pixels to sit on the grid. Drawing order still uses the sprite's bottom edge (section 6 changes it with step 5). The first version only rearranges the pieces in today's room (the default in section 12). It builds on `docs/ROOM_ART_PLAN.md`: the 16×12-tile room at ×3, the 8-pixel placement grid, every prop its own sprite on an empty shell (§2, §4), shadows and glows that move with each piece (§5) and the placement rule for art (Tom, in the §9 notes of his local copy: wall pieces have a finished back edge, corner pieces a finished side, free-standing pieces are finished all round).

## 1. What the player can do (first version)

- Enter **decorate mode** from the room, pick up any piece, move it along the grid and put it down where the rules allow. The game says why a spot is refused.
- Put decoration **into storage** and take it out again. The five pieces the player uses (bed, computer desk, card table, binder shelf, box shelf) always stay in the room, once each.
- **Save** the new layout or **discard** the changes, like the deckbuilder (a working copy, S saves, Esc asks if there are unsaved changes). A **reset to the default layout** is always there.
- The layout is saved with the profile and survives a reload.

Not in the first version: buying or earning new furniture, rotating pieces, putting things on top of furniture (a figurine on a shelf), the side walls, more rooms. Section 11 lists them as later steps.

## 2. The grid

- One **cell** is 8 room pixels (`GRID`). The floor (y 32–191) is **32×20 cells**; the back-wall strip (y 0–31) is **32×4 cells**.
- Every floor footprint starts and ends on cell edges (already true and tested today). Wall pieces also move on the 8-pixel grid in the wall strip.
- The player's hitbox is 14×8 (12×6 once the new player arrives), so a gap must be **at least 2 cells (16 pixels) wide** to walk through. The rules do not need to know this: the reachability check (section 5) finds it by itself.
- **Door zone:** the doorway sits in the bottom frame at x 112–143. A reserved rectangle of 4×2 cells in front of it (x 112–143, y 176–191) takes no standing piece, so the player always has a way in. The doormat lives there and can't be moved (or moves only along the bottom edge; see 4.5).

## 3. Data model

Today `FURNITURE` in `src/world/room.ts` mixes what a piece *is* with where it *stands*. Decorating splits them.

### 3.1 The catalogue (what a piece is): `src/content/furniture.ts`

Pure data, like cards. `meta` may read it (for save repair and ownership); `world` reads it for geometry. Sizes are in room pixels and cells, as plain numbers, because `content` cannot import `world`'s `Rect`.

```ts
type FurnitureKind =
  | 'free'       // stands anywhere on the floor, finished on every side (card table, pouf, plants, stool)
  | 'backWall'   // stands with its back edge on the back wall line (desk, shelves, nightstand)
  | 'corner'     // back wall plus one side wall (the bed today: back edge and left side finished)
  | 'flat'       // lies on the floor, walkable, may go under standing pieces (rugs, cushion)
  | 'wallHung';  // hangs in the wall strip (posters, cork board, window, hanging plant)

interface FurnitureDef {
  id: FurnitureDefId;              // stable string id, never renamed once saves exist (like card ids)
  name: string;                    // for the storage tray
  kind: FurnitureKind;
  side?: 'left' | 'right';         // for corner pieces: which side wall the finished side goes against
  footprint: { w: number; h: number };            // cells; for wallHung, the cells it covers on the wall
  sprite: { dx: number; dy: number; w: number; h: number }; // room pixels, relative to the footprint's top-left
  use?: { job: InteractableId; prompt: string; sides: Side[] }; // where the player may stand to use it, in order of preference
  lights?: { x: number; y: number; rx: number; ry: number; color: number; strength: number }[]; // relative to the sprite
  anchors?: Record<string, { x: number; y: number; w: number; h: number }>; // cursor, booster twinkles, cabinet cards
  storable: boolean;               // false for the five pieces with a job
}
```

- `sprite` relative to the footprint replaces today's two absolute rectangles. A back-wall piece has a negative `dy` (its front face rises into the wall strip); a plant has a negative `dx` where its leaves spread past its pot.
- `anchors` absorbs `COMPUTER_CURSOR`, `TABLE_BOOSTERS` and `CABINET_CARDS`, which are already relative to the sprite, so the touches in `roomTouches.ts` and the favourites in `RoomScene` follow the piece.
- `lights` replaces the hard-coded lantern, shelf and monitor glows in `addLight` (ROOM_ART_PLAN §5).
- The three plants stay three defs for now (they have different sprites). Later, two copies of the same def are allowed, which is why placements have their own id.

### 3.2 The layout (where pieces stand): part of the profile

```ts
interface PlacedPiece {
  uid: number;          // unique in this profile, so two copies of one def can be told apart
  def: FurnitureDefId;
  x: number;            // cells from the room's left edge
  y: number;            // cells from the room's top edge (wall pieces: 0–3, floor pieces: 4–23)
}

interface RoomLayout {
  placed: PlacedPiece[];   // in placement order (breaks ties in drawing order, section 6)
  stored: FurnitureDefId[]; // owned pieces not in the room
  nextUid: number;
}
```

- The **default layout** is today's room, written once as a `RoomLayout` (`DEFAULT_LAYOUT` in `src/world`). A test checks it passes every rule, as the room tests do today.
- `world` gets one function that turns a layout into what the rest of the code uses now: `resolveLayout(layout): ResolvedPiece[]`, each with its absolute footprint, sprite rectangle, use spot, lights and anchors. `FURNITURE` stops being a constant; `blockers`, `move`, `facingTarget`, `spotFor` and `START_SPOT` take the resolved layout (today `BLOCKERS` is computed once at load, which has to change).
- Interactable ids (`computer`, `desk`, `bookshelf`, `cabinet`, `bed`) stay as they are: scenes, `roomState` and prompts keep working, and each maps to exactly one placed piece.

### 3.3 Owned furniture

For the first version every player owns the **starter set**: exactly the pieces in today's room. Ownership is therefore implied by the layout (placed plus stored) and needs no counts. When furniture can be earned (section 10), the profile gets `ownedFurniture: Record<FurnitureDefId, number>` and the rule "placed + stored = owned", checked on load like "no more copies than you own" for decks.

## 4. Placement rules

All pure functions in `src/world/placement.ts`, tested without Phaser. The main one is

```ts
canPlace(layout, piece, at): { ok: true } | { ok: false; reason: PlaceRefusal }
```

and the decorating screen only ever applies a move that `canPlace` accepted. Refusals are a small union with player-facing text, like `addRefusal` in the deckbuilder: `off_floor`, `needs_back_wall`, `needs_corner`, `overlaps` (with the other piece's name), `door`, `blocks_path` (with the piece that would be cut off), `wall_covered`.

### 4.1 Free-standing pieces (`free`)

- The footprint lies inside the floor and outside the door zone.
- It does not overlap any other standing piece's footprint. Touching edges is fine (pieces may stand side by side).

### 4.2 Back-wall pieces (`backWall`)

- As free-standing, and the footprint's top edge is **on the back wall line** (y = 32, cell row 4). That is what "sits flush on the wall" means in grid terms: the piece slides left and right along the wall, never away from it.
- Their sprite rises into the wall strip, so it covers any wall-hung piece behind it: see 4.4.

### 4.3 Corner pieces (`corner`)

- As back-wall pieces, and the finished side touches its side wall: `side: 'left'` means x = 0, `'right'` means the right edge at x = 256. Today only the bed is a corner piece (Tom's local change moved it to x 0).
- No mirroring (section 7), so a corner piece fits one corner only. If Tom wants the bed in the right corner too, it gets a second drawn sprite as its own def (`bed_right`), with the same job.

### 4.4 Wall-hung pieces (`wallHung`)

- The rectangle lies inside the wall strip (y 0–31) on the 8-pixel grid, and does not overlap another wall piece.
- **Not covered:** it may not overlap the part of a back-wall or corner piece's sprite that rises into the wall strip (`wall_covered`), because it would vanish behind the shelf. Moving a shelf under a poster is refused the same way, naming the poster.
- Wall pieces never block the player.
- Today's wall pieces sit at odd pixel positions (the window at x 29, y 4). They will be moved to the nearest grid position in the default layout; with 8-pixel steps that is a change of at most 4 pixels, which Tom should check by eye. If 8 pixels proves too coarse on the wall, the wall can use a 4-pixel grid on its own without changing anything else.

### 4.5 Flat pieces (`flat`)

- Inside the floor; may lie under standing pieces (a rug under the card table) and under the player.
- Flat pieces do not overlap each other (keeps drawing order simple; a rug on a rug can come later).
- The doormat stays fixed in the door zone (not storable, not movable). If Tom wants to move it, it can slide along the bottom edge only.

### 4.6 The whole room

After any change these must still hold, or the change is refused:

- Each of the five interactables is placed exactly once.
- **Reachability** (section 5): the player can walk from the door to a use spot of every interactable, and to the bed's spot (where a new session starts).

## 5. Reachability and use spots

### 5.1 Use spots move with the piece

Today each interactable has one fixed `spot` (feet and facing). With moving pieces the spot is worked out from the footprint:

- `use.sides` lists where the player may stand, in order of preference: `'front'` (below the footprint, facing up), `'left'`, `'right'`, `'back'`. A back-wall piece only has `front`. The card table has all four, front first. The bed has `front` (the foot of the bed) and the open side.
- For each side the spot is the middle of that edge, one hitbox away from it, snapped to the 4-pixel lattice (5.2). The piece's use spot is the **first side whose spot is free and reachable**. That spot is where the player returns after closing the piece's screen.
- `facingTarget` already works from footprints, so the prompt keeps working wherever the piece stands. The test "every usable piece's spot faces it" moves to run over random valid layouts.
- `START_SPOT` becomes "the bed's use spot, facing down".

### 5.2 The reachability check

`reachable(layout): Set<lattice point>` is a flood fill from the **door spot** (in the door zone, facing up) over a **4-pixel lattice** of feet positions, using the same `isFree` as movement. The floor is 64×40 lattice points, so a fill is about 2,500 checks: fast enough to run on every grid step while the player drags a piece. A 4-pixel step is smaller than both the hitbox and the 8-pixel cells, so the fill can never step through a piece; a spot that the fill finds can also be reached by the real smooth movement (the room test that walks with `move` stays as a cross-check).

`canPlace` simulates the move and checks that every interactable still has a reachable use spot. When it hasn't, the refusal names it: "That would block the way to the computer."

This also guards against walling the player in: since the door and all five spots must connect, there is always a walkable path through the room.

### 5.3 The player after decorating

The player is hidden while decorating (they are "standing in the room planning"). On leaving decorate mode the player is put back where they stood if that is still free and reachable, otherwise at the nearest reachable lattice point, otherwise at the bed's spot. `roomState`'s remembered position and spots for each screen are dropped after a layout change, since they are worked out from the layout now.

## 6. Drawing order

`RoomScene` already sorts by where a sprite meets the floor (`sprite.y + sprite.height`) and the player by feet. With moving pieces:

- **Standing pieces and the player:** depth = the footprint's bottom edge (the floor contact line), not the sprite's bottom, so a plant whose leaves hang lower than its pot still sorts by its pot. Ties go by footprint left edge, then `uid`, so the order never flickers.
- **Flat pieces:** below every standing piece and the player, in placement order.
- **Wall-hung pieces:** below back-wall pieces (which may rise over the wall strip), above the shell.
- **Shadows:** just above the flat pieces, below every standing piece. **Glows:** one layer above shadows and below sprites (5 below).
- **Touches** (the computer's cursor, the booster twinkles, the cabinet's mini cards) keep "the piece's depth + 0.1", read from the resolved piece.

Because standing footprints never overlap and the view is almost straight down, sorting by the floor line is enough: there is no case where one standing piece must be drawn over a piece that sorts in front of it. A catalogue test checks each sprite only extends **upwards** past its footprint by more than a few pixels (sideways and downward overhang at most 4 pixels), which keeps that true.

## 7. Rotation and mirroring

**No rotation and no automatic mirroring.** In this view a rotated piece is new art (a desk seen from the side), so rotating would multiply Tom's PixelLab work by up to four. Mirroring a sprite would put its light on the wrong side (light comes from the top left) and flip text on binders and posters. If a piece needs a second direction, it gets a second drawn sprite as its own def. This keeps the placement rule for art exactly as Tom wrote it: back edge (and side, for corners) finished, everything else free.

## 8. Shadows and glows

This is ROOM_ART_PLAN §5 and step 6, and it is the first step of this plan because it changes nothing the player sees.

- **Shell:** keeps only what never moves (floor, wall, frame, doorway, string lights and their glow, the darkening at the walls).
- **Shadows:** for each def, a shadow texture is made once at boot from its footprint (the soft, dithered shape `addFloorShadows` draws today, below and slightly right). It is an image placed at the piece's footprint, so it moves with it. Wall pieces get a one-pixel shadow on the plaster; flat pieces none.
- **Glows:** each def's `lights` are drawn into one glow texture by the existing `LightMap`, rebuilt when the layout changes. A full rebuild of the 256×192 map is cheap, but to keep dragging smooth the held piece's own glow is baked once into a small image that follows the cursor, and the full map is rebuilt when it is put down.
- **The window** is a wall piece with a light (its glass glow and the patch of light on the floor below it), and `ROOM_WINDOW` (where the dust drifts) becomes one of its anchors.

## 9. Decorate mode

### 9.1 Where it lives

A new `DecorateScene`, opened from the room with a key (**R**, "Rearrange", shown in the status line and on the Controls card) and later perhaps also from a computer app. It draws the room exactly as `RoomScene` does, so the room drawing moves into a shared `RoomView` (shell, sorted pieces, shadows, glow layer, cabinet cards) that takes a resolved layout and can redraw one piece. `RoomScene`, `DecorateScene` and the title screen's miniature all use it, so the title preview shows the player's own room.

The room is 768 pixels wide on a 1280-pixel screen, which leaves a column on the right for the decorating panel without shrinking the room.

### 9.2 Controls

Mouse first, with a full keyboard path (the room is played with the keyboard):

| Action | Mouse | Keyboard |
| --- | --- | --- |
| Pick up a piece | Click it | Tab / Shift+Tab to choose, Enter to pick up |
| Move it | It follows the pointer, snapped to the grid | Arrows: one cell (wall pieces along the wall) |
| Put it down | Click (only where allowed) | Enter |
| Cancel the move | Right click | Esc (puts it back where it was) |
| Put it in storage | Drag it onto the storage panel | X |
| Take one out | Click it in the storage panel | Select in the panel, Enter |
| Save / leave | Buttons in the panel | S saves, Esc leaves (asks if unsaved) |
| Default layout | Button, with one confirmation | |

Moving by keyboard jumps whole cells and keeps the piece's own kind: a back-wall piece only slides along the wall, a corner piece can't be moved sideways at all (only stored, once there's anything else to put there).

### 9.3 Feedback

- A faint grid over the floor and the wall strip while decorating; the door zone shaded.
- The held piece is drawn at half alpha with its footprint outlined: **green** where it may go, **red** where not, with the refusal's text in the panel ("Overlaps the pouf", "Must stand against the back wall", "Blocks the way to the card table").
- While a piece is held, the use spots of the five interactables show as small markers, and the reachable floor can be tinted on request (a debug key at first; it may prove worth keeping).
- Sounds from the existing synth: pick up, put down, refused, store. A small dust puff on put-down, as with footsteps.

### 9.4 What the panel shows

The storage list (each stored piece with a small thumbnail of its sprite and its name), the held piece's name and kind ("Stands against the back wall"), the refusal text, Save, Discard and Default layout buttons, and a reminder of the keys.

## 10. Save and load

- **Save version 4:** the profile gets `room: RoomLayout`. A version 3 save (and older) is upgraded to `DEFAULT_LAYOUT` with everything else kept.
- **Splitting the checks between `meta` and `world`:** `meta` may not import `world`, so `loadProfile` does the structural repair (unknown defs dropped, numbers that are not whole cells dropped, duplicate uids renumbered, a missing interactable added at its default position) using the catalogue from `content`. The geometric repair is `repairLayout(layout)` in `world`, called by the profile store straight after loading: it re-places each piece in placement order with `canPlace`, moves any piece that fails into storage (an interactable that fails is put at its default spot, and if that fails the whole layout falls back to the default), and returns notes. The notes join the save's other notes, which the room's first visit already shows.
- `tests/meta/saveFuzz.test.ts` gains random decorating moves, and a new `world` fuzz test makes thousands of random `canPlace`-accepted moves and checks every rule still holds after each (no overlaps, every interactable reachable, every spot facing its piece, the player never stuck).
- The room's positions in `roomState` stay session-only, as today.

## 11. Steps

Each step ends with typecheck, lint, tests and build passing, and the room looking the same or better at real size.

1. **Per-piece shadows and glows** (ROOM_ART_PLAN step 6). The shell loses everything that moves; shadows and glows are drawn from each piece. No visible change. Can start now, independent of approval for the rest.
2. ✓ **Catalogue and layout in data** (`src/content/furniture.ts`, `DEFAULT_LAYOUT`, `resolveLayout`). `src/world` and the scenes read the resolved layout instead of `FURNITURE`; anchors replace the fixed cursor, booster and cabinet positions; wall pieces snap to the grid. No visible change apart from at most 4-pixel nudges on the wall.
3. ✓ **Placement rules and reachability** (`placement.ts`): `canPlace`, refusals, derived use spots, the flood fill, `repairLayout`, and the tests in section 10. Still no visible change.
4. **Save version 4**: the layout in the profile, the upgrade, the split repair, the fuzz test.
5. **Decorate mode**: `RoomView` shared by the room and the title preview, `DecorateScene`, pick up, move, put down, refusals, storage, save, discard and default layout, keyboard and mouse.
6. **Polish and playtest**: sounds, puffs, markers, the Controls card, the dev menu's "reset room layout", a playtest by Tom. Findings in `docs/DECISIONS.md`.

Later, each with its own plan and approval:

- **New furniture**: a Furniture app on the computer selling pieces for coins, or pieces as rewards (first win against each rival, a champion trophy for the cabinet). Needs `ownedFurniture` and an economy check with `npm run sim -- --economy`.
- **Things on surfaces**: figurines and lamps that sit on a shelf or table top (a second grid on each surface).
- **Second-direction sprites** for corner pieces, and more corner and wall-backed pieces.
- **The cat** as a piece that walks between free floor cells.

## 12. Open decisions for Tom

1. **Approve the plan, and step 1 (shadows and glows) now.** Steps 1–3 change nothing the player sees and make the room code ready for decorating whatever is decided later.
2. **Where furniture comes from.** Recommended: the first version only rearranges the pieces in today's room (the starter set); buying or earning new pieces is a later plan. The alternative is to add a furniture shop in the first version, which is a new part of the economy and needs its own sim check.

Defaults this plan takes (say if any is wrong): no rotation or mirroring (section 7); the five pieces with a job can't be stored; the doormat stays by the door; decorate mode opens with R from the room.
