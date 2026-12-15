import type Phaser from 'phaser';
import { CARD_BY_ID } from '../../content/cards';
import type { CardId } from '../../engine';
import { DISPLAY_SLOTS } from '../../meta';
import type { Furniture, Point, ResolvedRoom } from '../../world';
import { GROUP_COLORS } from '../layout';
import { TEXTURE_KEYS } from '../scenes/keys';
import { roomLightTexture } from './lighting';
import { ROOM_PALETTE } from './palette';
import { CABINET_CARDS } from './roomArt';

/** Depths below every standing piece (which sort by their floor line, 32 and up). */
export const ROOM_DEPTHS = { light: -2, wallPieces: -1.2, flatPieces: -1, playerShadow: -0.5 } as const;

/** Where a piece sorts: flat and wall pieces under everything, the rest (like the player, by their feet) by the line where they meet the floor. */
export function pieceDepth(piece: Furniture): number {
  if (piece.placement === 'wall') return ROOM_DEPTHS.wallPieces;
  if (piece.placement === 'flat') return ROOM_DEPTHS.flatPieces;
  return piece.floorLine;
}

/**
 * The room's furniture as it stands in one layout (docs/ROOM_PLACEMENT_PLAN.md
 * §9.1): the light and shade over the shell, every piece's sprite and the
 * favourite cards on the box shelf. Shared by the room, the decorate screen
 * and the title screen's miniature. `draw` replaces everything, so a new
 * layout is one call; the shell and frame are drawn by `drawRoomFrame`.
 */
export class RoomView {
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly images = new Map<number, Phaser.GameObjects.Image>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly origin: Point,
    private readonly scale: number,
  ) {}

  /** Draws `room`, leaving out the pieces `hidden` (the one being carried and what stands on it) and their light and shadow. */
  draw(room: ResolvedRoom, favorites: readonly CardId[], hidden: readonly number[] = []): void {
    this.clear();
    const lightKey = roomLightTexture(this.scene, room, hidden);
    this.objects.push(this.scene.add.image(this.origin.x, this.origin.y, lightKey).setOrigin(0, 0).setScale(this.scale).setDepth(ROOM_DEPTHS.light));
    for (const piece of room.pieces) {
      if (hidden.includes(piece.uid)) continue;
      const image = this.scene.add
        .image(this.origin.x + piece.sprite.x * this.scale, this.origin.y + piece.sprite.y * this.scale, TEXTURE_KEYS.furniture(piece.id, piece.turn))
        .setOrigin(0, 0)
        .setScale(this.scale)
        .setDepth(pieceDepth(piece));
      this.images.set(piece.uid, image);
      this.objects.push(image);
    }
    const cabinet = room.pieces.find((p) => p.id === 'cabinet');
    if (cabinet !== undefined && !hidden.includes(cabinet.uid)) this.drawFavorites(cabinet, favorites);
  }

  /** The sprite of a placed piece, if drawn. */
  image(uid: number): Phaser.GameObjects.Image | undefined {
    return this.images.get(uid);
  }

  clear(): void {
    for (const object of this.objects) object.destroy();
    this.objects.length = 0;
    this.images.clear();
  }

  /** The favourites (GDD §3) as tiny cards in their group colours on the box shelf, in the cabinet screen's order. */
  private drawFavorites(cabinet: Furniture, favorites: readonly CardId[]): void {
    const g = this.scene.add.graphics().setDepth(pieceDepth(cabinet) + 0.1);
    this.objects.push(g);
    const pixel = (x: number, y: number, width: number, height: number, color: number): void => {
      g.fillStyle(color);
      g.fillRect(this.origin.x + x * this.scale, this.origin.y + y * this.scale, width * this.scale, height * this.scale);
    };
    const mini = CABINET_CARDS;
    favorites.slice(0, DISPLAY_SLOTS).forEach((cardId, i) => {
      const card = CARD_BY_ID.get(cardId);
      if (card === undefined) return;
      const colors = GROUP_COLORS[card.group];
      const x = cabinet.sprite.x + mini.left + (i % mini.perShelf) * mini.step;
      const y = cabinet.sprite.y + mini.top + Math.floor(i / mini.perShelf) * mini.shelfStep;
      pixel(x, y, mini.width, mini.height, ROOM_PALETTE.ink);
      pixel(x + 1, y + 1, mini.width - 2, mini.height - 2, colors.face);
      pixel(x + 1, y + 2, mini.width - 2, 2, colors.art);
    });
  }
}
