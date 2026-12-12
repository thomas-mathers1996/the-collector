import type { FurnitureId, Turn } from './furniture';

/**
 * Where each piece stands (docs/ROOM_PLACEMENT_PLAN.md §3.2): a layout is
 * plain JSON in placement cells, saved with the profile (`Profile.room`,
 * save version 4). `resolveLayout` in `src/world` turns it into room pixels,
 * collision and use spots; the placement rules there decide what may change.
 */
export interface PlacedPiece {
  /** Unique in the layout, so two copies of one piece can be told apart. */
  uid: number;
  def: FurnitureId;
  /** Cells from the room's left edge. */
  x: number;
  /** Cells from the room's top edge (wall pieces: 0; floor pieces: 4 and below). */
  y: number;
  /** Which way it faces; left out when it faces down (the way every piece is drawn first). */
  turn?: Turn;
  /** For an `onTop` piece: the piece it stands on and which of its `slots` (x and y are then 0 and unused). */
  on?: { uid: number; slot: number };
}

export interface RoomLayout {
  /** In placement order. */
  placed: readonly PlacedPiece[];
  /** Owned pieces that are not in the room. */
  stored: readonly FurnitureId[];
  nextUid: number;
}

const p = (uid: number, def: FurnitureId, x: number, y: number): PlacedPiece => ({ uid, def, x, y });

/** Today's room (the dark-plank target, docs/ROOM_ART_PLAN.md §9), and the layout every new player starts with. */
export const DEFAULT_LAYOUT: RoomLayout = {
  placed: [
    // Bed corner.
    p(1, 'bed', 0, 4),
    p(2, 'nightstand', 4, 4),
    // The computer desk, then the collection: binders on the left, card boxes and figurines on the right.
    p(3, 'computer', 9, 4),
    p(4, 'bookshelf', 18, 4),
    p(5, 'cabinet', 23, 4),
    p(6, 'tallPlant', 29, 5),
    // The middle of the room and the card table.
    p(7, 'rug', 9, 10),
    p(8, 'desk', 26, 11),
    p(9, 'stool', 23, 13),
    // Bottom left: a low shelf and a plant.
    p(10, 'lowShelf', 1, 21),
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
    // On the nightstand.
    { uid: 22, def: 'lamp', x: 0, y: 0, on: { uid: 2, slot: 0 } },
    // In front of the computer desk, where it used to be drawn as part of the desk.
    p(23, 'deskChair', 12, 7),
    // On the two back-wall shelves (part of their pictures until 2026-12-12).
    { uid: 24, def: 'shelfPlant', x: 0, y: 0, on: { uid: 4, slot: 0 } },
    { uid: 25, def: 'foxFigure', x: 0, y: 0, on: { uid: 4, slot: 1 } },
    { uid: 26, def: 'bearFigure', x: 0, y: 0, on: { uid: 5, slot: 0 } },
    { uid: 27, def: 'dogFigure', x: 0, y: 0, on: { uid: 5, slot: 1 } },
    // On the low shelf (part of its picture until 2026-12-12).
    { uid: 28, def: 'flowerPot', x: 0, y: 0, on: { uid: 10, slot: 0 } },
    { uid: 29, def: 'shelfLantern', x: 0, y: 0, on: { uid: 10, slot: 1 } },
  ],
  stored: [],
  nextUid: 30,
};


/**
 * Where a piece added after saves existed goes in an older save: next to its
 * partner, at this offset in cells from the partner's top-left. The desk chair
 * was part of the computer desk's picture until 2026-12-12; it goes in front
 * of the desk, inside the desk's old footprint in saves from before the
 * 2026-12-11 resize, or into storage if something stands there.
 */
export const NEW_PIECE_PARTNERS: Partial<Record<FurnitureId, { partner: FurnitureId; dx: number; dy: number }>> = {
  deskChair: { partner: 'computer', dx: 3, dy: 3 },
};
