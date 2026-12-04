import type Phaser from 'phaser';
import { FURNITURE, ROOM, type Facing, type FurnitureId, type Point } from '../../world';
import { TEXTURE_KEYS } from '../scenes/keys';

/**
 * Placeholder bedroom art, drawn in code at room-pixel size and shown at ×4
 * with nearest-neighbour scaling (STYLE_GUIDE.md §4). The look follows the
 * bedroom references (§2, cosy and owned): green panelled wallpaper over a
 * cream wainscot, honey floorboards with grain, warm wood furniture with
 * brown outlines, plants, a lamp-lit corner and a thick orange frame.
 * Colours start from the style guide's room palette (§3.2); the extra tones
 * are its hue-shifted highlights and shadows. Real sprites can replace these
 * under the same texture keys.
 */
export const ROOM_PALETTE = {
  wallCream: 0xfff8e6,
  wallShade: 0xe8dcc0,
  wallGreen: 0x7f9f6a,
  wallGreenDark: 0x66855a,
  wallGreenLight: 0x98b87f,
  floor: 0xe4aa7b,
  floorLight: 0xedbb8e,
  floorMid: 0xd99d6c,
  floorShade: 0xc37743,
  wood: 0xa4661f,
  woodLight: 0xc98a3c,
  woodDark: 0x814328,
  ink: 0x412b1c,
  frame: 0xef8d32,
  frameLight: 0xf8b860,
  frameDark: 0xb5601f,
  plant: 0x719744,
  plantLight: 0x9cc25a,
  plantDark: 0x2e5a2a,
  pot: 0xc8643a,
  potLight: 0xe08a55,
  potDark: 0x8e3f22,
  rug: 0x46866b,
  rugLight: 0x6aa98a,
  rugDark: 0x2f6650,
  fabricBlue: 0x6990c3,
  fabricBlueLight: 0x8fb0dc,
  fabricBlueDark: 0x4a6ea6,
  fabricPink: 0xf0c9e8,
  fabricPinkDark: 0xd6a3cc,
  chair: 0xd9757a,
  chairLight: 0xeea0a0,
  chairDark: 0xa94f5a,
  lampShade: 0xfbe7a6,
  lampShadeDark: 0xe6c46e,
  glow: 0xfff1c4,
  highlight: 0xfffdf4,
  sky: 0xaedfe4,
  skyDeep: 0x8ccbd8,
  screen: 0x5a78d2,
  screenDark: 0x3f58a8,
  beige: 0xd5d1c8,
  beigeDark: 0xaaa497,
  red: 0xd9534f,
  purple: 0xc79cff,
  coin: 0xe9b636,
  poison: 0x8acb9e,
  poisonDark: 0x5f9e74,
  fortress: 0xf4df8e,
  spell: 0xaedfe4,
  skin: 0xf2c8a0,
  hair: 0x5a3a22,
  hairLight: 0x7a5232,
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

/** Room pixels: the window over the desk, where dust drifts in the light (roomTouches). */
export const ROOM_WINDOW = { x: 76, y: 4, width: 24, height: 11 } as const;

/** How far the orange frame reaches outside the room texture, in room pixels. */
export const FRAME_BAND = 4;

type Graphics = Phaser.GameObjects.Graphics;
type Paint = (g: Graphics) => void;

function draw(scene: Phaser.Scene, key: string, width: number, height: number, paint: Paint): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  paint(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

function rect(g: Graphics, x: number, y: number, w: number, h: number, color: number, alpha = 1): void {
  g.fillStyle(color, alpha);
  g.fillRect(x, y, w, h);
}

/** A filled box with a 1-pixel outline (ink unless given). */
function box(g: Graphics, x: number, y: number, w: number, h: number, fill: number, outline: number = P.ink): void {
  rect(g, x, y, w, h, outline);
  rect(g, x + 1, y + 1, w - 2, h - 2, fill);
}

/** Pixel rows: each character is a colour from `colors`; anything else is left empty. */
function rows(g: Graphics, x: number, y: number, art: readonly string[], colors: Readonly<Record<string, number>>): void {
  art.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const color = colors[row.charAt(dx)];
      if (color !== undefined) rect(g, x + dx, y + dy, 1, 1, color);
    }
  });
}

/** A repeatable 0–1 value for a grid position, so the floor's grain is the same every time. */
function noise(x: number, y: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function pick<T>(list: readonly T[], index: number, fallback: T): T {
  return list[((index % list.length) + list.length) % list.length] ?? fallback;
}

/**
 * Leaves for the plants: each is an outlined ellipse laid onto a small pixel
 * grid, so later (front) leaves overlap earlier ones with a clean edge.
 */
class LeafCanvas {
  private readonly cells: (number | null)[];

  constructor(
    private readonly width: number,
    private readonly height: number,
  ) {
    this.cells = new Array<number | null>(width * height).fill(null);
  }

  /** A leaf growing from (x, y) at `angle` degrees (0 is right, -90 is up). */
  leaf(x: number, y: number, angle: number, length: number, breadth: number): void {
    const a = (angle * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const cx = x + cos * length * 0.9;
    const cy = y + sin * length * 0.9;
    const local = (px: number, py: number): { u: number; v: number } => {
      const dx = px + 0.5 - cx;
      const dy = py + 0.5 - cy;
      return { u: dx * cos + dy * sin, v: -dx * sin + dy * cos };
    };
    const inside = (px: number, py: number): boolean => {
      const { u, v } = local(px, py);
      return (u * u) / (length * length) + (v * v) / (breadth * breadth) <= 1;
    };
    const reach = Math.ceil(Math.max(length, breadth)) + 1;
    for (let py = Math.floor(cy - reach); py <= Math.ceil(cy + reach); py++) {
      for (let px = Math.floor(cx - reach); px <= Math.ceil(cx + reach); px++) {
        if (!inside(px, py)) continue;
        const edge = !inside(px - 1, py) || !inside(px + 1, py) || !inside(px, py - 1) || !inside(px, py + 1);
        const { u, v } = local(px, py);
        let color: number = P.plant;
        if (edge) color = P.plantDark;
        else if (breadth >= 2.5 && Math.abs(v) < 0.5 && u > -length * 0.7) color = P.plantDark;
        else if (v < -breadth * 0.15) color = P.plantLight;
        this.set(px, py, color);
      }
    }
  }

  stem(x: number, top: number, bottom: number): void {
    for (let y = top; y <= bottom; y++) this.set(x, y, P.woodDark);
  }

  paint(g: Graphics): void {
    this.cells.forEach((color, i) => {
      if (color !== null) rect(g, i % this.width, Math.floor(i / this.width), 1, 1, color);
    });
  }

  private set(x: number, y: number, color: number): void {
    if (x >= 0 && y >= 0 && x < this.width && y < this.height) this.cells[y * this.width + x] = color;
  }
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
    rows(g, 0, 0, ARROW_ROWS, { o: P.ink, f: P.coin });
  });
  draw(scene, TEXTURE_KEYS.shadow, 12, 4, (g) => {
    rect(g, 1, 0, 10, 4, P.ink, 0.35);
    rect(g, 0, 1, 1, 2, P.ink, 0.35);
    rect(g, 11, 1, 1, 2, P.ink, 0.35);
  });
}

/**
 * The thick orange frame around the cutaway room (STYLE_GUIDE.md §4), in
 * screen space around a room drawn at `origin` and `scale`: a soft drop
 * shadow, an ink outline and a bevelled band that joins the side and front
 * walls painted into the room texture.
 */
export function drawRoomFrame(scene: Phaser.Scene, origin: Point, scale: number, depth: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(depth);
  const s = scale;
  const band = FRAME_BAND * s;
  const x = origin.x - band;
  const y = origin.y - band;
  const width = ROOM.width * s + band * 2;
  const height = ROOM.height * s + band * 2;
  rect(g, x + s, y + 3 * s, width, height, 0x000000, 0.3);
  rect(g, x - s, y - s, width + 2 * s, height + 2 * s, P.ink);
  rect(g, x, y, width, height, P.frameDark);
  rect(g, x, y, width - s, height - s, P.frame);
  rect(g, x, y, width - s, s, P.frameLight);
  rect(g, x, y, s, height - s, P.frameLight);
  // Seams between the frame's boards, matching the ones painted on the front wall.
  for (const seam of FRAME_SEAMS) {
    rect(g, origin.x + seam * s, y + s, s, band - 2 * s, P.frameDark);
    rect(g, origin.x + seam * s, origin.y + ROOM.height * s, s, band - s, P.frameDark);
  }
  // The lip where the back wall meets the frame.
  rect(g, origin.x - s, origin.y - s, ROOM.width * s + 2 * s, s, P.frameDark);
  return g;
}

/** Room x positions of the seams on the frame's top and front boards. */
const FRAME_SEAMS = [56, 112, 168] as const;

function paintRoom(g: Graphics): void {
  paintFloor(g);
  paintWall(g);
  paintWallDecor(g);
  paintLight(g);
  paintFloorShadows(g);
  paintRoomEdges(g);
}

/** Honey floorboards of mixed lengths, each with its own tone, a lit edge and a little grain. */
function paintFloor(g: Graphics): void {
  const { width, height, floor } = ROOM;
  rect(g, 0, floor.y, width, height - floor.y, P.floor);
  const lengths = [30, 22, 38, 26, 34, 18, 42, 28] as const;
  const tones = [P.floor, P.floorLight, P.floorMid, P.floor, P.floorLight] as const;
  for (let row = 0, y = floor.y; y < floor.y + floor.height; y += 8, row++) {
    let x = floor.x - ((row * 13) % 26);
    for (let i = row * 3; x < floor.x + floor.width; i++) {
      const length = pick(lengths, i, 30);
      const tone = pick(tones, Math.floor(noise(row, i) * tones.length), P.floor);
      rect(g, x, y, length, 7, tone);
      rect(g, x, y, length, 1, tone === P.floorLight ? P.wallCream : P.floorLight, 0.7);
      const knots = Math.floor(length / 12);
      for (let k = 0; k < knots; k++) {
        const gx = x + 3 + Math.floor(noise(i, k + 7) * (length - 9));
        const gy = y + 2 + Math.floor(noise(k + 3, i) * 4);
        rect(g, gx, gy, 2 + Math.floor(noise(gx, gy) * 3), 1, P.floorShade, 0.45);
      }
      rect(g, x + length - 1, y, 1, 7, P.floorShade);
      x += length;
    }
    rect(g, 0, y + 7, width, 1, P.floorShade);
  }
  // Shade where the floor meets the back and side walls.
  rect(g, 0, floor.y, width, 2, P.ink, 0.2);
  rect(g, 0, floor.y + 2, width, 1, P.ink, 0.08);
  rect(g, floor.x, floor.y, 2, floor.height, P.ink, 0.12);
}

/** Green panelled wallpaper with a small diamond motif, a wooden rail, a cream wainscot and a skirting board. */
function paintWall(g: Graphics): void {
  const { width, floor } = ROOM;
  const railY = 18;
  rect(g, 0, 0, width, railY, P.wallGreen);
  for (let x = 0; x < width; x += 8) {
    rect(g, x, 0, 1, railY, P.wallGreenDark);
    rect(g, x + 1, 0, 1, railY, P.wallGreenLight, 0.6);
  }
  for (let x = 4, col = 0; x < width; x += 8, col++) {
    for (let y = 3 + (col % 2) * 6; y < railY - 3; y += 12) {
      rect(g, x, y, 1, 1, P.wallGreenLight);
      rect(g, x - 1, y + 1, 3, 1, P.wallGreenLight);
      rect(g, x, y + 2, 1, 1, P.wallGreenLight);
    }
  }
  rect(g, 0, 0, width, 1, P.wallGreenDark);
  rect(g, 0, 1, width, 1, P.wallGreenDark, 0.4);
  // Rail.
  rect(g, 0, railY, width, 1, P.woodLight);
  rect(g, 0, railY + 1, width, 1, P.wood);
  rect(g, 0, railY + 2, width, 1, P.woodDark);
  // Wainscot boards.
  const skirting = floor.y - 3;
  rect(g, 0, railY + 3, width, skirting - railY - 3, P.wallCream);
  for (let x = 2; x < width; x += 4) rect(g, x, railY + 3, 1, skirting - railY - 3, P.wallShade);
  rect(g, 0, railY + 3, width, 1, P.wallShade);
  // Skirting board.
  rect(g, 0, skirting, width, 1, P.woodLight);
  rect(g, 0, skirting + 1, width, 1, P.wood);
  rect(g, 0, skirting + 2, width, 1, P.woodDark);
}

/** Things on the back wall, placed in the gaps the furniture leaves. */
function paintWallDecor(g: Graphics): void {
  // A landscape over the bed.
  rect(g, 31, 0, 2, 1, P.ink);
  rect(g, 28, 1, 1, 1, P.ink);
  rect(g, 35, 1, 1, 1, P.ink);
  box(g, 22, 2, 20, 12, P.wood);
  rect(g, 23, 3, 18, 1, P.woodLight);
  rect(g, 24, 4, 16, 8, P.sky);
  rect(g, 24, 4, 16, 2, P.skyDeep);
  rect(g, 36, 5, 2, 2, P.coin);
  rect(g, 26, 6, 4, 1, P.highlight);
  rect(g, 27, 5, 2, 1, P.highlight);
  rect(g, 24, 9, 9, 3, P.plant);
  rect(g, 26, 8, 5, 1, P.plant);
  rect(g, 31, 10, 9, 2, P.plantLight);
  rect(g, 34, 9, 4, 1, P.plantLight);
  rect(g, 24, 11, 16, 1, P.plantDark);

  // A calendar above the nightstand: the day counter's home (GDD §3).
  rect(g, 55, 2, 2, 1, P.ink);
  box(g, 50, 3, 12, 13, P.highlight);
  rect(g, 51, 4, 10, 3, P.red);
  rect(g, 52, 5, 8, 1, P.highlight, 0.5);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) rect(g, 52 + c * 2, 8 + r * 2, 1, 1, P.beigeDark);
  }
  box(g, 53, 9, 3, 3, P.highlight, P.red);

  // The window over the desk, with a rod and curtains.
  box(g, 72, 2, 32, 15, P.woodLight);
  rect(g, 74, 4, 28, 11, P.sky);
  rect(g, 74, 4, 28, 3, P.skyDeep);
  rect(g, 77, 7, 5, 1, P.highlight);
  rect(g, 78, 6, 3, 1, P.highlight);
  rect(g, 92, 9, 6, 1, P.highlight);
  rect(g, 93, 8, 3, 1, P.highlight);
  rect(g, 74, 12, 7, 3, P.plant);
  rect(g, 75, 11, 4, 1, P.plant);
  rect(g, 97, 12, 5, 3, P.plant);
  rect(g, 98, 11, 3, 1, P.plantLight);
  rect(g, 74, 14, 28, 1, P.plantDark);
  rect(g, 87, 4, 2, 11, P.woodLight);
  rect(g, 74, 9, 28, 1, P.woodLight);
  for (let i = 0; i < 3; i++) rect(g, 84 - i, 5 + i, 1, 1, P.highlight, 0.8);
  for (let i = 0; i < 3; i++) rect(g, 100 - i, 10 + i, 1, 1, P.highlight, 0.8);
  rect(g, 70, 16, 36, 2, P.woodLight);
  rect(g, 70, 18, 36, 1, P.woodDark);
  for (const left of [68, 100]) {
    rect(g, left, 2, 8, 17, P.ink);
    rect(g, left + 1, 2, 6, 16, P.fabricPink);
    rect(g, left + 3, 2, 1, 15, P.fabricPinkDark);
    rect(g, left + 5, 3, 1, 15, P.fabricPinkDark);
    rect(g, left + 1, 12, 6, 1, P.fabricPinkDark);
  }
  rect(g, 66, 1, 44, 1, P.woodDark);
  rect(g, 65, 0, 2, 3, P.ink);
  rect(g, 109, 0, 2, 3, P.ink);

  // A wall clock between the desk and the computer.
  rows(g, 114, 4, [
    '...ooooo...',
    '..onnnnno..',
    '.onwwwwwno.',
    'onwwwkwwwno',
    'onwwwkwwwno',
    'onwwwkkkwno',
    'onwwwwwwwno',
    'onwwwwwwwno',
    '.onwwwwwno.',
    '..onnnnno..',
    '...ooooo...',
  ], { o: P.ink, n: P.wood, w: P.wallCream, k: P.ink });

  // A card poster beside the bookshelf, taped at the corners.
  box(g, 162, 3, 12, 16, P.fabricBlue);
  box(g, 164, 5, 8, 7, P.wallCream);
  rows(g, 165, 6, ['..y..', '.yyy.', 'yyyyy', '.yyy.', '.y.y.'], { y: P.coin });
  rect(g, 164, 13, 8, 1, P.wallCream);
  rect(g, 164, 15, 6, 1, P.wallCream);
  rect(g, 161, 2, 3, 2, P.highlight, 0.85);
  rect(g, 172, 2, 3, 2, P.highlight, 0.85);
}

/** Warm light from the two lamps: a glow on the wall by the bed and a pool on the floor in the reading corner. */
function paintLight(g: Graphics): void {
  for (const [rx, ry, a] of [[12, 9, 0.1], [8, 6, 0.12]] as const) ellipse(g, 56, 21, rx, ry, P.glow, a);
  for (const [rx, ry, a] of [[20, 7, 0.1], [14, 5, 0.1], [8, 3, 0.12]] as const) ellipse(g, 58, 120, rx, ry, P.glow, a);
}

/** A filled ellipse made of whole-pixel rows. */
function ellipse(g: Graphics, cx: number, cy: number, rx: number, ry: number, color: number, alpha: number): void {
  for (let y = -ry; y < ry; y++) {
    const t = (y + 0.5) / ry;
    const half = Math.round(rx * Math.sqrt(1 - t * t));
    if (half > 0) rect(g, cx - half, cy + y, half * 2, 1, color, alpha);
  }
}

/** A soft shadow along the front and right of everything standing on the floor. */
function paintFloorShadows(g: Graphics): void {
  const { floor } = ROOM;
  for (const piece of FURNITURE) {
    const c = piece.collision;
    if (c === null) continue;
    const bottom = c.y + c.height;
    const right = c.x + c.width;
    if (bottom < floor.y + floor.height) rect(g, c.x + 1, bottom, c.width, 2, P.ink, 0.16);
    if (right < floor.x + floor.width) rect(g, right, c.y + 2, 1, c.height, P.ink, 0.12);
  }
}

/** The side and front walls, cut away and capped in the frame's orange. */
function paintRoomEdges(g: Graphics): void {
  const { width, height, floor } = ROOM;
  const right = floor.x + floor.width;
  const front = floor.y + floor.height;
  rect(g, 0, 0, floor.x, height, P.frame);
  rect(g, right, 0, width - right, height, P.frame);
  rect(g, 0, front, width, height - front, P.frame);
  // The lip along the room's edge, as on the top of the frame.
  rect(g, floor.x - 1, 0, 1, front + 1, P.frameDark);
  rect(g, right, 0, 1, front + 1, P.frameDark);
  rect(g, floor.x - 1, front, floor.width + 2, 1, P.frameDark);
  for (const seam of FRAME_SEAMS) rect(g, seam, front + 1, 1, height - front - 2, P.frameDark);
}

function paintFurniture(g: Graphics, id: FurnitureId, w: number, h: number): void {
  switch (id) {
    case 'bed':
      paintBed(g, w);
      return;
    case 'nightstand':
      paintNightstand(g);
      return;
    case 'desk':
      paintDesk(g);
      return;
    case 'computer':
      paintComputer(g);
      return;
    case 'bookshelf':
      paintBookshelf(g, w, h);
      return;
    case 'cabinet':
      paintCabinet(g, w, h);
      return;
    case 'armchair':
      paintArmchair(g);
      return;
    case 'lamp':
      paintFloorLamp(g);
      return;
    case 'plant':
      paintSmallPlant(g, w, h);
      return;
    case 'tallPlant':
      paintTallPlant(g, w, h);
      return;
    case 'rug':
      paintRug(g, w, h);
      return;
    default: {
      const unknown: never = id;
      throw new Error(`No art for ${String(unknown)}`);
    }
  }
}

/** A wooden bed: carved headboard, pillow, a patchwork quilt and a footboard (32×48). */
function paintBed(g: Graphics, w: number): void {
  // Sheet and pillow.
  box(g, 2, 11, w - 4, 30, P.highlight);
  box(g, 5, 12, w - 10, 8, P.wallCream);
  rect(g, 6, 13, w - 12, 1, P.highlight);
  rect(g, 6, 18, w - 12, 1, P.wallShade);
  rect(g, 15, 14, 1, 3, P.wallShade);
  // Quilt, folded back at the top, in blue patches.
  box(g, 1, 20, w - 2, 23, P.fabricBlue);
  rect(g, 2, 21, w - 4, 2, P.highlight);
  rect(g, 2, 23, w - 4, 1, P.fabricBlueDark);
  for (let row = 0, y = 24; y < 41; y += 6, row++) {
    for (let col = 0, x = 2; x < w - 2; x += 7, col++) {
      const light = (row + col) % 2 === 0;
      rect(g, x, y, Math.min(7, w - 2 - x), Math.min(6, 41 - y), light ? P.fabricBlueLight : P.fabricBlue);
      if ((row + col) % 4 === 1) rect(g, x + 3, y + 2, 1, 2, P.fabricPink);
    }
  }
  rect(g, 2, 24, 1, 17, P.fabricBlueDark);
  rect(g, w - 3, 24, 1, 17, P.fabricBlueDark);
  // Headboard: posts and a panel with a raised arch.
  box(g, 11, 0, 10, 4, P.wood);
  box(g, 3, 2, w - 6, 11, P.wood);
  rect(g, 12, 1, 8, 2, P.wood);
  rect(g, 12, 1, 8, 1, P.woodLight);
  rect(g, 4, 3, w - 8, 1, P.woodLight);
  rect(g, 6, 5, w - 12, 5, P.woodDark);
  rect(g, 7, 6, w - 14, 3, P.wood);
  rect(g, 15, 6, 2, 2, P.woodLight);
  for (const x of [0, w - 4]) {
    box(g, x, 1, 4, 14, P.wood);
    rect(g, x + 1, 2, 2, 1, P.woodLight);
    rect(g, x + 1, 0, 2, 1, P.ink);
  }
  // Footboard.
  box(g, 3, 40, w - 6, 8, P.wood);
  rect(g, 4, 41, w - 8, 1, P.woodLight);
  rect(g, 6, 43, w - 12, 3, P.woodDark);
  rect(g, 7, 44, w - 14, 1, P.wood);
  for (const x of [0, w - 4]) {
    box(g, x, 37, 4, 11, P.wood);
    rect(g, x + 1, 38, 2, 1, P.woodLight);
  }
}

/** A bedside table with two drawers and a little lamp (16×30). */
function paintNightstand(g: Graphics): void {
  rows(g, 3, 0, [
    '..oooooo..',
    '.okkkkkko.',
    '.okkkkkko.',
    'okkkkkkkko',
    'oKKKKKKKKo',
    'oooooooooo',
    '....nn....',
    '....nn....',
    '...onno...',
    '..onnnno..',
  ], { o: P.ink, k: P.lampShade, K: P.lampShadeDark, n: P.woodDark });
  box(g, 0, 10, 16, 5, P.woodLight);
  rect(g, 1, 11, 14, 1, P.lampShade, 0.5);
  box(g, 0, 14, 16, 16, P.wood);
  for (const y of [16, 22]) {
    box(g, 2, y, 12, 6, P.wood);
    rect(g, 3, y + 1, 10, 1, P.woodLight);
    rect(g, 7, y + 3, 2, 1, P.coin);
  }
}

/** The desk: binders, two boosters waiting, a mug of pens, a pushed-in chair and drawers (48×32). */
function paintDesk(g: Graphics): void {
  // Top.
  box(g, 0, 8, 48, 6, P.wood);
  rect(g, 1, 9, 46, 2, P.woodLight);
  rect(g, 1, 12, 46, 1, P.woodDark);
  // Left pedestal with two drawers.
  box(g, 0, 13, 18, 19, P.wood);
  for (const y of [15, 22]) {
    box(g, 2, y, 14, 7, P.wood);
    rect(g, 3, y + 1, 12, 1, P.woodLight);
    rect(g, 8, y + 3, 2, 1, P.coin);
  }
  // Knee space with the chair pushed in.
  rect(g, 18, 13, 13, 19, P.ink);
  rect(g, 18, 13, 13, 18, P.woodDark);
  rect(g, 18, 13, 13, 2, P.ink, 0.5);
  rect(g, 21, 24, 1, 7, P.ink);
  rect(g, 27, 24, 1, 7, P.ink);
  box(g, 19, 10, 11, 9, P.chair);
  rect(g, 20, 11, 9, 1, P.chairLight);
  rect(g, 20, 17, 9, 1, P.chairDark);
  box(g, 18, 18, 13, 6, P.chairDark);
  rect(g, 19, 19, 11, 1, P.chair);
  // Right pedestal: a drawer over a cupboard door.
  box(g, 31, 13, 17, 19, P.wood);
  box(g, 33, 15, 13, 5, P.wood);
  rect(g, 34, 16, 11, 1, P.woodLight);
  rect(g, 38, 17, 3, 1, P.coin);
  box(g, 33, 20, 13, 10, P.wood);
  rect(g, 35, 22, 9, 6, P.woodDark);
  rect(g, 36, 23, 7, 4, P.wood);
  rect(g, 34, 24, 1, 2, P.coin);
  // Binders standing on the desk.
  const binders = [[3, 1, P.fabricBlue], [6, 2, P.red], [9, 1, P.poison], [12, 3, P.purple]] as const;
  for (const [x, y, color] of binders) {
    box(g, x, y, 4, 11 - y, color);
    rect(g, x + 1, y + 3, 2, 2, P.highlight);
  }
  // A note beside them.
  box(g, 16, 8, 7, 4, P.highlight);
  rect(g, 17, 9, 4, 1, P.wallShade);
  // Two boosters (roomTouches twinkles over this spot while boosters wait).
  const pack = ['ooooooo', 'oaAaAao', 'oaaaaao', 'oaawaao', 'oawwwao', 'oaawaao', 'oaaaaao', 'oAAAAAo', 'oaAaAao', 'ooooooo'];
  rows(g, 24, 1, pack, { o: P.ink, a: P.fortress, A: P.coin, w: P.highlight });
  rows(g, 32, 0, pack, { o: P.ink, a: P.poison, A: P.poisonDark, w: P.highlight });
  // A mug of pens.
  rect(g, 43, 2, 1, 4, P.red);
  rect(g, 45, 1, 1, 5, P.fabricBlue);
  box(g, 41, 4, 6, 7, P.wallCream);
  rect(g, 42, 5, 4, 1, P.highlight);
  rect(g, 42, 7, 4, 1, P.fabricPink);
  rect(g, 47, 6, 1, 3, P.ink);
}

/** A chunky beige CRT, keyboard and mouse on a wooden table with the tower underneath (32×40). */
function paintComputer(g: Graphics): void {
  // Table.
  box(g, 0, 21, 32, 6, P.wood);
  rect(g, 1, 22, 30, 2, P.woodLight);
  rect(g, 1, 25, 30, 1, P.woodDark);
  box(g, 0, 26, 32, 14, P.wood);
  box(g, 3, 28, 13, 5, P.wood);
  rect(g, 4, 29, 11, 1, P.woodLight);
  rect(g, 8, 30, 3, 1, P.coin);
  rect(g, 3, 33, 13, 6, P.woodDark);
  rect(g, 2, 33, 1, 6, P.ink);
  // Tower under the table.
  box(g, 18, 28, 11, 12, P.beige);
  rect(g, 19, 29, 9, 1, P.highlight);
  rect(g, 20, 31, 7, 1, P.ink);
  rect(g, 20, 33, 7, 1, P.beigeDark);
  rect(g, 20, 36, 1, 1, P.poison);
  rect(g, 25, 36, 2, 2, P.beigeDark);
  // Keyboard and mouse.
  box(g, 6, 22, 17, 4, P.beige);
  for (let x = 7; x < 22; x += 2) {
    rect(g, x, 23, 1, 1, P.beigeDark);
    rect(g, x + 1, 24, 1, 1, P.beigeDark);
  }
  box(g, 25, 22, 3, 4, P.beige);
  rect(g, 26, 22, 1, 1, P.ink);
  // Monitor stand and the CRT.
  box(g, 11, 17, 10, 5, P.beigeDark);
  box(g, 5, 0, 22, 19, P.beige);
  rect(g, 6, 1, 20, 1, P.highlight);
  rect(g, 25, 2, 1, 16, P.beigeDark);
  rect(g, 6, 17, 19, 1, P.beigeDark);
  box(g, 7, 2, 18, 13, P.screen, P.beigeDark);
  rect(g, 8, 3, 16, 1, P.screenDark);
  // The desktop: two lines of text, an app icon and a glint (the cursor blinks at 10,8).
  rect(g, 10, 4, 4, 1, P.highlight);
  rect(g, 10, 6, 7, 1, P.highlight);
  box(g, 18, 8, 4, 5, P.fortress);
  rect(g, 19, 9, 2, 1, P.red);
  rect(g, 22, 4, 1, 2, P.highlight, 0.7);
  rect(g, 21, 4, 1, 1, P.highlight, 0.7);
  rect(g, 8, 16, 6, 1, P.ink, 0.35);
  rect(g, 22, 16, 2, 1, P.poison);
}

/** A tall bookshelf full of books, card boxes, a trophy and a tiny plant (32×46). */
function paintBookshelf(g: Graphics, w: number, h: number): void {
  box(g, 0, 0, w, h, P.wood);
  rect(g, 1, 1, w - 2, 2, P.woodLight);
  rect(g, 1, 3, w - 2, 1, P.woodDark);
  rect(g, 1, 4, 1, 36, P.woodLight);
  rect(g, 3, 4, w - 6, 36, P.woodDark);
  rect(g, 3, 4, w - 6, 1, P.ink, 0.5);
  const shelves = [4, 16, 28] as const;
  const books = [P.fabricBlue, P.red, P.coin, P.poison, P.purple, P.fabricPink, P.rugLight, P.sky, P.chair] as const;
  shelves.forEach((top, shelf) => {
    const bottom = top + 10;
    let x = 4;
    let i = shelf * 4;
    const stop = shelf === 0 ? w - 11 : shelf === 1 ? w - 12 : w - 4;
    while (x < stop) {
      const bw = 2 + (i % 3 === 0 ? 1 : 0) + (i % 5 === 0 ? 1 : 0);
      const bh = 6 + ((i * 7) % 4);
      if (x + bw > stop) break;
      const color = pick(books, i * 5 + shelf, P.fabricBlue);
      rect(g, x, bottom - bh, bw, bh, color);
      rect(g, x, bottom - bh + 2, bw, 1, P.highlight, 0.45);
      rect(g, x, bottom - bh + bh - 2, bw, 1, P.ink, 0.25);
      rect(g, x + bw - 1, bottom - bh, 1, bh, P.ink, 0.3);
      x += bw;
      i++;
    }
    if (shelf === 0) {
      // A little potted cactus.
      box(g, w - 9, bottom - 4, 5, 4, P.pot);
      rect(g, w - 8, bottom - 9, 3, 5, P.plant);
      rect(g, w - 8, bottom - 9, 1, 5, P.plantLight);
      rect(g, w - 9, bottom - 7, 1, 2, P.plant);
    } else if (shelf === 1) {
      // A trophy.
      rows(g, w - 11, bottom - 8, ['ooooooo', 'oyyyyyo', '.oyYyo.', '..oyo..', '...o...', '..ooo..', '.oyyyo.', '.ooooo.'], { o: P.ink, y: P.coin, Y: P.highlight });
    } else {
      // Card boxes lying flat on top of the books are already enough clutter.
    }
    rect(g, 2, bottom, w - 4, 2, P.woodLight);
    rect(g, 3, bottom + 2, w - 6, 1, P.ink, 0.35);
  });
  // Stacked card boxes on the bottom shelf, in the three group colours.
  box(g, w - 12, 30, 8, 3, P.fortress);
  box(g, w - 11, 32, 7, 3, P.poison);
  box(g, w - 12, 34, 8, 4, P.spell);
  // Plinth.
  box(g, 1, 40, w - 2, h - 40, P.wood);
  rect(g, 2, 41, w - 4, 1, P.woodLight);
}

/**
 * The display cabinet (18×40): a lit glass case with two doors and three
 * shelves. RoomScene draws the favourite cards on it (two per shelf at x 3
 * and 10, from y 6 in steps of 12), so the shelves and the middle bar stay
 * where they are.
 */
function paintCabinet(g: Graphics, w: number, h: number): void {
  box(g, 0, 0, w, h, P.wood);
  rect(g, 1, 1, w - 2, 2, P.woodLight);
  rect(g, 2, 4, w - 4, 34, P.sky);
  for (const top of [4, 16, 28]) {
    rect(g, 2, top, w - 4, 2, P.glow);
    rect(g, 2, top + 2, w - 4, 3, P.glow, 0.4);
    rect(g, 2, top + 9, w - 4, 2, P.woodLight);
    rect(g, 2, top + 11, w - 4, 1, P.ink, 0.2);
  }
  rect(g, 8, 4, 2, 34, P.wood);
  rect(g, 8, 20, 1, 3, P.coin);
  rect(g, 9, 20, 1, 3, P.coin);
  rect(g, 15, 5, 1, 32, P.highlight, 0.5);
  rect(g, 2, 37, w - 4, 1, P.woodDark);
  rect(g, 1, 38, w - 2, 1, P.woodLight);
}

/** A rosy armchair with a cushion (22×24). */
function paintArmchair(g: Graphics): void {
  box(g, 3, 0, 16, 13, P.chair);
  rect(g, 4, 1, 14, 1, P.chairLight);
  for (const x of [7, 11, 15]) rect(g, x, 5, 1, 1, P.chairDark);
  box(g, 11, 6, 6, 5, P.fortress);
  rect(g, 12, 7, 4, 1, P.highlight);
  box(g, 3, 11, 16, 7, P.chairLight);
  rect(g, 4, 12, 14, 1, P.highlight, 0.5);
  box(g, 2, 16, 18, 6, P.chair);
  rect(g, 3, 20, 16, 1, P.chairDark);
  for (const x of [0, 17]) {
    box(g, x, 6, 5, 16, P.chair);
    rect(g, x + 1, 7, 3, 1, P.chairLight);
    rect(g, x + 1, 19, 3, 2, P.chairDark);
  }
  rect(g, 3, 22, 2, 2, P.ink);
  rect(g, 17, 22, 2, 2, P.ink);
}

/** A floor lamp with a warm shade and a brass foot (10×32). */
function paintFloorLamp(g: Graphics): void {
  const pole = Array.from({ length: 19 }, () => '....nN....');
  rows(g, 0, 0, [
    '..oooooo..',
    '.okkkkkko.',
    '.okkkkkko.',
    '.okkkkkko.',
    'okkkkkkkko',
    'okkkkkkkko',
    'oKKKKKKKKo',
    'oooooooooo',
    '....oo....',
    ...pole,
    '...oyyo...',
    '..oyyyyo..',
    '.oyYYYYyo.',
    '..oooooo..',
  ], { o: P.ink, k: P.lampShade, K: P.lampShadeDark, n: P.coin, N: P.woodDark, y: P.coin, Y: P.woodLight });
}

/** A terracotta pot: a rim, then a body that narrows towards the foot. */
function paintPot(g: Graphics, x: number, y: number, w: number, h: number): void {
  const body = h - 3;
  for (let r = 0; r < body; r++) {
    const inset = 1 + Math.floor((r * 2) / body);
    const ry = y + 3 + r;
    rect(g, x + inset, ry, w - inset * 2, 1, P.ink);
    rect(g, x + inset + 1, ry, w - inset * 2 - 2, 1, P.pot);
    rect(g, x + w - inset - 3, ry, 2, 1, P.potDark);
  }
  rect(g, x + 2, y + 3 + body - 1, w - 4, 1, P.ink);
  box(g, x, y, w, 4, P.potLight);
  rect(g, x + 1, y + 3, w - 2, 1, P.potDark);
}

/** A leafy fern in a terracotta pot (16×28). */
function paintSmallPlant(g: Graphics, w: number, h: number): void {
  const leaves = new LeafCanvas(w, h);
  const base = { x: 8, y: 18 };
  const fronds: readonly (readonly [number, number])[] = [
    [-100, 8], [-70, 7.5], [-130, 7], [-160, 6], [-40, 7], [-15, 5.5], [-85, 6], [-115, 5],
  ];
  for (const [angle, length] of fronds) leaves.leaf(base.x, base.y, angle, length, 2.2);
  leaves.paint(g);
  paintPot(g, 2, 17, 12, 11);
}

/** A tall leafy plant on a stem, for the corner under the cabinet (20×32). */
function paintTallPlant(g: Graphics, w: number, h: number): void {
  const leaves = new LeafCanvas(w, h);
  const stem = { x: 10, top: 3, bottom: 22 };
  leaves.stem(stem.x, stem.top, stem.bottom);
  const big: readonly (readonly [number, number, number])[] = [
    [18, -165, 6.5], [16, -20, 6.5], [12, -145, 6], [10, -35, 6], [7, -120, 5], [5, -62, 5], [3, -92, 4],
  ];
  for (const [y, angle, length] of big) leaves.leaf(stem.x, y, angle, length, 3);
  leaves.paint(g);
  paintPot(g, 3, 21, 14, 11);
}

/** A teal rug with a light border, a stitched edge, a diamond medallion and fringes (64×40). */
function paintRug(g: Graphics, w: number, h: number): void {
  rect(g, 2, 0, w - 4, h, P.rugDark);
  rect(g, 3, 1, w - 6, h - 2, P.rug);
  rect(g, 5, 3, w - 10, 1, P.rugLight);
  rect(g, 5, h - 4, w - 10, 1, P.rugLight);
  rect(g, 5, 3, 1, h - 6, P.rugLight);
  rect(g, w - 6, 3, 1, h - 6, P.rugLight);
  for (let x = 8; x < w - 8; x += 4) {
    rect(g, x, 5, 2, 1, P.fortress);
    rect(g, x, h - 6, 2, 1, P.fortress);
  }
  for (let y = 7; y < h - 7; y += 4) {
    rect(g, 7, y, 1, 2, P.fortress);
    rect(g, w - 8, y, 1, 2, P.fortress);
  }
  const cx = w / 2;
  const cy = h / 2;
  for (let dy = -9; dy <= 8; dy++) {
    const half = Math.round(15 * (1 - Math.abs(dy + 0.5) / 9.5));
    if (half > 0) rect(g, cx - half, cy + dy, half * 2, 1, P.rugLight);
    const inner = Math.round(8 * (1 - Math.abs(dy + 0.5) / 5));
    if (inner > 0) rect(g, cx - inner, cy + dy, inner * 2, 1, P.rugDark);
  }
  rect(g, cx - 2, cy - 1, 4, 2, P.fortress);
  for (const [x, y] of [[10, 9], [w - 13, 9], [10, h - 12], [w - 13, h - 12]] as const) {
    rows(g, x, y, ['.f.', 'fff', '.f.'], { f: P.fortress });
  }
  for (let y = 1; y < h - 1; y += 2) {
    rect(g, 0, y, 2, 1, P.wallCream);
    rect(g, w - 2, y, 2, 1, P.wallCream);
  }
}

/** A chibi collector in a blue hoodie (STYLE_GUIDE.md §5): big head, four facings, a two-step walk. */
function paintPlayer(g: Graphics, facing: Facing, frame: number): void {
  const step = frame === 0 ? 0 : frame === 1 ? 1 : -1;
  // Legs and shoes, moving with the step.
  rect(g, 5, 25 + Math.max(0, -step), 3, 5 - Math.max(0, -step), P.trousers);
  rect(g, 9, 25 + Math.max(0, step), 3, 5 - Math.max(0, step), P.trousers);
  rect(g, 4, 30 - Math.max(0, -step), 4, 2, P.ink);
  rect(g, 9, 30 - Math.max(0, step), 4, 2, P.ink);
  // Hoodie with a card pouch.
  rect(g, 3, 15, 11, 11, P.ink);
  rect(g, 4, 16, 9, 9, P.hoodie);
  rect(g, 4, 24, 9, 1, P.hoodieDark);
  if (facing === 'down') {
    rect(g, 6, 20, 5, 3, P.hoodieDark);
    rect(g, 7, 16, 1, 3, P.highlight);
    rect(g, 9, 16, 1, 3, P.highlight);
  }
  if (facing === 'up') rect(g, 5, 16, 7, 3, P.hoodieDark);
  // Arms swing opposite to the legs.
  if (facing === 'left' || facing === 'right') {
    rect(g, facing === 'left' ? 6 + step : 8 - step, 17, 3, 7, P.hoodieDark);
    rect(g, facing === 'left' ? 6 + step : 8 - step, 24, 3, 1, P.skin);
  } else {
    rect(g, 2, 17 + step, 2, 6, P.hoodieDark);
    rect(g, 13, 17 - step, 2, 6, P.hoodieDark);
    rect(g, 2, 23 + step, 2, 1, P.skin);
    rect(g, 13, 23 - step, 2, 1, P.skin);
  }
  // Head: outline, skin, hair; eyes show the facing.
  rect(g, 2, 2, 13, 14, P.ink);
  rect(g, 3, 3, 11, 12, P.skin);
  rect(g, 3, 2, 11, 4, P.hair);
  rect(g, 5, 3, 4, 1, P.hairLight);
  switch (facing) {
    case 'down':
      rect(g, 3, 6, 2, 3, P.hair);
      rect(g, 12, 6, 2, 3, P.hair);
      rect(g, 5, 9, 2, 3, P.ink);
      rect(g, 10, 9, 2, 3, P.ink);
      rect(g, 5, 9, 1, 1, P.highlight);
      rect(g, 10, 9, 1, 1, P.highlight);
      rect(g, 4, 12, 2, 1, P.fabricPink);
      rect(g, 11, 12, 2, 1, P.fabricPink);
      return;
    case 'up':
      rect(g, 3, 3, 11, 11, P.hair);
      rect(g, 5, 4, 5, 1, P.hairLight);
      return;
    case 'left':
      rect(g, 8, 3, 6, 10, P.hair);
      rect(g, 4, 9, 2, 3, P.ink);
      rect(g, 4, 9, 1, 1, P.highlight);
      rect(g, 4, 12, 2, 1, P.fabricPink);
      return;
    case 'right':
      rect(g, 3, 3, 6, 10, P.hair);
      rect(g, 11, 9, 2, 3, P.ink);
      rect(g, 12, 9, 1, 1, P.highlight);
      rect(g, 11, 12, 2, 1, P.fabricPink);
      return;
    default: {
      const unknown: never = facing;
      throw new Error(`Unknown facing ${String(unknown)}`);
    }
  }
}
