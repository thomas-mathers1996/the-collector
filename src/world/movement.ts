import { contains, expand, overlaps, type Point, type Rect } from './geometry';
import { isInteractableId, ROOM, type Facing, type Furniture, type InteractableId } from './room';

/**
 * Walking and using furniture (GDD §3: four-directional movement, furniture
 * collision, interaction prompts). Positions are the player's feet: the
 * hitbox is a small box at the feet, so the head can overlap furniture drawn
 * against the wall, as in top-down handheld games.
 */
export const HITBOX = { width: 14, height: 8 } as const;

/** How far in front of the feet the player can reach to use something. */
export const REACH = 8;

/** Extra margin around furniture for using it, so the player need not touch it exactly. */
const USE_MARGIN = 2;

export function hitbox(feet: Point): Rect {
  return { x: feet.x - HITBOX.width / 2, y: feet.y - HITBOX.height, width: HITBOX.width, height: HITBOX.height };
}

/** The walls around the floor, as blocking rectangles. */
export function roomWalls(): Rect[] {
  const { floor, width, height } = ROOM;
  return [
    { x: 0, y: 0, width, height: floor.y },
    { x: 0, y: floor.y + floor.height, width, height: height - floor.y - floor.height },
    { x: 0, y: 0, width: floor.x, height },
    { x: floor.x + floor.width, y: 0, width: width - floor.x - floor.width, height },
  ];
}

/** Everything the player cannot walk through: the walls and every standing piece's footprint. */
export function solidsOf(pieces: readonly Pick<Furniture, 'collision'>[]): Rect[] {
  return [...roomWalls(), ...pieces.flatMap((f) => (f.collision === null ? [] : [f.collision]))];
}

/** True if the player could stand here without overlapping a wall or furniture. */
export function isFree(feet: Point, solid: readonly Rect[]): boolean {
  const box = hitbox(feet);
  return !solid.some((b) => overlaps(box, b));
}

const STEP: Record<Facing, Point> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

/**
 * Moves the feet up to `distance` pixels in one direction and stops flush
 * against the first thing in the way, so the player slides up to furniture
 * rather than stopping short. Starting in a free spot always ends in one.
 */
export function move(feet: Point, facing: Facing, distance: number, solid: readonly Rect[]): Point {
  if (distance <= 0) return feet;
  const box = hitbox(feet);
  const { x: dx, y: dy } = STEP[facing];
  let allowed = distance;
  for (const b of solid) {
    if (dx !== 0) {
      const sharesRows = box.y < b.y + b.height && b.y < box.y + box.height;
      if (!sharesRows) continue;
      const gap = dx > 0 ? b.x - (box.x + box.width) : box.x - (b.x + b.width);
      if (gap >= 0) allowed = Math.min(allowed, gap);
    } else {
      const sharesColumns = box.x < b.x + b.width && b.x < box.x + box.width;
      if (!sharesColumns) continue;
      const gap = dy > 0 ? b.y - (box.y + box.height) : box.y - (b.y + b.height);
      if (gap >= 0) allowed = Math.min(allowed, gap);
    }
  }
  return { x: feet.x + dx * allowed, y: feet.y + dy * allowed };
}

/** The point just in front of the player, where they reach to use something. */
export function reachPoint(feet: Point, facing: Facing): Point {
  const box = hitbox(feet);
  switch (facing) {
    case 'up':
      return { x: feet.x, y: box.y - REACH };
    case 'down':
      return { x: feet.x, y: feet.y + REACH };
    case 'left':
      return { x: box.x - REACH, y: box.y + box.height / 2 };
    case 'right':
      return { x: box.x + box.width + REACH, y: box.y + box.height / 2 };
    default: {
      const unknown: never = facing;
      throw new Error(`Unknown facing ${String(unknown)}`);
    }
  }
}

/** The usable furniture the player is facing and close enough to use, if any. */
export function facingTarget(feet: Point, facing: Facing, pieces: readonly Furniture[]): InteractableId | null {
  const reach = reachPoint(feet, facing);
  for (const piece of pieces) {
    if (piece.collision === null || !isInteractableId(piece.id)) continue;
    if (contains(expand(piece.collision, USE_MARGIN), reach)) return piece.id;
  }
  return null;
}
