import { describe, expect, it } from 'vitest';
import { anchorOf, FURNITURE_DEFS, furnitureDef, MAX_SPRITE_OVERHANG, type FurnitureId } from '../../src/content/furniture';
import { nextInt, seedRng } from '../../src/engine';
import {
  candidateCells,
  DEFAULT_LAYOUT,
  DOOR_SPOT,
  facingTarget,
  footprintRect,
  INTERACTABLE_IDS,
  isFree,
  isReachable,
  layoutProblems,
  movePiece,
  placeFromStorage,
  refusalText,
  resolveLayout,
  ROOM,
  spotFor,
  spriteRect,
  START_SPOT,
  storePiece,
  type RoomLayout,
} from '../../src/world';

const uidOf = (layout: RoomLayout, id: FurnitureId): number => {
  const piece = layout.placed.find((p) => p.def === id);
  if (piece === undefined) throw new Error(`No ${id}`);
  return piece.uid;
};

const refusalOf = (result: ReturnType<typeof movePiece>): string => (result.ok ? 'accepted' : result.refusal.reason);

describe('furniture catalogue (docs/ROOM_PLACEMENT_PLAN.md §3)', () => {
  it('has each piece once, every sprite overhanging its footprint only upwards (or a few pixels)', () => {
    expect(new Set(FURNITURE_DEFS.map((d) => d.id)).size).toBe(FURNITURE_DEFS.length);
    for (const def of FURNITURE_DEFS) {
      const foot = footprintRect(def, 0, 0);
      const sprite = spriteRect(def, 0, 0);
      expect(foot.x - sprite.x, def.id).toBeLessThanOrEqual(MAX_SPRITE_OVERHANG);
      expect(sprite.x + sprite.width - (foot.x + foot.width), def.id).toBeLessThanOrEqual(MAX_SPRITE_OVERHANG);
      expect(sprite.y + sprite.height - (foot.y + foot.height), def.id).toBeLessThanOrEqual(MAX_SPRITE_OVERHANG);
      if (def.kind === 'wallHung' || def.kind === 'flat') {
        // Flat and wall pieces stay inside their cells, so neighbours never cover each other.
        expect(sprite.x >= foot.x && sprite.y >= foot.y && sprite.x + sprite.width <= foot.x + foot.width && sprite.y + sprite.height <= foot.y + foot.height, def.id).toBe(true);
      }
    }
  });

  it('keeps the pieces with a job in the room', () => {
    for (const id of INTERACTABLE_IDS) expect(furnitureDef(id).storable, id).toBe(false);
  });

  it('lists exactly the pieces that have a use as usable', () => {
    expect(FURNITURE_DEFS.filter((d) => d.use !== undefined).map((d) => d.id).sort()).toEqual([...INTERACTABLE_IDS].sort());
  });

  it('keeps every anchor and light inside its sprite', () => {
    for (const d of FURNITURE_DEFS) {
      for (const r of [d.anchors?.cursor, d.anchors?.boosters, d.anchors?.glass]) {
        if (!r) continue;
        expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= d.sprite.width && r.y + r.height <= d.sprite.height, d.id).toBe(true);
      }
      for (const l of d.lights ?? []) {
        if ('x' in l) expect(l.x >= 0 && l.x <= d.sprite.width && l.y >= 0 && l.y <= d.sprite.height, d.id).toBe(true);
      }
    }
    expect(anchorOf('computer', 'cursor')).toBeDefined();
    expect(anchorOf('desk', 'boosters')).toBeDefined();
    expect(anchorOf('window', 'glass')).toBeDefined();
    expect(() => anchorOf('stool', 'cursor')).toThrow();
  });
});

describe('the default layout', () => {
  it('follows every placement rule', () => {
    expect(layoutProblems(DEFAULT_LAYOUT)).toEqual([]);
  });

  it('works out the use spots of the hand-placed room before the grid (the card table now covers its legs)', () => {
    expect(spotFor('bed')).toEqual({ x: 20, y: 132, facing: 'up' });
    expect(spotFor('computer')).toEqual({ x: 104, y: 84, facing: 'up' });
    expect(spotFor('bookshelf')).toEqual({ x: 164, y: 68, facing: 'up' });
    expect(spotFor('cabinet')).toEqual({ x: 204, y: 68, facing: 'up' });
    expect(spotFor('desk')).toEqual({ x: 220, y: 148, facing: 'up' });
    expect(START_SPOT).toEqual({ x: 20, y: 132, facing: 'down' });
  });

  it('lets the player in through the door and to every piece with a job', () => {
    const room = resolveLayout(DEFAULT_LAYOUT);
    expect(isFree(DOOR_SPOT, room.solid)).toBe(true);
    expect(room.unreachable).toEqual([]);
    for (const id of INTERACTABLE_IDS) expect(isReachable(room.reachable, spotFor(id, room)), id).toBe(true);
  });
});

describe('placement rules (docs/ROOM_PLACEMENT_PLAN.md §4)', () => {
  const L = DEFAULT_LAYOUT;

  it('keeps back-wall pieces on the wall line, and lets the bed slide along it', () => {
    expect(refusalOf(movePiece(L, uidOf(L, 'nightstand'), 5, 6))).toBe('needs_back_wall');
    expect(refusalOf(movePiece(L, uidOf(L, 'bookshelf'), 18, 5))).toBe('needs_back_wall');
    expect(refusalOf(movePiece(L, uidOf(L, 'bed'), 0, 5))).toBe('needs_back_wall');
    const stored = storePiece(L, uidOf(L, 'nightstand'));
    if (!stored.ok) throw new Error('the nightstand can be stored');
    expect(refusalOf(movePiece(stored.layout, uidOf(L, 'bed'), 3, 4))).toBe('accepted');
  });

  it('keeps wall pieces on the wall and floor pieces on the floor', () => {
    expect(refusalOf(movePiece(L, uidOf(L, 'poster'), 9, 1))).toBe('off_wall');
    expect(refusalOf(movePiece(L, uidOf(L, 'poster'), 31, 0))).toBe('off_wall');
    expect(refusalOf(movePiece(L, uidOf(L, 'stool'), 22, 3))).toBe('off_floor');
    expect(refusalOf(movePiece(L, uidOf(L, 'stool'), 31, 13))).toBe('off_floor');
    expect(refusalOf(movePiece(L, uidOf(L, 'stool'), 22.5, 13))).toBe('off_grid');
  });

  it('refuses overlaps of the same kind, but lets standing pieces stand on rugs', () => {
    const blocked = movePiece(L, uidOf(L, 'stool'), 25, 12);
    expect(blocked).toEqual({ ok: false, refusal: { reason: 'overlaps', other: 'desk' } });
    if (!blocked.ok) expect(refusalText(blocked.refusal)).toBe('It overlaps the card table.');
    expect(refusalOf(movePiece(L, uidOf(L, 'poster'), 5, 0))).toBe('overlaps');
    expect(refusalOf(movePiece(L, uidOf(L, 'cushion'), 10, 12))).toBe('overlaps');
    expect(refusalOf(movePiece(L, uidOf(L, 'stool'), 12, 12))).toBe('accepted');
  });

  it('keeps the doorway clear, and the doormat stays put', () => {
    expect(refusalOf(movePiece(L, uidOf(L, 'stool'), 15, 22))).toBe('door');
    expect(refusalOf(movePiece(L, uidOf(L, 'doormat'), 10, 22))).toBe('fixed');
  });

  it('refuses a move that blocks the only way to use a piece', () => {
    const result = movePiece(L, uidOf(L, 'pouf'), 12, 9);
    expect(result).toEqual({ ok: false, refusal: { reason: 'blocks_path', cutOff: 'computer' } });
    if (!result.ok) expect(refusalText(result.refusal)).toBe('That would block the way to the computer desk.');
  });

  it('moves a use spot to another side when the front is taken', () => {
    const result = movePiece(L, uidOf(L, 'pouf'), 26, 17);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const room = resolveLayout(result.layout);
    const spot = spotFor('desk', room);
    expect(spot).toEqual({ x: 220, y: 76, facing: 'down' });
    expect(facingTarget(spot, spot.facing, room.pieces)).toBe('desk');
  });

  it('stores decoration and puts it back, but never a piece with a job', () => {
    expect(storePiece(L, uidOf(L, 'bed'))).toEqual({ ok: false, refusal: { reason: 'not_storable' } });
    expect(storePiece(L, uidOf(L, 'doormat'))).toEqual({ ok: false, refusal: { reason: 'not_storable' } });
    const stored = storePiece(L, uidOf(L, 'plant'));
    expect(stored.ok).toBe(true);
    if (!stored.ok) return;
    expect(stored.layout.stored).toEqual(['plant']);
    expect(placeFromStorage(stored.layout, 'pouf', 1, 10)).toEqual({ ok: false, refusal: { reason: 'not_in_storage' } });
    const back = placeFromStorage(stored.layout, 'plant', 12, 12);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.layout.stored).toEqual([]);
    expect(back.layout.placed.at(-1)).toEqual({ uid: L.nextUid, def: 'plant', x: 12, y: 12 });
    expect(layoutProblems(back.layout)).toEqual([]);
  });

  it('keeps every rule through random moves (fuzz, 12 seeds × 150 tries)', () => {
    for (let seed = 1; seed <= 12; seed++) {
      let rng = seedRng(seed);
      let layout: RoomLayout = DEFAULT_LAYOUT;
      let accepted = 0;
      for (let step = 0; step < 150; step++) {
        const [pieceIndex, r1] = nextInt(rng, layout.placed.length);
        const piece = layout.placed[pieceIndex];
        if (piece === undefined) throw new Error('no piece');
        const cells = candidateCells(furnitureDef(piece.def));
        const [cellIndex, r2] = nextInt(r1, cells.length);
        rng = r2;
        const cell = cells[cellIndex];
        if (cell === undefined) throw new Error('no cell');
        const result = movePiece(layout, piece.uid, cell.x, cell.y);
        if (!result.ok) continue;
        accepted++;
        layout = result.layout;
        const problems = layoutProblems(layout);
        if (problems.length > 0) throw new Error(`Seed ${String(seed)}, step ${String(step)}: ${problems.join(' ')}`);
        const room = resolveLayout(layout);
        for (const id of INTERACTABLE_IDS) {
          const spot = spotFor(id, room);
          expect(isFree(spot, room.solid), id).toBe(true);
          expect(facingTarget(spot, spot.facing, room.pieces), id).toBe(id);
          expect(spot.x >= ROOM.floor.x && spot.y <= ROOM.floor.y + ROOM.floor.height, id).toBe(true);
        }
      }
      expect(accepted, `seed ${String(seed)}`).toBeGreaterThan(10);
    }
  });
});
