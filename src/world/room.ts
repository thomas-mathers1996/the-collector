import type { Rect } from './geometry';

/**
 * The bedroom's layout (GDD §3, STYLE_GUIDE.md §4): a top-down,
 * three-quarter view on a 16-pixel grid, 14×9 tiles. The back wall takes the
 * top two rows; furniture stands against it or the right wall. Coordinates
 * are room pixels with the origin at the room's top-left corner; the game
 * layer scales them by a whole number and centres the room on screen.
 */
export const TILE = 16;

export const ROOM = {
  widthTiles: 14,
  heightTiles: 9,
  width: 14 * TILE,
  height: 9 * TILE,
  /** Where the floor is: the back wall above it, thin side and front walls around it. */
  floor: { x: 8, y: 2 * TILE, width: 14 * TILE - 16, height: 7 * TILE - 8 },
} as const;

export type Facing = 'up' | 'down' | 'left' | 'right';

/** Furniture the player can use, each with one job (GDD §3). */
export type InteractableId = 'computer' | 'desk' | 'bookshelf' | 'cabinet' | 'bed';

/** Decoration that only makes the room feel lived in (STYLE_GUIDE.md §2: cosy and owned). */
export type DecorId = 'nightstand' | 'armchair' | 'lamp' | 'plant' | 'tallPlant' | 'rug';

export type FurnitureId = InteractableId | DecorId;

/** A feet position and the way the player faces there. */
export interface Spot {
  x: number;
  y: number;
  facing: Facing;
}

export interface Furniture {
  id: FurnitureId;
  /** Where the sprite is drawn (it may rise into the back wall). */
  sprite: Rect;
  /** The floor area the player cannot walk through, or null for flat things like the rug. */
  collision: Rect | null;
  /** For usable furniture: the prompt verb and where the player stands after closing its screen, facing it. */
  use: { prompt: string; spot: Spot } | null;
}

export const FURNITURE: readonly Furniture[] = [
  {
    id: 'bed',
    sprite: { x: 16, y: 16, width: 32, height: 48 },
    collision: { x: 16, y: 32, width: 32, height: 32 },
    use: { prompt: 'Sleep', spot: { x: 32, y: 76, facing: 'up' } },
  },
  {
    id: 'desk',
    sprite: { x: 64, y: 16, width: 48, height: 32 },
    collision: { x: 64, y: 32, width: 48, height: 16 },
    use: { prompt: 'Use the desk', spot: { x: 88, y: 60, facing: 'up' } },
  },
  {
    id: 'computer',
    sprite: { x: 128, y: 8, width: 32, height: 40 },
    collision: { x: 128, y: 32, width: 32, height: 16 },
    use: { prompt: 'Use the computer', spot: { x: 144, y: 60, facing: 'up' } },
  },
  {
    id: 'bookshelf',
    sprite: { x: 176, y: 0, width: 32, height: 46 },
    collision: { x: 176, y: 32, width: 32, height: 14 },
    use: { prompt: 'Open the binder', spot: { x: 192, y: 58, facing: 'up' } },
  },
  {
    id: 'cabinet',
    sprite: { x: 198, y: 64, width: 18, height: 40 },
    collision: { x: 198, y: 80, width: 18, height: 24 },
    use: { prompt: 'Look at the display cabinet', spot: { x: 186, y: 96, facing: 'right' } },
  },
  {
    id: 'nightstand',
    sprite: { x: 48, y: 18, width: 16, height: 30 },
    collision: { x: 49, y: 34, width: 14, height: 14 },
    use: null,
  },
  {
    id: 'armchair',
    sprite: { x: 29, y: 98, width: 22, height: 24 },
    collision: { x: 30, y: 110, width: 20, height: 12 },
    use: null,
  },
  {
    id: 'lamp',
    sprite: { x: 53, y: 90, width: 10, height: 32 },
    collision: { x: 55, y: 116, width: 6, height: 6 },
    use: null,
  },
  {
    id: 'tallPlant',
    sprite: { x: 194, y: 104, width: 20, height: 32 },
    collision: { x: 197, y: 126, width: 14, height: 10 },
    use: null,
  },
  {
    id: 'plant',
    sprite: { x: 8, y: 108, width: 16, height: 28 },
    collision: { x: 8, y: 122, width: 16, height: 14 },
    use: null,
  },
  {
    id: 'rug',
    sprite: { x: 72, y: 72, width: 64, height: 40 },
    collision: null,
    use: null,
  },
];

/** Where a new session starts: up and out of bed (GDD §3). */
export const START_SPOT: Spot = { x: 32, y: 76, facing: 'down' };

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
