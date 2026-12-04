import type Phaser from 'phaser';
import { FURNITURE, ROOM, type Facing, type FurnitureId } from '../../world';
import { TEXTURE_KEYS } from '../scenes/keys';

/**
 * Placeholder bedroom art, drawn at room-pixel size and shown at ×4 with
 * nearest-neighbour scaling (STYLE_GUIDE.md §4). Colours come from the style
 * guide's room palette (§3.2). Real sprites will replace these under the same
 * texture keys.
 */
export const ROOM_PALETTE = {
  wallCream: 0xfff8e6,
  wallShade: 0xe8dcc0,
  floor: 0xe4aa7b,
  floorShade: 0xc37743,
  wood: 0xa4661f,
  woodDark: 0x814328,
  ink: 0x412b1c,
  plant: 0x719744,
  plantDark: 0x2e5a2a,
  rug: 0x46866b,
  fabricBlue: 0x6990c3,
  fabricPink: 0xf0c9e8,
  highlight: 0xfffdf4,
  sky: 0xaedfe4,
  screen: 0x5a78d2,
  beige: 0xd5d1c8,
  coin: 0xe9b636,
  poison: 0x8acb9e,
  fortress: 0xf4df8e,
  spell: 0xaedfe4,
  skin: 0xf2c8a0,
  hair: 0x5a3a22,
  hoodie: 0x5a78d2,
  hoodieDark: 0x3f58a8,
  trousers: 0x302616,
} as const;

const P = ROOM_PALETTE;

/** Walk cycle frames: 0 standing, 1 and 2 stepping. */
export const PLAYER_FRAMES = [0, 1, 2] as const;
export const PLAYER_SIZE = { width: 16, height: 32 } as const;

/** A small down arrow: ink outline (o) around coin gold (f). */
export const ARROW_ROWS = ['ooooooo', 'offfffo', '.offfo.', '..ofo..', '...o...'] as const;

type Paint = (g: Phaser.GameObjects.Graphics) => void;

function draw(scene: Phaser.Scene, key: string, width: number, height: number, paint: Paint): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  paint(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

/** A filled box with a 1-pixel ink outline. */
function box(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fill: number, outline: number = P.ink): void {
  g.fillStyle(outline);
  g.fillRect(x, y, w, h);
  g.fillStyle(fill);
  g.fillRect(x + 1, y + 1, w - 2, h - 2);
}

export function makeRoomTextures(scene: Phaser.Scene): void {
  draw(scene, TEXTURE_KEYS.roomBase, ROOM.width, ROOM.height, paintRoom);
  for (const piece of FURNITURE) {
    draw(scene, TEXTURE_KEYS.furniture(piece.id), piece.sprite.width, piece.sprite.height, (g) => {
      paintFurniture(g, piece.id, piece.sprite.width, piece.sprite.height);
    });
  }
  for (const facing of ['down', 'up', 'left', 'right'] as const) {
    for (const frame of PLAYER_FRAMES) {
      draw(scene, TEXTURE_KEYS.player(facing, frame), PLAYER_SIZE.width, PLAYER_SIZE.height, (g) => {
        paintPlayer(g, facing, frame);
      });
    }
  }
  // The arrow that bobs over the piece the player faces.
  draw(scene, TEXTURE_KEYS.roomArrow, ARROW_ROWS[0].length, ARROW_ROWS.length, (g) => {
    ARROW_ROWS.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = row.charAt(x);
        if (c === '.') continue;
        g.fillStyle(c === 'o' ? P.ink : P.coin);
        g.fillRect(x, y, 1, 1);
      }
    });
  });
  draw(scene, TEXTURE_KEYS.shadow, 12, 4, (g) => {
    g.fillStyle(P.ink, 0.35);
    g.fillRect(1, 0, 10, 4);
    g.fillRect(0, 1, 12, 2);
  });
}

function paintRoom(g: Phaser.GameObjects.Graphics): void {
  const { width, height, floor } = ROOM;
  // Floor: wooden planks running left to right, with staggered seams.
  g.fillStyle(P.floor);
  g.fillRect(0, floor.y, width, height - floor.y);
  g.fillStyle(P.floorShade);
  for (let y = floor.y + 7; y < height; y += 8) g.fillRect(0, y, width, 1);
  for (let row = 0, y = floor.y; y < height; y += 8, row++) {
    for (let x = (row % 2) * 20 + 6; x < width; x += 40) g.fillRect(x, y, 1, 7);
  }
  // Back wall: cream with a shaded wainscot and a dark skirting board.
  g.fillStyle(P.wallCream);
  g.fillRect(0, 0, width, floor.y);
  g.fillStyle(P.wallShade);
  g.fillRect(0, floor.y - 10, width, 9);
  for (let x = 4; x < width; x += 8) g.fillRect(x, floor.y - 13, 1, 3);
  g.fillStyle(P.woodDark);
  g.fillRect(0, floor.y - 2, width, 2);
  // A window between the desk and the computer, and a poster above the bed area.
  box(g, 114, 4, 12, 16, P.sky, P.woodDark);
  g.fillStyle(P.woodDark);
  g.fillRect(119, 5, 1, 14);
  g.fillRect(115, 11, 10, 1);
  box(g, 52, 6, 9, 12, P.fabricPink);
  g.fillStyle(P.coin);
  g.fillRect(54, 9, 5, 6);
  // Side and front walls as thin dark strips, the room drawn as a cutaway.
  g.fillStyle(P.woodDark);
  g.fillRect(0, 0, floor.x, height);
  g.fillRect(floor.x + floor.width, 0, width - floor.x - floor.width, height);
  g.fillRect(0, floor.y + floor.height, width, height - floor.y - floor.height);
  g.fillStyle(P.wood);
  g.fillRect(floor.x - 2, floor.y, 1, floor.height);
  g.fillRect(floor.x + floor.width + 1, floor.y, 1, floor.height);
  g.fillRect(floor.x, floor.y + floor.height + 1, floor.width, 1);
}

function paintFurniture(g: Phaser.GameObjects.Graphics, id: FurnitureId, w: number, h: number): void {
  switch (id) {
    case 'bed':
      box(g, 0, 0, w, 12, P.wood);
      g.fillStyle(P.woodDark);
      g.fillRect(3, 3, w - 6, 2);
      box(g, 1, 10, w - 2, h - 10, P.highlight);
      box(g, 5, 12, w - 10, 7, P.wallCream);
      box(g, 1, 20, w - 2, h - 20, P.fabricBlue);
      g.fillStyle(P.fabricPink);
      for (let y = 24; y < h - 3; y += 6) g.fillRect(3, y, w - 6, 2);
      return;
    case 'desk':
      box(g, 0, 4, w, 12, P.wood);
      box(g, 0, 15, w, h - 15, P.woodDark);
      box(g, 4, 18, 14, 6, P.wood);
      box(g, 4, 24, 14, 6, P.wood);
      g.fillStyle(P.coin);
      g.fillRect(10, 20, 2, 1);
      g.fillRect(10, 26, 2, 1);
      // Boosters and a binder on the desk.
      box(g, 24, 0, 7, 10, P.fortress);
      box(g, 32, 1, 7, 9, P.poison);
      box(g, 6, 5, 12, 6, P.fabricPink);
      return;
    case 'computer':
      box(g, 0, 16, w, h - 16, P.woodDark);
      box(g, 2, 18, w - 4, 6, P.wood);
      box(g, 6, 0, 20, 17, P.beige);
      box(g, 8, 2, 16, 11, P.screen);
      g.fillStyle(P.highlight);
      g.fillRect(10, 4, 4, 1);
      g.fillRect(10, 6, 7, 1);
      box(g, 7, 19, 18, 4, P.beige);
      return;
    case 'bookshelf': {
      box(g, 0, 0, w, h, P.woodDark);
      const spines = [P.fabricBlue, P.fortress, P.poison, P.fabricPink, P.spell, P.coin];
      for (let shelf = 0; shelf < 3; shelf++) {
        const y = 3 + shelf * 14;
        g.fillStyle(P.wood);
        g.fillRect(2, y + 11, w - 4, 2);
        for (let x = 3, i = shelf; x < w - 4; x += 4, i++) {
          g.fillStyle(spines[i % spines.length] ?? P.fabricBlue);
          g.fillRect(x, y + 2 + (i % 3), 3, 9 - (i % 3));
        }
      }
      return;
    }
    case 'cabinet':
      box(g, 0, 0, w, h, P.woodDark);
      g.fillStyle(P.sky, 0.85);
      g.fillRect(2, 2, w - 4, h - 4);
      g.fillStyle(P.highlight, 0.7);
      g.fillRect(3, 3, 2, h - 6);
      g.fillStyle(P.wood);
      for (let y = 13; y < h - 2; y += 12) g.fillRect(2, y, w - 4, 2);
      return;
    case 'plant':
      g.fillStyle(P.plantDark);
      g.fillCircle(8, 9, 7);
      g.fillStyle(P.plant);
      g.fillCircle(6, 7, 4);
      g.fillCircle(11, 10, 4);
      g.fillCircle(8, 4, 3);
      box(g, 3, 16, 10, 11, P.floorShade);
      return;
    case 'rug':
      box(g, 0, 0, w, h, P.rug);
      g.fillStyle(P.wallShade);
      g.fillRect(3, 3, w - 6, 1);
      g.fillRect(3, h - 4, w - 6, 1);
      g.fillRect(3, 3, 1, h - 6);
      g.fillRect(w - 4, 3, 1, h - 6);
      g.fillStyle(P.fortress);
      for (let x = 8; x < w - 6; x += 8) g.fillRect(x, h / 2 - 1, 3, 3);
      return;
    default: {
      const unknown: never = id;
      throw new Error(`No art for ${String(unknown)}`);
    }
  }
}

/** A chibi collector in a blue hoodie (STYLE_GUIDE.md §5): big head, four facings, a two-step walk. */
function paintPlayer(g: Phaser.GameObjects.Graphics, facing: Facing, frame: number): void {
  const step = frame === 0 ? 0 : frame === 1 ? 1 : -1;
  // Legs and shoes, moving with the step.
  g.fillStyle(P.trousers);
  g.fillRect(5, 25 + Math.max(0, -step), 3, 5 - Math.max(0, -step));
  g.fillRect(9, 25 + Math.max(0, step), 3, 5 - Math.max(0, step));
  g.fillStyle(P.ink);
  g.fillRect(4, 30 - Math.max(0, -step), 4, 2);
  g.fillRect(9, 30 - Math.max(0, step), 4, 2);
  // Hoodie with a card pouch.
  g.fillStyle(P.ink);
  g.fillRect(3, 15, 11, 11);
  g.fillStyle(P.hoodie);
  g.fillRect(4, 16, 9, 9);
  g.fillStyle(P.hoodieDark);
  if (facing === 'down') g.fillRect(6, 20, 5, 3);
  if (facing === 'up') g.fillRect(5, 16, 7, 3);
  // Arms swing opposite to the legs.
  g.fillStyle(P.hoodie);
  if (facing === 'left' || facing === 'right') {
    g.fillRect(facing === 'left' ? 6 + step : 8 - step, 17, 3, 7);
  } else {
    g.fillRect(2, 17 + step, 2, 6);
    g.fillRect(13, 17 - step, 2, 6);
  }
  // Head: outline, skin, hair; eyes show the facing.
  g.fillStyle(P.ink);
  g.fillRect(2, 2, 13, 14);
  g.fillStyle(P.skin);
  g.fillRect(3, 3, 11, 12);
  g.fillStyle(P.hair);
  g.fillRect(3, 2, 11, 4);
  g.fillStyle(P.ink);
  switch (facing) {
    case 'down':
      g.fillStyle(P.hair);
      g.fillRect(3, 6, 2, 3);
      g.fillRect(12, 6, 2, 3);
      g.fillStyle(P.ink);
      g.fillRect(5, 9, 2, 3);
      g.fillRect(10, 9, 2, 3);
      return;
    case 'up':
      g.fillStyle(P.hair);
      g.fillRect(3, 3, 11, 11);
      return;
    case 'left':
      g.fillStyle(P.hair);
      g.fillRect(8, 3, 6, 10);
      g.fillStyle(P.ink);
      g.fillRect(4, 9, 2, 3);
      return;
    case 'right':
      g.fillStyle(P.hair);
      g.fillRect(3, 3, 6, 10);
      g.fillStyle(P.ink);
      g.fillRect(11, 9, 2, 3);
      return;
    default: {
      const unknown: never = facing;
      throw new Error(`Unknown facing ${String(unknown)}`);
    }
  }
}
