import type Phaser from 'phaser';
import { CELLS, DOOR_ZONE, GRID, ROOM, type FurnitureKind, type Point, type Rect, type ResolvedRoom } from '../../world';

/** Footprint colours by kind (docs/ROOM_PLACEMENT_PLAN.md §4). */
const KIND_COLORS: Record<FurnitureKind, number> = {
  free: 0x6fd36f,
  backWall: 0x5fb0ff,
  corner: 0xc07bff,
  flat: 0xf3d36b,
  wallHung: 0xff8a5c,
  onTop: 0xffffff,
};

/**
 * A development overlay for placing props (G in the room, dev builds only):
 * the 8-pixel placement grid, every footprint outlined in its kind's colour
 * with its sprite rectangle dashed in white, the door zone, and each usable
 * piece's use spot. It shows whether a new PixelLab sprite fits its cells.
 */
export function drawGridOverlay(scene: Phaser.Scene, origin: Point, scale: number, room: ResolvedRoom): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(950);
  const px = (x: number): number => origin.x + x * scale;
  const py = (y: number): number => origin.y + y * scale;
  const outline = (r: Rect, color: number, alpha: number, width = 2): void => {
    g.lineStyle(width, color, alpha).strokeRect(px(r.x) + 1, py(r.y) + 1, r.width * scale - 2, r.height * scale - 2);
  };

  g.lineStyle(1, 0xffffff, 0.12);
  for (let c = 0; c <= CELLS.columns; c++) g.lineBetween(px(c * GRID), py(0), px(c * GRID), py(ROOM.height));
  for (let r = 0; r <= CELLS.wallRows + CELLS.floorRows; r++) g.lineBetween(px(0), py(r * GRID), px(ROOM.width), py(r * GRID));
  // The wall line, where back-wall pieces stand.
  g.lineStyle(2, 0xffffff, 0.5).lineBetween(px(0), py(ROOM.floor.y), px(ROOM.width), py(ROOM.floor.y));

  g.fillStyle(0xff4040, 0.25).fillRect(px(DOOR_ZONE.x), py(DOOR_ZONE.y), DOOR_ZONE.width * scale, DOOR_ZONE.height * scale);

  for (const piece of room.pieces) {
    outline(piece.sprite, 0xffffff, 0.35, 1);
    const color = KIND_COLORS[piece.kind];
    g.fillStyle(color, 0.15).fillRect(px(piece.footprint.x), py(piece.footprint.y), piece.footprint.width * scale, piece.footprint.height * scale);
    outline(piece.footprint, color, 0.9);
    if (piece.use !== null) {
      const { x, y } = piece.use.spot;
      g.fillStyle(0xffffff, 0.9).fillRect(px(x) - 4, py(y) - 4, 8, 8);
    }
  }
  return g.setVisible(false);
}
