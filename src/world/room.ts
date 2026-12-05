import type { Rect } from './geometry';

/**
 * The bedroom's layout (GDD §3, STYLE_GUIDE.md §4, docs/ROOM_ART_PLAN.md): an
 * elevated top-down view (camera almost straight down), 16×12 tiles of 16 pixels, laid out like the
 * dark-plank target image chosen on 2026-12-05. The room is an empty shell
 * (floor, back wall, window, frame and door) with every piece of furniture
 * and decor as its own sprite, so the player can decorate it later: each
 * footprint sits on the `GRID` (8 room pixels). The back wall takes the top
 * two rows. Coordinates are room pixels with the origin at the room's
 * top-left corner; the game layer scales them by a whole number.
 */
export const TILE = 16;

/** The placement grid: every floor footprint starts and ends on it (for decorating later). */
export const GRID = 8;

export const ROOM = {
  widthTiles: 16,
  heightTiles: 12,
  width: 16 * TILE,
  height: 12 * TILE,
  /** Where the floor is: the back wall above it; the frame around the room is drawn outside it. */
  floor: { x: 0, y: 2 * TILE, width: 16 * TILE, height: 10 * TILE },
} as const;

export type Facing = 'up' | 'down' | 'left' | 'right';

/** Furniture the player can use, each with one job (GDD §3). The "desk" is the card table; the "cabinet" is the box shelf with the figurines. */
export type InteractableId = 'computer' | 'desk' | 'bookshelf' | 'cabinet' | 'bed';

/** Decoration (STYLE_GUIDE.md §2: cosy and owned): standing pieces, flat floor pieces and things hung on the wall. */
export type DecorId =
  | 'nightstand'
  | 'stool'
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

/** Where a piece lives: standing on the floor (it blocks the way), lying flat on the floor, or hung on the back wall. */
export type Placement = 'floor' | 'flat' | 'wall';

/** A feet position and the way the player faces there. */
export interface Spot {
  x: number;
  y: number;
  facing: Facing;
}

export interface Furniture {
  id: FurnitureId;
  placement: Placement;
  /** Where the sprite is drawn (a standing piece may rise into the back wall). */
  sprite: Rect;
  /** The floor area the player cannot walk through, on the grid; null for flat and wall pieces. */
  collision: Rect | null;
  /** For usable furniture: the prompt verb and where the player stands after closing its screen, facing it. */
  use: { prompt: string; spot: Spot } | null;
}

const standing = (id: FurnitureId, sprite: Rect, collision: Rect, use: Furniture['use'] = null): Furniture => ({ id, placement: 'floor', sprite, collision, use });
const flat = (id: DecorId, sprite: Rect): Furniture => ({ id, placement: 'flat', sprite, collision: null, use: null });
const onWall = (id: DecorId, sprite: Rect): Furniture => ({ id, placement: 'wall', sprite, collision: null, use: null });
const r = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });

export const FURNITURE: readonly Furniture[] = [
  // Bed corner.
  standing('bed', r(8, 32, 40, 88), r(8, 40, 40, 80), { prompt: 'Sleep', spot: { x: 28, y: 132, facing: 'up' } }),
  standing('nightstand', r(48, 28, 16, 36), r(48, 40, 16, 24)),
  // Computer desk with its chair.
  standing('computer', r(72, 20, 64, 54), r(72, 32, 64, 40), { prompt: 'Use the computer', spot: { x: 104, y: 84, facing: 'up' } }),
  // The collection: binders on the left, card boxes and figurines on the right.
  standing('bookshelf', r(144, 12, 40, 44), r(144, 32, 40, 24), { prompt: 'Open the binder', spot: { x: 164, y: 68, facing: 'up' } }),
  standing('cabinet', r(184, 12, 40, 44), r(184, 32, 40, 24), { prompt: 'Look at the display cabinet', spot: { x: 204, y: 68, facing: 'up' } }),
  standing('tallPlant', r(230, 24, 20, 32), r(232, 40, 16, 16)),
  // The middle of the room and the card table.
  flat('rug', r(72, 80, 96, 64)),
  standing('desk', r(192, 72, 56, 64), r(192, 80, 56, 48), { prompt: 'Use the desk', spot: { x: 220, y: 140, facing: 'up' } }),
  standing('stool', r(176, 92, 16, 20), r(176, 104, 16, 8)),
  // Bottom left: a low shelf and a plant.
  standing('lowShelf', r(8, 138, 32, 50), r(8, 160, 32, 24)),
  standing('plant', r(44, 154, 24, 32), r(48, 176, 16, 8)),
  // Bottom right: a cushion, a pouf and a plant.
  flat('cushion', r(176, 162, 24, 18)),
  standing('pouf', r(200, 152, 28, 32), r(200, 168, 24, 16)),
  standing('cornerPlant', r(230, 144, 22, 36), r(232, 168, 16, 16)),
  flat('doormat', r(112, 180, 32, 12)),
  // On the back wall.
  onWall('hangingPlant', r(6, 2, 18, 30)),
  onWall('window', r(29, 4, 40, 24)),
  onWall('poster', r(74, 4, 16, 20)),
  onWall('corkBoard', r(94, 6, 36, 16)),
  onWall('smallPoster', r(132, 6, 12, 14)),
  onWall('picture', r(236, 6, 14, 14)),
];

/** Where a new session starts: up and out of bed, at its foot (GDD §3). */
export const START_SPOT: Spot = { x: 28, y: 132, facing: 'down' };

export function furniture(id: FurnitureId): Furniture {
  const found = FURNITURE.find((f) => f.id === id);
  if (found === undefined) throw new Error(`No furniture "${id}".`);
  return found;
}

/** The spot in front of a piece of furniture, facing it: where the player returns after using it. */
export function spotFor(id: InteractableId): Spot {
  const use = furniture(id).use;
  if (use === null) throw new Error(`"${id}" cannot be used.`);
  return use.spot;
}

export function isInteractable(id: FurnitureId): id is InteractableId {
  return furniture(id).use !== null;
}
