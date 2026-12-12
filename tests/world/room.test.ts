import { describe, expect, it } from 'vitest';
import { nextFloat, nextInt, seedRng } from '../../src/engine';
import {
  DEFAULT_ROOM,
  facingTarget as facingTargetIn,
  isFree as isFreeIn,
  move as moveIn,
  FURNITURE,
  GRID,
  hitbox,
  isInteractable,
  overlaps,
  ROOM,
  spotFor,
  START_SPOT,
  TILE,
  type Facing,
  type InteractableId,
  type Point,
  type Rect,
} from '../../src/world';

const SOLID = DEFAULT_ROOM.solid;
const blockers = (): readonly Rect[] => SOLID;
const isFree = (feet: Point, solid: readonly Rect[] = SOLID): boolean => isFreeIn(feet, solid);
const move = (feet: Point, facing: Facing, distance: number, solid: readonly Rect[] = SOLID): Point => moveIn(feet, facing, distance, solid);
const facingTarget = (feet: Point, facing: Facing): InteractableId | null => facingTargetIn(feet, facing, FURNITURE);

const FACINGS: readonly Facing[] = ['up', 'down', 'left', 'right'];
const INTERACTABLES: readonly InteractableId[] = ['computer', 'desk', 'bookshelf', 'cabinet', 'bed'];

describe('room layout (GDD §3)', () => {
  it('is 16 by 12 tiles of 16 pixels, with every object of GDD §3 usable', () => {
    expect([ROOM.width, ROOM.height]).toEqual([16 * TILE, 12 * TILE]);
    expect(FURNITURE.filter((f) => isInteractable(f.id)).map((f) => f.id).sort()).toEqual([...INTERACTABLES].sort());
  });

  it('keeps sprites inside the room and footprints on the floor, without overlapping each other', () => {
    const room = { x: 0, y: 0, width: ROOM.width, height: ROOM.height };
    const floor = ROOM.floor;
    const footprints = FURNITURE.flatMap((f) => (f.collision === null ? [] : [{ id: f.id, rect: f.collision }]));
    for (const piece of FURNITURE) {
      expect(piece.sprite.x >= 0 && piece.sprite.y >= 0 && piece.sprite.x + piece.sprite.width <= room.width && piece.sprite.y + piece.sprite.height <= room.height, piece.id).toBe(true);
    }
    for (const { id, rect } of footprints) {
      expect(rect.x >= floor.x && rect.y >= floor.y && rect.x + rect.width <= floor.x + floor.width && rect.y + rect.height <= floor.y + floor.height, id).toBe(true);
      for (const other of footprints) if (other.id !== id) expect(overlaps(rect, other.rect), `${id} and ${other.id}`).toBe(false);
    }
  });

  it('puts every footprint on the placement grid, and only standing pieces block the way (decorating later)', () => {
    const onGrid = (v: number): boolean => v % GRID === 0;
    for (const piece of FURNITURE) {
      const c = piece.collision;
      expect(c === null, piece.id).toBe(piece.placement !== 'floor' || piece.id === 'deskChair');
      if (c !== null) expect([c.x, c.y, c.width, c.height].every(onGrid), piece.id).toBe(true);
      if (piece.placement === 'wall') expect(piece.sprite.y + piece.sprite.height <= ROOM.floor.y, piece.id).toBe(true);
    }
  });

  it('the start spot is free and faces nothing', () => {
    expect(isFree(START_SPOT)).toBe(true);
    expect(facingTarget(START_SPOT, START_SPOT.facing)).toBeNull();
  });

  it('each object\'s spot is free and faces that object', () => {
    for (const id of INTERACTABLES) {
      const spot = spotFor(id);
      expect(isFree(spot), id).toBe(true);
      expect(facingTarget(spot, spot.facing), id).toBe(id);
    }
  });

  it('facing away from an object does not use it', () => {
    const spot = spotFor('computer');
    expect(facingTarget(spot, 'down')).toBeNull();
    expect(facingTarget({ x: spot.x, y: spot.y + 20 }, 'up')).toBeNull();
  });
});

describe('movement', () => {
  it('walks freely across open floor', () => {
    expect(move({ x: 100, y: 100 }, 'right', 5)).toEqual({ x: 105, y: 100 });
    expect(move({ x: 100, y: 100 }, 'up', 3.5)).toEqual({ x: 100, y: 96.5 });
    expect(move({ x: 100, y: 100 }, 'left', 0)).toEqual({ x: 100, y: 100 });
  });

  it('stops flush against furniture and walls', () => {
    const computer = spotFor('computer');
    const atComputer = move(computer, 'up', 100);
    expect(hitbox(atComputer).y).toBe(56);
    expect(move({ x: 100, y: 150 }, 'left', 500).x - 7).toBe(ROOM.floor.x);
    expect(move({ x: 100, y: 100 }, 'down', 500).y).toBe(ROOM.floor.y + ROOM.floor.height);
    // Pushing into something already touched goes nowhere.
    expect(move(atComputer, 'up', 10)).toEqual(atComputer);
  });

  it('never ends inside a wall or furniture (random walks, 40 seeds)', () => {
    const solid = blockers();
    for (let seed = 1; seed <= 40; seed++) {
      let rng = seedRng(seed);
      let feet: Point = START_SPOT;
      for (let step = 0; step < 500; step++) {
        const [f, r1] = nextInt(rng, 4);
        const [d, r2] = nextFloat(r1);
        rng = r2;
        feet = move(feet, FACINGS[f] ?? 'up', d * 24, solid);
        if (!isFree(feet, solid)) throw new Error(`Seed ${seed}, step ${step}: stuck in something at ${feet.x},${feet.y}`);
      }
    }
  });

  it('every object can be reached on foot from the start', () => {
    const key = (p: Point): string => `${p.x},${p.y}`;
    const seen = new Set<string>([key(START_SPOT)]);
    const queue: Point[] = [START_SPOT];
    while (queue.length > 0) {
      const here = queue.shift();
      if (here === undefined) break;
      for (const facing of FACINGS) {
        const next = move(here, facing, 2);
        if (!seen.has(key(next))) {
          seen.add(key(next));
          queue.push(next);
        }
      }
    }
    for (const id of INTERACTABLES) expect(seen.has(key(spotFor(id))), id).toBe(true);
  });
});
