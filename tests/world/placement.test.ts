import { describe, expect, it } from 'vitest';
import { anchorOf, footprintFor, FURNITURE_DEFS, furnitureDef, MAX_SPRITE_OVERHANG, nextTurn, TURNS, turnSide, turnsOf, type FurnitureId } from '../../src/content/furniture';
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
  placeOnTopFromStorage,
  putOnTop,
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
      if (def.kind === 'onTop') continue; // drawn just in front of its host, so its footprint is unused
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
    expect(spotFor('bed')).toEqual({ x: 16, y: 92, facing: 'up' });
    expect(spotFor('computer')).toEqual({ x: 104, y: 68, facing: 'up' });
    expect(spotFor('bookshelf')).toEqual({ x: 164, y: 68, facing: 'up' });
    expect(spotFor('cabinet')).toEqual({ x: 204, y: 68, facing: 'up' });
    expect(spotFor('desk')).toEqual({ x: 224, y: 132, facing: 'up' });
    expect(START_SPOT).toEqual({ x: 16, y: 92, facing: 'down' });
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

  it('lets the furniture that stood against the back wall stand anywhere on the floor (Tom, 2026-12-07)', () => {
    expect(refusalOf(movePiece(L, uidOf(L, 'nightstand'), 5, 6))).toBe('accepted');
    expect(refusalOf(movePiece(L, uidOf(L, 'bookshelf'), 12, 18))).toBe('accepted');
    expect(refusalOf(movePiece(L, uidOf(L, 'bed'), 0, 5))).toBe('accepted');
    expect(refusalOf(movePiece(L, uidOf(L, 'computer'), 4, 19))).toBe('overlaps');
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
    // The desk chair stands where the player uses the computer; move it away first.
    const away = movePiece(L, uidOf(L, 'deskChair'), 20, 14);
    if (!away.ok) throw new Error(refusalText(away.refusal));
    const result = movePiece(away.layout, uidOf(L, 'pouf'), 12, 8);
    expect(result).toEqual({ ok: false, refusal: { reason: 'blocks_path', cutOff: 'computer' } });
    if (!result.ok) expect(refusalText(result.refusal)).toBe('That would block the way to the computer desk.');
  });

  it('moves a use spot to another side when the front is taken', () => {
    const result = movePiece(L, uidOf(L, 'pouf'), 26, 15);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const room = resolveLayout(result.layout);
    const spot = spotFor('desk', room);
    expect(spot).toEqual({ x: 224, y: 84, facing: 'down' });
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

describe('turning pieces (the bed, 2026-12-08)', () => {
  const bed = furnitureDef('bed');

  it('turns use sides clockwise with the piece', () => {
    expect(TURNS.map((t) => turnSide('front', t))).toEqual(['front', 'left', 'back', 'right']);
    expect(TURNS.map((t) => turnSide('right', t))).toEqual(['right', 'front', 'left', 'back']);
    for (const t of TURNS) expect(turnSide(turnSide('left', t), 'down')).toBe(turnSide('left', t));
  });

  it('swaps the footprint for left and right, and only the bed can turn so far', () => {
    expect(footprintFor(bed, 'down')).toEqual({ w: 4, h: 6 });
    expect(footprintFor(bed, 'left')).toEqual({ w: 6, h: 4 });
    expect(footprintFor(bed, 'up')).toEqual({ w: 4, h: 6 });
    expect(turnsOf(bed)).toEqual(['down', 'left', 'up', 'right']);
    expect(nextTurn(bed, 'right')).toBe('down');
    for (const def of FURNITURE_DEFS.filter((d) => d.id !== 'bed')) expect(turnsOf(def), def.id).toEqual(['down']);
  });

  it('gives every turned sprite its footprint size or more, overhanging only upwards', () => {
    for (const def of FURNITURE_DEFS.filter((d) => d.kind !== 'onTop')) {
      for (const turn of turnsOf(def)) {
        const foot = footprintRect(def, 0, 0, turn);
        const sprite = spriteRect(def, 0, 0, turn);
        expect(foot.x - sprite.x, `${def.id} ${turn}`).toBeLessThanOrEqual(MAX_SPRITE_OVERHANG);
        expect(sprite.x + sprite.width - (foot.x + foot.width), `${def.id} ${turn}`).toBeLessThanOrEqual(MAX_SPRITE_OVERHANG);
        expect(sprite.y + sprite.height - (foot.y + foot.height), `${def.id} ${turn}`).toBeLessThanOrEqual(MAX_SPRITE_OVERHANG);
      }
    }
  });

  const turnedBed = (turn: 'left' | 'up' | 'right'): RoomLayout => {
    const uid = uidOf(DEFAULT_LAYOUT, 'bed');
    for (const cell of candidateCells({ ...bed, footprint: footprintFor(bed, turn) })) {
      const result = movePiece(DEFAULT_LAYOUT, uid, cell.x, cell.y, turn);
      if (result.ok) return result.layout;
    }
    throw new Error(`No room for the bed facing ${turn}`);
  };

  it('places a turned bed with its turned footprint and a use spot facing it', () => {
    for (const turn of ['left', 'up', 'right'] as const) {
      const layout = turnedBed(turn);
      expect(layout.placed.find((p) => p.def === 'bed')?.turn).toBe(turn);
      expect(layoutProblems(layout), turn).toEqual([]);
      const room = resolveLayout(layout);
      const piece = room.pieces.find((p) => p.id === 'bed');
      expect(piece?.turn).toBe(turn);
      expect(piece?.footprint.width).toBe(footprintFor(bed, turn).w * 8);
      expect(piece?.footprint.height).toBe(footprintFor(bed, turn).h * 8);
      const spot = piece?.use?.spot;
      expect(spot, turn).toBeDefined();
      if (spot !== undefined) expect(facingTarget(spot, spot.facing, room.pieces), turn).toBe('bed');
    }
  });

  it('keeps a turn when moved without one, drops "down", and refuses a turn a piece does not have', () => {
    const layout = turnedBed('left');
    const uid = uidOf(layout, 'bed');
    const piece = layout.placed.find((p) => p.uid === uid);
    if (piece === undefined) throw new Error('No bed');
    const again = movePiece(layout, uid, piece.x, piece.y);
    expect(again.ok && again.layout.placed.find((p) => p.uid === uid)?.turn).toBe('left');
    const back = movePiece(DEFAULT_LAYOUT, uid, 0, 4, 'down');
    expect(back.ok && 'turn' in (back.layout.placed.find((p) => p.uid === uid) ?? {})).toBe(false);
    const stool = DEFAULT_LAYOUT.placed.find((p) => p.def === 'stool');
    if (stool === undefined) throw new Error('No stool');
    const refused = movePiece(DEFAULT_LAYOUT, stool.uid, stool.x, stool.y, 'left');
    expect(refusalOf(refused)).toBe('cannot_turn');
    expect(refusalText({ reason: 'cannot_turn' })).toBe('That piece only faces one way.');
  });
});

describe('pieces on top of others (the lamp, 2026-12-08)', () => {
  const lampOf = (layout: RoomLayout) => resolveLayout(layout).pieces.find((p) => p.id === 'lamp');
  const lampUid = uidOf(DEFAULT_LAYOUT, 'lamp');
  const nightstandUid = uidOf(DEFAULT_LAYOUT, 'nightstand');
  const tableUid = uidOf(DEFAULT_LAYOUT, 'desk');

  it('stands the lamp on the nightstand, drawn in front of it, with no collision', () => {
    const lamp = lampOf(DEFAULT_LAYOUT);
    const nightstand = resolveLayout(DEFAULT_LAYOUT).pieces.find((p) => p.id === 'nightstand');
    expect(lamp?.on).toEqual({ uid: nightstandUid, slot: 0 });
    expect(lamp?.collision).toBeNull();
    expect(lamp?.floorLine).toBeGreaterThan(nightstand?.floorLine ?? Infinity);
    // Standing on the nightstand's top, its base on the slot.
    expect(lamp?.sprite).toEqual({ x: (nightstand?.sprite.x ?? 0) + 4, y: (nightstand?.sprite.y ?? 0) - 5, width: 8, height: 11 });
  });

  it('carries the lamp along when the nightstand moves', () => {
    const before = lampOf(DEFAULT_LAYOUT);
    const moved = movePiece(DEFAULT_LAYOUT, nightstandUid, 6, 16);
    if (!moved.ok) throw new Error(refusalText(moved.refusal));
    const after = lampOf(moved.layout);
    expect((after?.sprite.x ?? 0) - (before?.sprite.x ?? 0)).toBe(16);
    expect((after?.sprite.y ?? 0) - (before?.sprite.y ?? 0)).toBe(12 * 8);
  });

  it('moves the lamp to a free slot on another piece, and refuses a taken slot or a piece with no slots', () => {
    const onTable = putOnTop(DEFAULT_LAYOUT, lampUid, tableUid, 2);
    expect(onTable.ok && layoutProblems(onTable.layout)).toEqual([]);
    expect(onTable.ok && lampOf(onTable.layout)?.on).toEqual({ uid: tableUid, slot: 2 });
    expect(refusalOf(putOnTop(DEFAULT_LAYOUT, lampUid, uidOf(DEFAULT_LAYOUT, 'stool'), 0))).toBe('needs_surface');
    expect(refusalOf(putOnTop(DEFAULT_LAYOUT, lampUid, tableUid, 9))).toBe('needs_surface');
    expect(refusalOf(putOnTop(DEFAULT_LAYOUT, lampUid, lampUid, 0))).toBe('needs_surface');
    const stored = storePiece(DEFAULT_LAYOUT, lampUid);
    if (!stored.ok) throw new Error('not stored');
    const back = placeOnTopFromStorage(stored.layout, 'lamp', nightstandUid, 0);
    expect(back.ok && layoutProblems(back.layout)).toEqual([]);
    if (!back.ok) return;
    const another = { ...back.layout, stored: ['lamp' as const] };
    expect(refusalOf(placeOnTopFromStorage(another, 'lamp', nightstandUid, 0))).toBe('slot_taken');
  });

  it('keeps the lamp off the floor', () => {
    expect(refusalOf(placeFromStorage({ ...DEFAULT_LAYOUT, stored: ['lamp'] }, 'lamp', 10, 16))).toBe('needs_surface');
    expect(refusalOf(movePiece(DEFAULT_LAYOUT, lampUid, 10, 16))).toBe('off_grid');
  });

  it('puts what stands on a piece into storage with it', () => {
    const result = storePiece(DEFAULT_LAYOUT, nightstandUid);
    expect(result.ok && result.layout.stored).toEqual(['nightstand', 'lamp']);
    expect(result.ok && result.layout.placed.some((p) => p.def === 'lamp')).toBe(false);
  });

  it('gives no piece both turned views and slots (slots are on the down-facing picture)', () => {
    for (const def of FURNITURE_DEFS) expect(def.turned !== undefined && (def.slots?.length ?? 0) > 0, def.id).toBe(false);
  });
});

describe('furniture sized for the chibi player (2026-12-11)', () => {
  const withPositions = (at: Partial<Record<FurnitureId, [number, number]>>): RoomLayout => ({
    ...DEFAULT_LAYOUT,
    placed: DEFAULT_LAYOUT.placed.map((p) => {
      const cell = at[p.def];
      return cell === undefined ? p : { ...p, x: cell[0], y: cell[1] };
    }),
  });

  it('keeps every saved room valid: the default room laid out with older positions still passes every rule', () => {
    // Before the first resize, and between the first and second (each piece keeps its top-left cell and shrinks).
    expect(layoutProblems(withPositions({ nightstand: [5, 4], desk: [24, 10], stool: [22, 13], lowShelf: [1, 20] }))).toEqual([]);
    expect(layoutProblems(withPositions({ nightstand: [4, 4], desk: [25, 11], stool: [22, 14], lowShelf: [1, 21] }))).toEqual([]);
  });
});

describe('the desk chair (split from the computer desk, 2026-12-12)', () => {
  it('stands where the player uses the computer without blocking them, but not on other standing pieces', () => {
    const room = resolveLayout(DEFAULT_LAYOUT);
    const chair = room.pieces.find((p) => p.id === 'deskChair');
    const spot = spotFor('computer', room);
    expect(chair?.collision).toBeNull();
    expect(chair !== undefined && spot.x >= chair.footprint.x && spot.x <= chair.footprint.x + chair.footprint.width && spot.y >= chair.footprint.y).toBe(true);
    expect(facingTarget(spot, spot.facing, room.pieces)).toBe('computer');
    expect(refusalOf(movePiece(DEFAULT_LAYOUT, uidOf(DEFAULT_LAYOUT, 'deskChair'), 10, 5))).toBe('overlaps');
    expect(refusalOf(movePiece(DEFAULT_LAYOUT, uidOf(DEFAULT_LAYOUT, 'deskChair'), 12, 12))).toBe('accepted');
  });
});
