/**
 * The bedroom's rules (Phase 5, decorating plan in docs/ROOM_PLACEMENT_PLAN.md):
 * the grid, the layout, collision, placement and which furniture the player
 * can use. Pure TypeScript like `meta`; the Phaser room scene draws it and
 * feeds it input.
 */
export { contains, expand, overlaps } from './geometry';
export type { Point, Rect } from './geometry';
export { facingTarget, HITBOX, hitbox, isFree, move, REACH, reachPoint, roomWalls, solidsOf } from './movement';
export { CELLS, GRID, INTERACTABLE_IDS, isInteractableId as isInteractable, placementOf, ROOM, TILE } from './room';
export type { DecorId, Facing, Furniture, FurnitureId, FurnitureKind, InteractableId, Placement, Spot } from './room';
export {
  DEFAULT_LAYOUT,
  DEFAULT_ROOM,
  DOOR_SPOT,
  DOOR_ZONE,
  footprintRect,
  FURNITURE,
  furniture,
  isReachable,
  LATTICE,
  reachableFrom,
  resolveLayout,
  spotFor,
  spriteRect,
  START_SPOT,
  startSpot,
  useSpot,
} from './layout';
export type { PlacedPiece, ResolvedRoom, RoomLayout } from './layout';
export { candidateCells, layoutProblems, movePiece, pathRefusal, pieceRefusal, placeFromStorage, placeOnTopFromStorage, putOnTop, refusalText, storePiece } from './placement';
export type { PlaceRefusal, PlaceResult } from './placement';
