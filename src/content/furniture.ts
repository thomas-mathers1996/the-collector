/**
 * The bedroom's furniture catalogue (docs/ROOM_PLACEMENT_PLAN.md §3.1): what
 * each piece is, apart from where it stands. Pure data like the cards; the
 * room's rules in `src/world` turn a layout of these into positions,
 * collision and use spots.
 *
 * Sizes: `footprint` is in placement cells of 8 room pixels (`CELL`);
 * `sprite` is in room pixels, relative to the footprint's top-left corner.
 * A sprite may rise above its footprint (a shelf's front face, a plant's
 * leaves) and overhang it sideways or downwards by at most
 * `MAX_SPRITE_OVERHANG` pixels, so drawing by the floor line stays right.
 * An `onTop` piece is exempt: it is drawn just in front of its host.
 *
 * Ids are stable: once a layout is saved they are never renamed (like card ids).
 */

/** One placement cell, in room pixels (the room's `GRID`). */
export const CELL = 8;

/** How far a sprite may reach past its footprint to the sides or below it, in room pixels. */
export const MAX_SPRITE_OVERHANG = 4;

/** Furniture the player can use, each with one job (GDD §3). The "desk" is the card table; the "cabinet" is the box shelf with the figurines. */
export type InteractableId = 'computer' | 'desk' | 'bookshelf' | 'cabinet' | 'bed';

/** The usable pieces, in the order the room checks them (bed first). Each is placed exactly once and never stored. */
export const INTERACTABLE_IDS: readonly InteractableId[] = ['bed', 'computer', 'bookshelf', 'cabinet', 'desk'];

export function isInteractableId(id: string): id is InteractableId {
  return (INTERACTABLE_IDS as readonly string[]).includes(id);
}

/** Decoration (STYLE_GUIDE.md §2: cosy and owned). */
export type DecorId =
  | 'nightstand'
  | 'lamp'
  | 'shelfPlant'
  | 'foxFigure'
  | 'bearFigure'
  | 'dogFigure'
  | 'flowerPot'
  | 'shelfLantern'
  | 'stool'
  | 'deskChair'
  | 'pouf'
  | 'cushion'
  | 'lowShelf'
  | 'plant'
  | 'cornerPlant'
  | 'tallPlant'
  | 'rug'
  | 'doormat'
  | 'hangingPlant'
  | 'poster'
  | 'corkBoard'
  | 'smallPoster'
  | 'picture'
  | 'window';

export type FurnitureId = InteractableId | DecorId;

/**
 * How a piece may be placed (Tom's placement rule, docs/ROOM_ART_PLAN.md §9 notes):
 * - `free`: stands anywhere on the floor; finished on every side.
 * - `backWall`: stands with its back edge on the back wall line; slides along the wall only.
 * - `corner`: a back-wall piece whose finished side also touches a side wall (`side`).
 * - `flat`: lies on the floor and can be walked over; may lie under standing pieces.
 * - `wallHung`: hangs in the back-wall strip; its footprint is the full strip height, so it slides left and right.
 * - `onTop`: a small thing that stands on another piece, in one of that piece's `slots` (Tom, 2026-12-08: the lamp on the nightstand). It moves and goes into storage with that piece.
 */
export type FurnitureKind = 'free' | 'backWall' | 'corner' | 'flat' | 'wallHung' | 'onTop';

/** A side of a footprint where the player can stand to use the piece; `front` is below it, facing up. */
export type UseSide = 'front' | 'left' | 'right' | 'back';

/**
 * Which way a placed piece faces: where its front (the side a `front` use
 * spot is on) points. Every piece is drawn facing `down`; a piece with
 * `turned` sprites can also face the other ways (Tom, 2026-12-08), each 90°
 * clockwise from the one before in `TURNS`.
 */
export type Turn = 'down' | 'left' | 'up' | 'right';
export const TURNS: readonly Turn[] = ['down', 'left', 'up', 'right'];

/** A sprite in room pixels, relative to its footprint's top-left. */
export interface PieceSprite {
  dx: number;
  dy: number;
  width: number;
  height: number;
}

/** A rectangle in sprite pixels, from the sprite's top-left corner. */
export interface SpriteRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A light the piece casts, in sprite pixels, so it moves with the piece
 * (docs/ROOM_PLACEMENT_PLAN.md §8): a warm lantern, the amber strip under a
 * shelf, a screen's glow or a window's (its `glass` anchor).
 */
export type PieceLight =
  | { kind: 'lantern'; x: number; y: number }
  | { kind: 'shelfGlow' }
  | { kind: 'screen'; x: number; y: number }
  | { kind: 'window' };

/** Spots on a piece's sprite that the room's touches use: the computer's blinking cursor, the boosters twinkling on the card table, the window's glass where dust drifts. */
export interface PieceAnchors {
  cursor?: SpriteRect;
  boosters?: SpriteRect;
  glass?: SpriteRect;
}

export interface FurnitureDef {
  id: FurnitureId;
  name: string;
  kind: FurnitureKind;
  /** For corner pieces: the side wall its finished side goes against. */
  side?: 'left' | 'right';
  /** In cells. For wall-hung pieces, the wall area it takes (always the strip's full height). */
  footprint: { w: number; h: number };
  /** The sprite in room pixels, relative to the footprint's top-left (dy is negative when it rises above it). For an `onTop` piece, relative to the point it stands on (the middle of its base), and its footprint is unused. */
  sprite: PieceSprite;
  /** Sprites for the other ways the piece can face, relative to the turned footprint (width and height swap for left and right). A PNG named `<id>-<turn>.png` draws each. */
  turned?: Partial<Record<Exclude<Turn, 'down'>, PieceSprite>>;
  /** For usable pieces: the prompt verb and where the player may stand to use it, in order of preference. */
  use?: { prompt: string; sides: readonly UseSide[] };
  /** False for the pieces with a job: they always stay in the room. */
  storable: boolean;
  /** The lights it casts (drawn by the game layer's light map). */
  lights?: readonly PieceLight[];
  anchors?: PieceAnchors;
  /** True for a piece that never moves (the doormat in the doorway). */
  fixed?: boolean;
  /** True for a standing piece the player can walk through (the desk chair, so it can stand where the player uses the desk). It still may not overlap other standing pieces. */
  walkable?: boolean;
  /** Where `onTop` pieces can stand on this one, in sprite pixels of the down-facing sprite: the point under the middle of each one's base. */
  slots?: readonly SpritePoint[];
}

/** A point in sprite pixels, from the sprite's top-left corner. */
export interface SpritePoint {
  x: number;
  y: number;
}

/** The back-wall strip is 4 cells high; wall-hung pieces take all of it. */
export const WALL_ROWS = 4;

const def = (d: FurnitureDef): FurnitureDef => d;
const sprite = (dx: number, dy: number, width: number, height: number): PieceSprite => ({ dx, dy, width, height });

export const FURNITURE_DEFS: readonly FurnitureDef[] = [
  // The five pieces with a job.
  def({ id: 'bed', name: 'Bed', kind: 'free', footprint: { w: 4, h: 6 }, sprite: sprite(0, 0, 32, 48), use: { prompt: 'Sleep', sides: ['front', 'right'] }, storable: false,
    turned: { left: sprite(0, 0, 48, 32), up: sprite(0, 0, 32, 48), right: sprite(0, 0, 48, 32) } }),
  def({ id: 'computer', name: 'Computer desk', kind: 'free', footprint: { w: 8, h: 3 }, sprite: sprite(0, -8, 64, 32), use: { prompt: 'Use the computer', sides: ['front'] }, storable: false,
    lights: [{ kind: 'lantern', x: 54, y: 13 }, { kind: 'screen', x: 31, y: 9 }], anchors: { cursor: { x: 33, y: 8, width: 2, height: 2 } } }),
  def({ id: 'bookshelf', name: 'Binder shelf', kind: 'free', footprint: { w: 5, h: 3 }, sprite: sprite(0, -20, 40, 44), use: { prompt: 'Open the binder', sides: ['front'] }, storable: false, lights: [{ kind: 'shelfGlow' }],
    slots: [{ x: 14, y: 13 }, { x: 33, y: 13 }] }),
  def({ id: 'cabinet', name: 'Box shelf', kind: 'free', footprint: { w: 5, h: 3 }, sprite: sprite(0, -20, 40, 44), use: { prompt: 'Look at the display cabinet', sides: ['front'] }, storable: false, lights: [{ kind: 'shelfGlow' }],
    slots: [{ x: 13, y: 13 }, { x: 30, y: 13 }] }),
  def({ id: 'desk', name: 'Card table', kind: 'free', footprint: { w: 4, h: 4 }, sprite: sprite(0, -8, 32, 40), use: { prompt: 'Use the desk', sides: ['front', 'left', 'right', 'back'] }, storable: false,
    anchors: { boosters: { x: 18, y: 6, width: 10, height: 8 } }, slots: [{ x: 8, y: 12 }, { x: 8, y: 26 }, { x: 24, y: 26 }] }),
  // Standing decoration.
  def({ id: 'nightstand', name: 'Nightstand', kind: 'free', footprint: { w: 2, h: 2 }, sprite: sprite(0, -8, 16, 24), storable: true, slots: [{ x: 8, y: 6 }] }),
  def({ id: 'tallPlant', name: 'Plant by the shelf', kind: 'free', footprint: { w: 2, h: 2 }, sprite: sprite(-2, -16, 20, 32), storable: true }),
  def({ id: 'deskChair', name: 'Desk chair', kind: 'free', footprint: { w: 2, h: 2 }, sprite: sprite(-2, 0, 20, 16), storable: true, walkable: true }),
  def({ id: 'stool', name: 'Stool', kind: 'free', footprint: { w: 2, h: 1 }, sprite: sprite(0, -8, 16, 16), storable: true }),
  def({ id: 'lowShelf', name: 'Low shelf', kind: 'free', footprint: { w: 4, h: 3 }, sprite: sprite(0, -16, 32, 40), storable: true, slots: [{ x: 8, y: 18 }, { x: 25, y: 18 }] }),
  def({ id: 'plant', name: 'Floor plant', kind: 'free', footprint: { w: 2, h: 1 }, sprite: sprite(-4, -22, 24, 32), storable: true }),
  def({ id: 'pouf', name: 'Pouf', kind: 'free', footprint: { w: 3, h: 2 }, sprite: sprite(-2, -10, 28, 26), storable: true }),
  def({ id: 'cornerPlant', name: 'Corner plant', kind: 'free', footprint: { w: 2, h: 2 }, sprite: sprite(-2, -24, 22, 36), storable: true }),
  // On top of other pieces.
  def({ id: 'lamp', name: 'Lamp', kind: 'onTop', footprint: { w: 1, h: 1 }, sprite: sprite(-4, -11, 8, 11), storable: true, lights: [{ kind: 'lantern', x: 4, y: 4 }] }),
  def({ id: 'shelfPlant', name: 'Small potted plant', kind: 'onTop', footprint: { w: 1, h: 1 }, sprite: sprite(-6, -14, 12, 14), storable: true }),
  def({ id: 'foxFigure', name: 'Fox figure', kind: 'onTop', footprint: { w: 1, h: 1 }, sprite: sprite(-6, -13, 12, 13), storable: true }),
  def({ id: 'bearFigure', name: 'Bear figure', kind: 'onTop', footprint: { w: 1, h: 1 }, sprite: sprite(-6, -13, 12, 13), storable: true }),
  def({ id: 'flowerPot', name: 'Flower pot', kind: 'onTop', footprint: { w: 1, h: 1 }, sprite: sprite(-8, -17, 16, 17), storable: true }),
  def({ id: 'shelfLantern', name: 'Lantern', kind: 'onTop', footprint: { w: 1, h: 1 }, sprite: sprite(-4, -12, 9, 12), storable: true, lights: [{ kind: 'lantern', x: 4, y: 5 }] }),
  def({ id: 'dogFigure', name: 'Dog figure', kind: 'onTop', footprint: { w: 1, h: 1 }, sprite: sprite(-6, -12, 12, 12), storable: true }),
  // Flat on the floor.
  def({ id: 'rug', name: 'Rug', kind: 'flat', footprint: { w: 12, h: 8 }, sprite: sprite(0, 0, 96, 64), storable: true }),
  def({ id: 'cushion', name: 'Floor cushion', kind: 'flat', footprint: { w: 3, h: 3 }, sprite: sprite(0, 2, 24, 18), storable: true }),
  def({ id: 'doormat', name: 'Doormat', kind: 'flat', footprint: { w: 4, h: 2 }, sprite: sprite(0, 4, 32, 12), storable: false, fixed: true }),
  // On the back wall.
  def({ id: 'hangingPlant', name: 'Hanging plant', kind: 'wallHung', footprint: { w: 3, h: WALL_ROWS }, sprite: sprite(2, 1, 19, 31), storable: true }),
  def({ id: 'window', name: 'Window', kind: 'wallHung', footprint: { w: 5, h: WALL_ROWS }, sprite: sprite(0, 4, 40, 24), storable: false,
    lights: [{ kind: 'window' }], anchors: { glass: { x: 5, y: 6, width: 30, height: 12 } } }),
  def({ id: 'poster', name: 'Poster', kind: 'wallHung', footprint: { w: 3, h: WALL_ROWS }, sprite: sprite(1, 2, 22, 28), storable: true }),
  def({ id: 'corkBoard', name: 'Cork board', kind: 'wallHung', footprint: { w: 4, h: WALL_ROWS }, sprite: sprite(1, 4, 30, 24), storable: true }),
  def({ id: 'smallPoster', name: 'Small picture', kind: 'wallHung', footprint: { w: 2, h: WALL_ROWS }, sprite: sprite(0, 6, 16, 21), storable: true }),
  def({ id: 'picture', name: 'Picture', kind: 'wallHung', footprint: { w: 3, h: WALL_ROWS }, sprite: sprite(1, 6, 22, 21), storable: true }),
];

export function furnitureDef(id: FurnitureId): FurnitureDef {
  const found = FURNITURE_DEFS.find((d) => d.id === id);
  if (found === undefined) throw new Error(`No furniture "${id}".`);
  return found;
}

/** Where `onTop` pieces can stand on a piece facing `turn` (slots are on the down-facing sprite, so a turned piece has none). */
export function slotsFor(def: FurnitureDef, turn: Turn): readonly SpritePoint[] {
  return turn === 'down' ? (def.slots ?? []) : [];
}

/** The ways a piece can face, `down` first, in clockwise order. */
export function turnsOf(def: FurnitureDef): Turn[] {
  return TURNS.filter((t) => t === 'down' || def.turned?.[t] !== undefined);
}

/** The next way a piece can face, turning clockwise (the same way if it can't turn). */
export function nextTurn(def: FurnitureDef, turn: Turn): Turn {
  const turns = turnsOf(def);
  return turns[(turns.indexOf(turn) + 1) % turns.length] ?? 'down';
}

/** The footprint in cells when facing `turn`: width and height swap for left and right. */
export function footprintFor(def: FurnitureDef, turn: Turn): { w: number; h: number } {
  return turn === 'left' || turn === 'right' ? { w: def.footprint.h, h: def.footprint.w } : def.footprint;
}

/** The sprite when facing `turn` (the down sprite for a turn the piece doesn't have). */
export function spriteFor(def: FurnitureDef, turn: Turn): PieceSprite {
  return turn === 'down' ? def.sprite : (def.turned?.[turn] ?? def.sprite);
}

const SIDE_VECTORS: Record<UseSide, readonly [number, number]> = { front: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] };
const TURN_STEPS: Record<Turn, number> = { down: 0, left: 1, up: 2, right: 3 };

/** A use side of the piece facing down, as a side of the footprint once the piece faces `turn` (each step turns 90° clockwise on screen). */
export function turnSide(side: UseSide, turn: Turn): UseSide {
  let [x, y] = SIDE_VECTORS[side];
  for (let i = 0; i < TURN_STEPS[turn]; i++) [x, y] = [-y, x];
  const found = (Object.keys(SIDE_VECTORS) as UseSide[]).find((s) => SIDE_VECTORS[s][0] === x && SIDE_VECTORS[s][1] === y);
  if (found === undefined) throw new Error(`No side for ${String(x)},${String(y)}`);
  return found;
}

/** An anchor every piece of that kind must have (a missing one is a data error, caught by the tests). */
export function anchorOf(id: FurnitureId, name: keyof PieceAnchors): SpriteRect {
  const found = furnitureDef(id).anchors?.[name];
  if (found === undefined) throw new Error(`Furniture "${id}" has no "${name}" anchor.`);
  return found;
}
