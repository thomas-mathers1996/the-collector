/**
 * The bedroom's rules (Phase 5): layout, collision and which furniture the
 * player can use. Pure TypeScript like `meta`; the Phaser room scene draws
 * it and feeds it input.
 */
export { contains, expand, overlaps } from './geometry';
export type { Point, Rect } from './geometry';
export { blockers, facingTarget, HITBOX, hitbox, isFree, move, REACH, reachPoint } from './movement';
export { FURNITURE, furniture, GRID, isInteractable, ROOM, spotFor, START_SPOT, TILE } from './room';
export type { DecorId, Facing, Furniture, FurnitureId, InteractableId, Placement, Spot } from './room';
