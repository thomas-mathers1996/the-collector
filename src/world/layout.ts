import { furnitureDef, type FurnitureDef, type FurnitureId, type InteractableId, type UseSide } from '../content/furniture';
import type { Point, Rect } from './geometry';
import { HITBOX, isFree, solidsOf } from './movement';
import { GRID, INTERACTABLE_IDS, placementOf, type Furniture, type Spot } from './room';

/**
 * Where each piece stands (docs/ROOM_PLACEMENT_PLAN.md §3.2): a layout is
 * plain JSON in placement cells, so it can be saved with the profile later.
 * `resolveLayout` turns it into room pixels, collision and use spots.
 */
export interface PlacedPiece {
  /** Unique in the layout, so two copies of one piece can be told apart. */
  uid: number;
  def: FurnitureId;
  /** Cells from the room's left edge. */
  x: number;
  /** Cells from the room's top edge (wall pieces: 0; floor pieces: 4 and below). */
  y: number;
}

export interface RoomLayout {
  /** In placement order. */
  placed: readonly PlacedPiece[];
  /** Owned pieces that are not in the room. */
  stored: readonly FurnitureId[];
  nextUid: number;
}

/** The doorway in the bottom frame; no standing piece may block the floor in front of it. */
export const DOOR_ZONE: Rect = { x: 112, y: 176, width: 32, height: 16 };

/** Where the player stands coming in through the door: every usable piece must be reachable from here. */
export const DOOR_SPOT: Spot = { x: 128, y: 188, facing: 'up' };

/** The step of the reachability check, in room pixels: smaller than the hitbox and the cells, so it can't step through anything. */
export const LATTICE = 4;

/** The gap between a piece and the player's hitbox at a use spot. */
const USE_GAP = 4;

const p = (uid: number, def: FurnitureId, x: number, y: number): PlacedPiece => ({ uid, def, x, y });

/** Today's room (the dark-plank target, docs/ROOM_ART_PLAN.md §9), and the layout every new player starts with. */
export const DEFAULT_LAYOUT: RoomLayout = {
  placed: [
    // Bed corner.
    p(1, 'bed', 0, 4),
    p(2, 'nightstand', 5, 4),
    // The computer desk, then the collection: binders on the left, card boxes and figurines on the right.
    p(3, 'computer', 9, 4),
    p(4, 'bookshelf', 18, 4),
    p(5, 'cabinet', 23, 4),
    p(6, 'tallPlant', 29, 5),
    // The middle of the room and the card table.
    p(7, 'rug', 9, 10),
    p(8, 'desk', 24, 10),
    p(9, 'stool', 22, 13),
    // Bottom left: a low shelf and a plant.
    p(10, 'lowShelf', 1, 20),
    p(11, 'plant', 6, 22),
    // Bottom right: a cushion, a pouf and a plant.
    p(12, 'cushion', 22, 20),
    p(13, 'pouf', 25, 21),
    p(14, 'cornerPlant', 29, 21),
    p(15, 'doormat', 14, 22),
    // On the back wall.
    p(16, 'hangingPlant', 0, 0),
    p(17, 'window', 4, 0),
    p(18, 'poster', 9, 0),
    p(19, 'corkBoard', 12, 0),
    p(20, 'smallPoster', 16, 0),
    p(21, 'picture', 29, 0),
  ],
  stored: [],
  nextUid: 22,
};

export function footprintRect(def: FurnitureDef, x: number, y: number): Rect {
  return { x: x * GRID, y: y * GRID, width: def.footprint.w * GRID, height: def.footprint.h * GRID };
}

export function spriteRect(def: FurnitureDef, x: number, y: number): Rect {
  return { x: x * GRID + def.sprite.dx, y: y * GRID + def.sprite.dy, width: def.sprite.width, height: def.sprite.height };
}

const latticeKey = (p: Point): string => `${String(p.x)},${String(p.y)}`;

/** Every lattice point the player's feet can walk to from `start` without touching `solid` (a flood fill in LATTICE steps). */
export function reachableFrom(start: Point, solid: readonly Rect[]): Set<string> {
  const seen = new Set<string>();
  if (!isFree(start, solid)) return seen;
  seen.add(latticeKey(start));
  const queue: Point[] = [start];
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i];
    if (here === undefined) break;
    for (const [dx, dy] of [[LATTICE, 0], [-LATTICE, 0], [0, LATTICE], [0, -LATTICE]] as const) {
      const next = { x: here.x + dx, y: here.y + dy };
      const key = latticeKey(next);
      if (seen.has(key) || !isFree(next, solid)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return seen;
}

export function isReachable(reachable: ReadonlySet<string>, spot: Point): boolean {
  return reachable.has(latticeKey(spot));
}

const snapDown = (v: number): number => Math.floor(v / LATTICE) * LATTICE;
const snapUp = (v: number): number => Math.ceil(v / LATTICE) * LATTICE;

/** Where the player stands to use a piece from one side: the middle of that edge, a small gap away, on the lattice, facing the piece. */
export function useSpot(footprint: Rect, side: UseSide): Spot {
  const centreX = footprint.x + footprint.width / 2;
  const centreY = footprint.y + footprint.height / 2;
  switch (side) {
    case 'front':
      return { x: centreX, y: footprint.y + footprint.height + USE_GAP + HITBOX.height, facing: 'up' };
    case 'back':
      return { x: centreX, y: footprint.y - USE_GAP, facing: 'down' };
    case 'left':
      return { x: snapDown(footprint.x - USE_GAP - HITBOX.width / 2), y: centreY + HITBOX.height / 2, facing: 'right' };
    case 'right':
      return { x: snapUp(footprint.x + footprint.width + USE_GAP + HITBOX.width / 2), y: centreY + HITBOX.height / 2, facing: 'left' };
    default: {
      const unknown: never = side;
      throw new Error(`Unknown side ${String(unknown)}`);
    }
  }
}

/** A layout in room pixels: every piece where it stands, what blocks the way and where the player can walk from the door. */
export interface ResolvedRoom {
  pieces: readonly Furniture[];
  solid: readonly Rect[];
  /** Lattice points reachable from the door (see `isReachable`). */
  reachable: ReadonlySet<string>;
  /** Usable pieces with no reachable side to use them from. */
  unreachable: readonly InteractableId[];
}

/**
 * Works out where everything is. A usable piece's spot is the first of its
 * `use.sides` that is free and reachable from the door; if none is, it falls
 * back to the first side and the piece is listed in `unreachable` (the
 * placement rules never accept such a layout).
 */
export function resolveLayout(layout: RoomLayout): ResolvedRoom {
  const base = layout.placed.map((placed) => {
    const def = furnitureDef(placed.def);
    const footprint = footprintRect(def, placed.x, placed.y);
    const placement = placementOf(def.kind);
    return { def, placed, footprint, placement, collision: placement === 'floor' ? footprint : null };
  });
  const solid = solidsOf(base);
  const reachable = reachableFrom(DOOR_SPOT, solid);
  const unreachable: InteractableId[] = [];
  const pieces = base.map(({ def, placed, footprint, placement, collision }): Furniture => {
    let use: Furniture['use'] = null;
    if (def.use !== undefined) {
      const candidates = def.use.sides.map((side) => useSpot(footprint, side));
      const spot = candidates.find((s) => isFree(s, solid) && isReachable(reachable, s));
      if (spot === undefined && isInteractable(def.id)) unreachable.push(def.id);
      const first = candidates[0];
      if (first === undefined) throw new Error(`"${def.id}" has no side to use it from.`);
      use = { prompt: def.use.prompt, spot: spot ?? first };
    }
    return { uid: placed.uid, id: def.id, kind: def.kind, placement, sprite: spriteRect(def, placed.x, placed.y), footprint, collision, use };
  });
  return { pieces, solid, reachable, unreachable };
}

function isInteractable(id: FurnitureId): id is InteractableId {
  return (INTERACTABLE_IDS as readonly FurnitureId[]).includes(id);
}

/** The default room, resolved once. */
export const DEFAULT_ROOM: ResolvedRoom = resolveLayout(DEFAULT_LAYOUT);

/** Every piece of the default room (the room is not editable in the game yet). */
export const FURNITURE: readonly Furniture[] = DEFAULT_ROOM.pieces;

export function furniture(id: FurnitureId, room: ResolvedRoom = DEFAULT_ROOM): Furniture {
  const found = room.pieces.find((f) => f.id === id);
  if (found === undefined) throw new Error(`No furniture "${id}" in the room.`);
  return found;
}

/** The spot in front of a usable piece, facing it: where the player returns after using it. */
export function spotFor(id: InteractableId, room: ResolvedRoom = DEFAULT_ROOM): Spot {
  const use = furniture(id, room).use;
  if (use === null) throw new Error(`"${id}" cannot be used.`);
  return use.spot;
}

/** Where a session starts: out of bed, at its use spot, facing into the room (GDD §3). */
export function startSpot(room: ResolvedRoom = DEFAULT_ROOM): Spot {
  return { ...spotFor('bed', room), facing: 'down' };
}

export const START_SPOT: Spot = startSpot();

