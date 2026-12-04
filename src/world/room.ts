import type { Rect } from './geometry';

/**
 * The bedroom's layout (GDD §3, STYLE_GUIDE.md §4, docs/ROOM_ART_PLAN.md): a
 * top-down, three-quarter view on a 16-pixel grid, 18×12 tiles, laid out in
 * zones after the main room reference. The back wall takes the top three
 * rows; the bed, computer desk and collection shelf stand against it, the
 * display cabinet against the left wall, the card table on its rug at the
 * right, a bean bag at the bottom left and the cat at the bottom right.
 * Coordinates are room pixels with the origin at the room's top-left corner;
 * the game layer scales them by a whole number and centres the room.
 */
export const TILE = 16;

export const ROOM = {
  widthTiles: 18,
  heightTiles: 12,
  width: 18 * TILE,
  height: 12 * TILE,
  /** Where the floor is: the back wall above it, thin side and front walls around it. */
  floor: { x: 8, y: 3 * TILE, width: 18 * TILE - 16, height: 9 * TILE - 8 },
} as const;

export type Facing = 'up' | 'down' | 'left' | 'right';

/** Furniture the player can use, each with one job (GDD §3). The "desk" is the card table. */
export type InteractableId = 'computer' | 'desk' | 'bookshelf' | 'cabinet' | 'bed';

/** Decoration that only makes the room feel lived in (STYLE_GUIDE.md §2: cosy and owned). */
export type DecorId = 'nightstand' | 'beanBag' | 'catBed' | 'plant' | 'tallPlant' | 'rug' | 'roundRug' | 'doormat';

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
  /** The floor area the player cannot walk through, or null for flat things like rugs. */
  collision: Rect | null;
  /** For usable furniture: the prompt verb and where the player stands after closing its screen, facing it. */
  use: { prompt: string; spot: Spot } | null;
}

export const FURNITURE: readonly Furniture[] = [
  {
    id: 'bed',
    sprite: { x: 26, y: 28, width: 40, height: 66 },
    collision: { x: 26, y: 48, width: 40, height: 46 },
    use: { prompt: 'Sleep', spot: { x: 46, y: 106, facing: 'up' } },
  },
  {
    id: 'nightstand',
    sprite: { x: 8, y: 30, width: 18, height: 34 },
    collision: { x: 8, y: 48, width: 18, height: 16 },
    use: null,
  },
  {
    id: 'computer',
    sprite: { x: 140, y: 20, width: 64, height: 52 },
    collision: { x: 140, y: 48, width: 64, height: 22 },
    use: { prompt: 'Use the computer', spot: { x: 172, y: 82, facing: 'up' } },
  },
  {
    id: 'tallPlant',
    sprite: { x: 205, y: 32, width: 16, height: 38 },
    collision: { x: 207, y: 58, width: 12, height: 12 },
    use: null,
  },
  {
    id: 'bookshelf',
    sprite: { x: 222, y: 2, width: 56, height: 68 },
    collision: { x: 222, y: 48, width: 56, height: 22 },
    use: { prompt: 'Open the binder', spot: { x: 250, y: 82, facing: 'up' } },
  },
  {
    id: 'cabinet',
    sprite: { x: 8, y: 92, width: 22, height: 48 },
    collision: { x: 8, y: 112, width: 22, height: 28 },
    use: { prompt: 'Look at the display cabinet', spot: { x: 40, y: 130, facing: 'left' } },
  },
  {
    id: 'desk',
    sprite: { x: 206, y: 96, width: 64, height: 54 },
    collision: { x: 206, y: 112, width: 64, height: 38 },
    use: { prompt: 'Use the desk', spot: { x: 196, y: 130, facing: 'right' } },
  },
  {
    id: 'beanBag',
    sprite: { x: 30, y: 138, width: 34, height: 30 },
    collision: { x: 32, y: 150, width: 30, height: 16 },
    use: null,
  },
  {
    id: 'plant',
    sprite: { x: 8, y: 156, width: 18, height: 28 },
    collision: { x: 9, y: 172, width: 16, height: 12 },
    use: null,
  },
  {
    id: 'catBed',
    sprite: { x: 238, y: 160, width: 34, height: 22 },
    collision: { x: 240, y: 166, width: 30, height: 14 },
    use: null,
  },
  {
    id: 'rug',
    sprite: { x: 196, y: 100, width: 82, height: 60 },
    collision: null,
    use: null,
  },
  {
    id: 'roundRug',
    sprite: { x: 20, y: 140, width: 68, height: 40 },
    collision: null,
    use: null,
  },
  {
    id: 'doormat',
    sprite: { x: 128, y: 174, width: 32, height: 10 },
    collision: null,
    use: null,
  },
];

/** Where a new session starts: up and out of bed, at its foot (GDD §3). */
export const START_SPOT: Spot = { x: 46, y: 106, facing: 'down' };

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
