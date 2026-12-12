import { footprintFor, furnitureDef, slotsFor, spriteFor, turnSide, type FurnitureDef, type FurnitureId, type InteractableId, type Turn, type UseSide } from '../content/furniture';
import { DEFAULT_LAYOUT, type PlacedPiece, type RoomLayout } from '../content/roomLayout';

export { DEFAULT_LAYOUT };
export type { PlacedPiece, RoomLayout };
import type { Point, Rect } from './geometry';
import { HITBOX, isFree, solidsOf } from './movement';
import { GRID, isInteractableId, placementOf, type Furniture, type Spot } from './room';

/** The doorway in the bottom frame; no standing piece may block the floor in front of it. */
export const DOOR_ZONE: Rect = { x: 112, y: 176, width: 32, height: 16 };

/** Where the player stands coming in through the door: every usable piece must be reachable from here. */
export const DOOR_SPOT: Spot = { x: 128, y: 188, facing: 'up' };

/** The step of the reachability check, in room pixels: smaller than the hitbox and the cells, so it can't step through anything. */
export const LATTICE = 4;

/** The gap between a piece and the player's hitbox at a use spot. */
const USE_GAP = 4;

export function footprintRect(def: FurnitureDef, x: number, y: number, turn: Turn = 'down'): Rect {
  const f = footprintFor(def, turn);
  return { x: x * GRID, y: y * GRID, width: f.w * GRID, height: f.h * GRID };
}

export function spriteRect(def: FurnitureDef, x: number, y: number, turn: Turn = 'down'): Rect {
  const s = spriteFor(def, turn);
  return { x: x * GRID + s.dx, y: y * GRID + s.dy, width: s.width, height: s.height };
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
  const base = layout.placed
    .filter((placed) => placed.on === undefined)
    .map((placed) => {
      const def = furnitureDef(placed.def);
      const turn = placed.turn ?? 'down';
      const footprint = footprintRect(def, placed.x, placed.y, turn);
      const placement = placementOf(def.kind);
      return { def, placed, turn, footprint, placement, collision: placement === 'floor' && def.walkable !== true ? footprint : null };
    });
  const solid = solidsOf(base);
  const reachable = reachableFrom(DOOR_SPOT, solid);
  const unreachable: InteractableId[] = [];
  const pieces = base.map(({ def, placed, turn, footprint, placement, collision }): Furniture => {
    let use: Furniture['use'] = null;
    if (def.use !== undefined) {
      const candidates = def.use.sides.map((side) => useSpot(footprint, turnSide(side, turn)));
      const spot = candidates.find((s) => isFree(s, solid) && isReachable(reachable, s));
      if (spot === undefined && isInteractableId(def.id)) unreachable.push(def.id);
      const first = candidates[0];
      if (first === undefined) throw new Error(`"${def.id}" has no side to use it from.`);
      use = { prompt: def.use.prompt, spot: spot ?? first };
    }
    const sprite = spriteRect(def, placed.x, placed.y, turn);
    return { uid: placed.uid, id: def.id, kind: def.kind, turn, placement, sprite, footprint, floorLine: footprint.y + footprint.height, on: null, collision, use };
  });
  // Pieces on top of others, where their host stands (one whose host or slot is missing is left out; the placement rules refuse it).
  for (const placed of layout.placed) {
    if (placed.on === undefined) continue;
    const host = pieces.find((p) => p.uid === placed.on?.uid);
    const slot = host === undefined ? undefined : slotsFor(furnitureDef(host.id), host.turn)[placed.on.slot];
    if (host === undefined || slot === undefined) continue;
    pieces.push(onTopPiece(placed, host, slot));
  }
  return { pieces, solid, reachable, unreachable };
}

/** A piece standing in a slot of `host`: its sprite's base on the slot, sorting just in front of the host. */
function onTopPiece(placed: PlacedPiece, host: Furniture, slot: { x: number; y: number }): Furniture {
  const def = furnitureDef(placed.def);
  const sprite = { x: host.sprite.x + slot.x + def.sprite.dx, y: host.sprite.y + slot.y + def.sprite.dy, width: def.sprite.width, height: def.sprite.height };
  return {
    uid: placed.uid,
    id: def.id,
    kind: def.kind,
    turn: 'down',
    placement: 'top',
    sprite,
    footprint: sprite,
    floorLine: host.floorLine + 0.5,
    on: { uid: host.uid, slot: placed.on?.slot ?? 0 },
    collision: null,
    use: null,
  };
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

