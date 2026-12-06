import { CELL, type FurnitureId, type FurnitureKind, type InteractableId } from '../content/furniture';
import type { Rect } from './geometry';

export type { DecorId, FurnitureId, FurnitureKind, InteractableId } from '../content/furniture';

/**
 * The bedroom's frame (GDD §3, STYLE_GUIDE.md §4, docs/ROOM_ART_PLAN.md): an
 * elevated top-down view (camera almost straight down), 16×12 tiles of 16
 * pixels. The room is an empty shell (floor, back wall, window, frame and
 * door) with every piece of furniture and decor as its own sprite placed on
 * the `GRID` (docs/ROOM_PLACEMENT_PLAN.md). The back wall takes the top two
 * rows. Coordinates are room pixels with the origin at the room's top-left
 * corner; the game layer scales them by a whole number. Where each piece
 * stands is a layout (`src/world/layout.ts`).
 */
export const TILE = 16;

/** The placement grid: one cell is 8 room pixels, and every footprint starts and ends on it. */
export const GRID = CELL;

export const ROOM = {
  widthTiles: 16,
  heightTiles: 12,
  width: 16 * TILE,
  height: 12 * TILE,
  /** Where the floor is: the back wall above it; the frame around the room is drawn outside it. */
  floor: { x: 0, y: 2 * TILE, width: 16 * TILE, height: 10 * TILE },
} as const;

/** The room in placement cells: 32 columns, 4 rows of back wall, then 20 rows of floor. */
export const CELLS = {
  columns: ROOM.width / GRID,
  wallRows: ROOM.floor.y / GRID,
  floorRows: ROOM.floor.height / GRID,
} as const;

export type Facing = 'up' | 'down' | 'left' | 'right';

/** Where a piece lives, as drawing and collision see it: standing on the floor (it blocks the way), lying flat on the floor, or hung on the back wall. */
export type Placement = 'floor' | 'flat' | 'wall';

export function placementOf(kind: FurnitureKind): Placement {
  switch (kind) {
    case 'free':
    case 'backWall':
    case 'corner':
      return 'floor';
    case 'flat':
      return 'flat';
    case 'wallHung':
      return 'wall';
    default: {
      const unknown: never = kind;
      throw new Error(`Unknown furniture kind ${String(unknown)}`);
    }
  }
}

/** A feet position and the way the player faces there. */
export interface Spot {
  x: number;
  y: number;
  facing: Facing;
}

/** A piece where it stands in the room, in room pixels (worked out from a layout by `resolveLayout`). */
export interface Furniture {
  /** This placement's id in the layout (two copies of a piece have different uids). */
  uid: number;
  id: FurnitureId;
  kind: FurnitureKind;
  placement: Placement;
  /** Where the sprite is drawn (a standing piece may rise into the back wall). */
  sprite: Rect;
  /** The cells the piece takes, in room pixels, for every kind (wall pieces: on the wall). */
  footprint: Rect;
  /** The floor area the player cannot walk through, on the grid; null for flat and wall pieces. */
  collision: Rect | null;
  /** For usable furniture: the prompt verb and where the player stands to use it (and after closing its screen), facing it. */
  use: { prompt: string; spot: Spot } | null;
}

export function isInteractableId(id: FurnitureId): id is InteractableId {
  return id === 'computer' || id === 'desk' || id === 'bookshelf' || id === 'cabinet' || id === 'bed';
}

export const INTERACTABLE_IDS: readonly InteractableId[] = ['bed', 'computer', 'bookshelf', 'cabinet', 'desk'];
