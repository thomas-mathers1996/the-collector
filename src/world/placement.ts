import { FURNITURE_DEFS, furnitureDef, slotsFor, turnsOf, type FurnitureDef, type FurnitureId, type InteractableId, type Turn } from '../content/furniture';
import { overlaps, type Rect } from './geometry';
import { DOOR_SPOT, DOOR_ZONE, footprintRect, resolveLayout, type PlacedPiece, type RoomLayout } from './layout';
import { isFree } from './movement';
import { CELLS, INTERACTABLE_IDS, placementOf, ROOM } from './room';

/**
 * The placement rules (docs/ROOM_PLACEMENT_PLAN.md §4–5), pure and tested:
 * what may stand where, and that the player can still walk from the door to
 * every piece with a job. The decorating screen will only apply a move these
 * accept; for now they check the default layout and guide new props.
 */
export type PlaceRefusal =
  | { reason: 'unknown_piece' }
  | { reason: 'fixed' }
  | { reason: 'not_storable' }
  | { reason: 'not_in_storage' }
  | { reason: 'off_grid' }
  | { reason: 'cannot_turn' }
  | { reason: 'off_floor' }
  | { reason: 'off_wall' }
  | { reason: 'needs_back_wall' }
  | { reason: 'needs_side_wall'; side: 'left' | 'right' }
  | { reason: 'needs_surface' }
  | { reason: 'slot_taken'; other: FurnitureId }
  | { reason: 'has_things_on_top' }
  | { reason: 'overlaps'; other: FurnitureId }
  | { reason: 'door' }
  | { reason: 'blocks_path'; cutOff: InteractableId | 'door' };

export type PlaceResult = { ok: true; layout: RoomLayout } | { ok: false; refusal: PlaceRefusal };

const NAMES: Partial<Record<FurnitureId, string>> = Object.fromEntries(FURNITURE_DEFS.map((d) => [d.id, d.name.toLowerCase()]));

/** What the player is told when a spot is refused. */
export function refusalText(refusal: PlaceRefusal): string {
  switch (refusal.reason) {
    case 'unknown_piece':
      return 'That piece is not in the room.';
    case 'fixed':
      return 'That piece stays where it is.';
    case 'not_storable':
      return 'That piece always stays in the room.';
    case 'not_in_storage':
      return 'That piece is not in storage.';
    case 'off_grid':
      return 'Pieces go on the grid.';
    case 'cannot_turn':
      return 'That piece only faces one way.';
    case 'off_floor':
      return 'It has to stand on the floor.';
    case 'off_wall':
      return 'It has to hang on the back wall.';
    case 'needs_back_wall':
      return 'It has to stand against the back wall.';
    case 'needs_side_wall':
      return `It has to stand in the back ${refusal.side} corner.`;
    case 'needs_surface':
      return 'It goes on top of a nightstand or table.';
    case 'slot_taken':
      return `The ${NAMES[refusal.other] ?? refusal.other} is already there.`;
    case 'has_things_on_top':
      return 'Take the things off it before turning it.';
    case 'overlaps':
      return `It overlaps the ${NAMES[refusal.other] ?? refusal.other}.`;
    case 'door':
      return 'Keep the doorway clear.';
    case 'blocks_path':
      return refusal.cutOff === 'door' ? 'That would block the doorway.' : `That would block the way to the ${NAMES[refusal.cutOff] ?? refusal.cutOff}.`;
    default: {
      const unknown: never = refusal;
      throw new Error(`Unknown refusal ${JSON.stringify(unknown)}`);
    }
  }
}

const inside = (r: Rect, area: Rect): boolean => r.x >= area.x && r.y >= area.y && r.x + r.width <= area.x + area.width && r.y + r.height <= area.y + area.height;
const WALL_STRIP: Rect = { x: 0, y: 0, width: ROOM.width, height: ROOM.floor.y };

/** The rules for one piece at its cell against the others (not reachability). */
export function pieceRefusal(piece: PlacedPiece, others: readonly PlacedPiece[]): PlaceRefusal | null {
  const def = furnitureDef(piece.def);
  if (def.kind === 'onTop' || piece.on !== undefined) return onTopRefusal(piece, def, others);
  if (!Number.isInteger(piece.x) || !Number.isInteger(piece.y)) return { reason: 'off_grid' };
  const turn = piece.turn ?? 'down';
  if (!turnsOf(def).includes(turn)) return { reason: 'cannot_turn' };
  if (others.some((o) => o.on?.uid === piece.uid && slotsFor(def, turn)[o.on.slot] === undefined)) return { reason: 'has_things_on_top' };
  const rect = footprintRect(def, piece.x, piece.y, turn);
  const placement = placementOf(def.kind);
  if (placement === 'wall') {
    if (piece.y !== 0 || !inside(rect, WALL_STRIP)) return { reason: 'off_wall' };
  } else {
    if (!inside(rect, ROOM.floor)) return { reason: 'off_floor' };
    if (placement === 'floor') {
      if ((def.kind === 'backWall' || def.kind === 'corner') && rect.y !== ROOM.floor.y) return { reason: 'needs_back_wall' };
      if (def.kind === 'corner') {
        const side = def.side ?? 'left';
        const touches = side === 'left' ? rect.x === ROOM.floor.x : rect.x + rect.width === ROOM.floor.x + ROOM.floor.width;
        if (!touches) return { reason: 'needs_side_wall', side };
      }
      if (overlaps(rect, DOOR_ZONE)) return { reason: 'door' };
    }
  }
  for (const other of others) {
    if (other.uid === piece.uid) continue;
    const otherDef = furnitureDef(other.def);
    if (placementOf(otherDef.kind) !== placement || other.on !== undefined) continue;
    if (overlaps(rect, footprintRect(otherDef, other.x, other.y, other.turn))) return { reason: 'overlaps', other: other.def };
  }
  return null;
}

/** A piece on top of another: only `onTop` pieces, in a slot that its host has, one piece per slot, facing down, at cell 0,0. */
function onTopRefusal(piece: PlacedPiece, def: FurnitureDef, others: readonly PlacedPiece[]): PlaceRefusal | null {
  const on = piece.on;
  if (def.kind !== 'onTop' || on === undefined) return def.kind === 'onTop' ? { reason: 'needs_surface' } : { reason: 'off_floor' };
  if (piece.x !== 0 || piece.y !== 0) return { reason: 'off_grid' };
  if ((piece.turn ?? 'down') !== 'down') return { reason: 'cannot_turn' };
  const host = others.find((o) => o.uid === on.uid);
  if (host === undefined || host.on !== undefined || !Number.isInteger(on.slot)) return { reason: 'needs_surface' };
  if (slotsFor(furnitureDef(host.def), host.turn ?? 'down')[on.slot] === undefined) return { reason: 'needs_surface' };
  const taken = others.find((o) => o.uid !== piece.uid && o.on?.uid === on.uid && o.on.slot === on.slot);
  return taken === undefined ? null : { reason: 'slot_taken', other: taken.def };
}

/** The door must stay free, and every piece with a job must have a side the player can reach from the door. */
export function pathRefusal(layout: RoomLayout): PlaceRefusal | null {
  const room = resolveLayout(layout);
  if (!isFree(DOOR_SPOT, room.solid)) return { reason: 'blocks_path', cutOff: 'door' };
  const cutOff = room.unreachable[0];
  return cutOff === undefined ? null : { reason: 'blocks_path', cutOff };
}

/** Everything wrong with a layout: each piece's own rules, the pieces with a job (each exactly once) and the paths. Empty when valid. */
export function layoutProblems(layout: RoomLayout): string[] {
  const problems: string[] = [];
  const uids = new Set<number>();
  for (const piece of layout.placed) {
    if (uids.has(piece.uid)) problems.push(`Two pieces share uid ${String(piece.uid)}.`);
    uids.add(piece.uid);
    if (piece.uid >= layout.nextUid) problems.push(`uid ${String(piece.uid)} is not below nextUid.`);
    const refusal = pieceRefusal(piece, layout.placed);
    if (refusal !== null) problems.push(`${piece.def} at ${String(piece.x)},${String(piece.y)}: ${refusalText(refusal)}`);
  }
  for (const id of INTERACTABLE_IDS) {
    const count = layout.placed.filter((p) => p.def === id).length;
    if (count !== 1) problems.push(`The ${id} is placed ${String(count)} times (it must be once).`);
    if (layout.stored.includes(id)) problems.push(`The ${id} is in storage.`);
  }
  const path = pathRefusal(layout);
  if (path !== null) problems.push(refusalText(path));
  return problems;
}

/** A placed piece facing `turn`; a piece facing down leaves `turn` out, so saves stay as they were. */
function withTurn(piece: PlacedPiece, turn: Turn): PlacedPiece {
  const { turn: _old, ...rest } = piece;
  return turn === 'down' ? rest : { ...rest, turn };
}

/** Moves a placed piece to cell (x, y), facing `turn` (by default the way it faces now), if every rule still holds afterwards. */
export function movePiece(layout: RoomLayout, uid: number, x: number, y: number, turn?: Turn): PlaceResult {
  const piece = layout.placed.find((p) => p.uid === uid);
  if (piece === undefined) return { ok: false, refusal: { reason: 'unknown_piece' } };
  if (furnitureDef(piece.def).fixed === true) return { ok: false, refusal: { reason: 'fixed' } };
  const moved = withTurn({ ...piece, x, y }, turn ?? piece.turn ?? 'down');
  return tryLayout({ ...layout, placed: layout.placed.map((p) => (p.uid === uid ? moved : p)) }, moved);
}

/** Puts a placed piece into storage (pieces with a job, the window and fixed pieces can't be stored). */
export function storePiece(layout: RoomLayout, uid: number): PlaceResult {
  const piece = layout.placed.find((p) => p.uid === uid);
  if (piece === undefined) return { ok: false, refusal: { reason: 'unknown_piece' } };
  const def = furnitureDef(piece.def);
  if (!def.storable || def.fixed === true) return { ok: false, refusal: { reason: 'not_storable' } };
  // What stands on it goes into storage with it.
  const leaving = layout.placed.filter((p) => p.uid === uid || p.on?.uid === uid);
  return { ok: true, layout: { ...layout, placed: layout.placed.filter((p) => !leaving.includes(p)), stored: [...layout.stored, ...leaving.map((p) => p.def)] } };
}

/** Moves an `onTop` piece (placed, by uid) to slot `slot` of the piece `hostUid`, if that slot is free. */
export function putOnTop(layout: RoomLayout, uid: number, hostUid: number, slot: number): PlaceResult {
  const piece = layout.placed.find((p) => p.uid === uid);
  if (piece === undefined) return { ok: false, refusal: { reason: 'unknown_piece' } };
  const moved: PlacedPiece = { uid, def: piece.def, x: 0, y: 0, on: { uid: hostUid, slot } };
  return tryLayout({ ...layout, placed: layout.placed.map((p) => (p.uid === uid ? moved : p)) }, moved);
}

/** Takes a stored `onTop` piece out and puts it in slot `slot` of the piece `hostUid`. */
export function placeOnTopFromStorage(layout: RoomLayout, id: FurnitureId, hostUid: number, slot: number): PlaceResult {
  const index = layout.stored.indexOf(id);
  if (index < 0) return { ok: false, refusal: { reason: 'not_in_storage' } };
  const piece: PlacedPiece = { uid: layout.nextUid, def: id, x: 0, y: 0, on: { uid: hostUid, slot } };
  return tryLayout({ placed: [...layout.placed, piece], stored: layout.stored.filter((_, i) => i !== index), nextUid: layout.nextUid + 1 }, piece);
}

/** Takes a stored piece out and places it at cell (x, y), facing `turn`, if every rule holds. */
export function placeFromStorage(layout: RoomLayout, id: FurnitureId, x: number, y: number, turn: Turn = 'down'): PlaceResult {
  const index = layout.stored.indexOf(id);
  if (index < 0) return { ok: false, refusal: { reason: 'not_in_storage' } };
  const piece = withTurn({ uid: layout.nextUid, def: id, x, y }, turn);
  const stored = layout.stored.filter((_, i) => i !== index);
  return tryLayout({ placed: [...layout.placed, piece], stored, nextUid: layout.nextUid + 1 }, piece);
}

function tryLayout(next: RoomLayout, piece: PlacedPiece): PlaceResult {
  const own = pieceRefusal(piece, next.placed);
  if (own !== null) return { ok: false, refusal: own };
  const path = pathRefusal(next);
  if (path !== null) return { ok: false, refusal: path };
  return { ok: true, layout: next };
}

/** The cells a piece of this kind could be tried at (for tests and, later, keyboard moves): wall pieces on row 0, floor pieces below the wall. */
export function candidateCells(def: FurnitureDef): { x: number; y: number }[] {
  const cells: { x: number; y: number }[] = [];
  const rows = placementOf(def.kind) === 'wall' ? [0] : Array.from({ length: CELLS.floorRows - def.footprint.h + 1 }, (_, i) => CELLS.wallRows + i);
  for (const y of rows) for (let x = 0; x + def.footprint.w <= CELLS.columns; x++) cells.push({ x, y });
  return cells;
}
