import type Phaser from 'phaser';
import { FURNITURE, ROOM, type Facing, type FurnitureId, type Point } from '../../world';
import { TEXTURE_KEYS } from '../scenes/keys';

/**
 * The bedroom's art, drawn in code at room-pixel size and shown at ×3 with
 * nearest-neighbour scaling (STYLE_GUIDE.md §4, docs/ROOM_ART_PLAN.md).
 *
 * Two kinds of art live here:
 * - **The room itself**, drawn properly: plank floor, cream back wall with a
 *   skirting board, the curtained window, wall decor, rugs, drop shadows and
 *   light glows. These are rule-based pieces, painted after the main room
 *   reference (cosy hi-bit, warm brown outlines, light from the top left).
 * - **Blockouts** for the furniture and props: plain shapes at their final
 *   size (a flat top, a darker front face and an ink outline). Real sprites
 *   replace them one by one: a PNG in `src/game/room/sprites/` named after
 *   the furniture id is loaded under the same texture key (`roomSprites.ts`).
 *
 * Every colour comes from `ROOM_PALETTE`, the room's palette, which PixelLab
 * sprites are snapped to as well.
 */
export const ROOM_PALETTE = {
  // Walls: warm cream plaster with a wooden skirting board.
  wallCream: 0xf6e7c8,
  wallLight: 0xfdf3dc,
  wallShade: 0xe3cfa8,
  wallDeep: 0xc9ae84,
  // Floor: honey-orange planks, lit from the top left.
  floor: 0xd8924f,
  floorLight: 0xe6a864,
  floorMid: 0xcc8546,
  floorShade: 0xb06a35,
  floorSeam: 0x8a4c28,
  // Furniture wood and the outline colour.
  wood: 0xa4661f,
  woodLight: 0xc98a3c,
  woodDark: 0x814328,
  woodDeep: 0x5e3020,
  ink: 0x412b1c,
  // The cutaway frame.
  frame: 0xef8d32,
  frameLight: 0xf8b860,
  frameDark: 0xb5601f,
  // Olive textiles (curtains, blanket, rugs, bean bag) and plants.
  olive: 0x8a9a48,
  oliveLight: 0xa9b763,
  oliveDark: 0x5f6c30,
  plant: 0x719744,
  plantLight: 0x9cc25a,
  plantDark: 0x2e5a2a,
  pot: 0xc8643a,
  potLight: 0xe08a55,
  potDark: 0x8e3f22,
  // Cream and linen for sheets, rug borders and the cat.
  linen: 0xf1e2c0,
  linenShade: 0xd6c19a,
  // Accents.
  fabricBlue: 0x6990c3,
  fabricBlueDark: 0x4a6ea6,
  red: 0xd9534f,
  purple: 0x9a72c8,
  coin: 0xe9b636,
  catOrange: 0xe08a45,
  lampShade: 0xfbe7a6,
  lampShadeDark: 0xe6c46e,
  glow: 0xffe6a8,
  highlight: 0xfffdf4,
  // The window at dusk.
  skyTop: 0x3c4a8c,
  skyMid: 0x7a5aa0,
  skyLow: 0xe08a6a,
  skyGlow: 0xf6c27a,
  treeDark: 0x2b3d2e,
  sky: 0xaedfe4,
  screen: 0x4aa8e0,
  screenDark: 0x2c5f9e,
  beige: 0xd5d1c8,
  beigeDark: 0xaaa497,
  // Card groups, for binders, boxes and boosters.
  poison: 0x8acb9e,
  poisonDark: 0x5f9e74,
  fortress: 0xf4df8e,
  spell: 0xaedfe4,
  // The player.
  skin: 0xf2c8a0,
  skinShade: 0xd9a47c,
  hair: 0x5a3a22,
  hairLight: 0x7a5232,
  hoodie: 0x5a78d2,
  hoodieLight: 0x7f9ae0,
  hoodieDark: 0x3f58a8,
  trousers: 0x302616,
  blush: 0xf0a8a0,
} as const;

const P = ROOM_PALETTE;

/** Walk cycle frames: 0 standing, 1 and 2 stepping. */
export const PLAYER_FRAMES = [0, 1, 2] as const;
export const PLAYER_SIZE = { width: 24, height: 40 } as const;

/** A small down arrow: ink outline (o) around coin gold (f). */
export const ARROW_ROWS = ['ooooooooo', 'offfffffo', '.offfffo.', '..offfo..', '...ofo...', '....o....'] as const;

/** Room pixels: the window's glass on the back wall, where dust drifts in the light (roomTouches). */
export const ROOM_WINDOW = { x: 86, y: 9, width: 38, height: 24 } as const;

/** Sprite pixels on the computer: where its text cursor blinks (roomTouches). */
export const COMPUTER_CURSOR = { x: 23, y: 11, width: 2, height: 2 } as const;

/** Sprite pixels on the card table: the boosters that twinkle while some wait to be opened (roomTouches). */
export const TABLE_BOOSTERS = { x: 44, y: 9, width: 14, height: 12 } as const;

/** Sprite pixels on the display cabinet: where RoomScene draws the favourites, two per shelf. */
export const CABINET_CARDS = { width: 6, height: 8, left: 3, step: 10, top: 8, shelfStep: 13, perShelf: 2 } as const;

/** How far the orange frame reaches outside the room texture, in room pixels. */
export const FRAME_BAND = 4;

/** Room x positions of the seams on the frame's top and front boards. */
const FRAME_SEAMS = [72, 144, 216] as const;

/** The skirting board's top edge: the back wall above it, the floor below. */
const SKIRTING_Y = ROOM.floor.y - 6;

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

/** A filled ellipse made of whole-pixel rows, centred on (cx, cy). */
function ellipse(g: Graphics, cx: number, cy: number, rx: number, ry: number, color: number, alpha = 1): void {
  for (let y = -ry; y < ry; y++) {
    const t = (y + 0.5) / ry;
    const half = Math.round(rx * Math.sqrt(1 - t * t));
    if (half > 0) rect(g, cx - half, cy + y, half * 2, 1, color, alpha);
  }
}

/** An ellipse with a 1-pixel ink outline. */
function outlinedEllipse(g: Graphics, cx: number, cy: number, rx: number, ry: number, fill: number): void {
  ellipse(g, cx, cy, rx, ry, P.ink);
  ellipse(g, cx, cy, rx - 1, ry - 1, fill);
}

/** Soft light: stacked ellipses, faint at the edge and brighter in the middle. */
function glow(g: Graphics, cx: number, cy: number, rx: number, ry: number, color: number, alpha: number): void {
  for (const k of [1, 0.72, 0.46] as const) ellipse(g, cx, cy, Math.round(rx * k), Math.round(ry * k), color, alpha);
}

/** A repeatable 0–1 value for a grid position, so textures come out the same every time. */
function noise(x: number, y: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function pick<T>(list: readonly T[], index: number, fallback: T): T {
  return list[((index % list.length) + list.length) % list.length] ?? fallback;
}

/** A colour with each channel multiplied by `factor` (below 1 darkens). */
function shade(color: number, factor: number): number {
  const channel = (shift: number): number => Math.min(255, Math.round(((color >> shift) & 0xff) * factor)) << shift;
  return channel(16) | channel(8) | channel(0);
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
  draw(scene, TEXTURE_KEYS.shadow, 16, 5, (g) => {
    ellipse(g, 8, 2, 8, 2, P.ink, 0.3);
    ellipse(g, 8, 2, 5, 2, P.ink, 0.1);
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

function paintRoom(g: Graphics): void {
  paintFloor(g);
  paintWall(g);
  paintWindow(g);
  paintWallDecor(g);
  paintLight(g);
  paintFloorShadows(g);
  paintRoomEdges(g);
}

/**
 * Honey planks of mixed lengths in staggered rows (STYLE_GUIDE.md §2, main
 * reference): each board has its own tone, a lit top edge, a dark seam
 * below, a little grain and a nail pair at each end.
 */
function paintFloor(g: Graphics): void {
  const { width, height, floor } = ROOM;
  rect(g, 0, floor.y, width, height - floor.y, P.floor);
  const lengths = [44, 30, 52, 36, 48, 28, 40, 56, 34] as const;
  const tones = [P.floor, P.floorLight, P.floorMid, P.floor, P.floorMid, P.floorLight] as const;
  for (let row = 0, y = floor.y; y < floor.y + floor.height; y += 8, row++) {
    let x = floor.x - ((row * 19) % 40);
    for (let i = row * 3; x < floor.x + floor.width; i++) {
      const length = pick(lengths, i, 40);
      const tone = pick(tones, Math.floor(noise(row, i) * tones.length), P.floor);
      rect(g, x, y, length, 7, tone);
      rect(g, x, y, length, 1, tone === P.floorLight ? P.wallLight : P.floorLight, 0.55);
      // Grain: a few short streaks along the board.
      const streaks = Math.floor(length / 14);
      for (let k = 0; k < streaks; k++) {
        const gx = x + 4 + Math.floor(noise(i, k + 7) * (length - 12));
        const gy = y + 2 + Math.floor(noise(k + 3, i) * 4);
        rect(g, gx, gy, 3 + Math.floor(noise(gx, gy) * 5), 1, P.floorShade, 0.4);
      }
      // A nail at each end, and the joint: a dark line with a lit pixel after it.
      rect(g, x + 2, y + 3, 1, 1, P.floorSeam, 0.5);
      rect(g, x + length - 3, y + 3, 1, 1, P.floorSeam, 0.5);
      rect(g, x + length - 1, y, 1, 7, P.floorSeam, 0.85);
      x += length;
    }
    rect(g, 0, y + 7, width, 1, P.floorSeam, 0.7);
  }
  // Shade where the floor meets the back wall and the left wall.
  rect(g, 0, floor.y, width, 2, P.ink, 0.22);
  rect(g, 0, floor.y + 2, width, 2, P.ink, 0.08);
  rect(g, floor.x, floor.y, 3, floor.height, P.ink, 0.1);
}

/** Cream plaster with a faint texture, a crown line at the top, and a wooden skirting board. */
function paintWall(g: Graphics): void {
  const { width } = ROOM;
  rect(g, 0, 0, width, SKIRTING_Y, P.wallCream);
  for (let y = 3; y < SKIRTING_Y; y += 2) {
    for (let x = (y * 3) % 5; x < width; x += 5) {
      const n = noise(x, y);
      if (n < 0.18) rect(g, x, y, 1, 1, P.wallShade, 0.6);
      else if (n > 0.93) rect(g, x, y, 1, 1, P.wallLight);
    }
  }
  // Crown moulding under the frame.
  rect(g, 0, 0, width, 1, P.woodDark);
  rect(g, 0, 1, width, 1, P.wallShade);
  rect(g, 0, 2, width, 1, P.wallLight);
  // The wall darkens a little towards the floor.
  rect(g, 0, SKIRTING_Y - 3, width, 3, P.wallShade, 0.5);
  // Skirting board.
  const y = SKIRTING_Y;
  rect(g, 0, y, width, 6, P.wood);
  rect(g, 0, y, width, 1, P.woodLight);
  rect(g, 0, y + 1, width, 1, P.woodLight, 0.5);
  rect(g, 0, y + 4, width, 1, P.woodDark);
  rect(g, 0, y + 5, width, 1, P.woodDeep);
  for (let x = 30; x < width; x += 60) rect(g, x, y + 1, 1, 3, P.woodDark, 0.6);
}

/** The curtained window at dusk on the back wall, between the bed and the desk. */
function paintWindow(g: Graphics): void {
  const glass = ROOM_WINDOW;
  const left = glass.x - 3;
  const top = glass.y - 3;
  const w = glass.width + 6;
  const h = glass.height + 6;
  // Frame.
  box(g, left, top, w, h, P.wood);
  rect(g, left + 1, top + 1, w - 2, 1, P.woodLight);
  // Sky in bands from deep blue to sunset orange, with a few stars and a hill of trees.
  const bands = [P.skyTop, P.skyTop, P.skyMid, P.skyMid, P.skyLow, P.skyGlow] as const;
  for (let i = 0; i < glass.height; i++) {
    const band = pick(bands, Math.floor((i / glass.height) * bands.length), P.skyMid);
    rect(g, glass.x, glass.y + i, glass.width, 1, band);
  }
  for (const [sx, sy] of [[4, 2], [15, 4], [27, 1], [33, 6], [9, 7]] as const) rect(g, glass.x + sx, glass.y + sy, 1, 1, P.highlight, 0.9);
  for (let x = 0; x < glass.width; x++) {
    const tree = 3 + Math.round(2 * Math.sin(x * 0.7) + 1.5 * Math.sin(x * 0.23 + 1));
    rect(g, glass.x + x, glass.y + glass.height - tree, 1, tree, P.treeDark);
  }
  // Glazing bars: three panes across, two down.
  const third = Math.floor(glass.width / 3);
  for (const bx of [third, third * 2]) rect(g, glass.x + bx, glass.y, 2, glass.height, P.wood);
  rect(g, glass.x, glass.y + Math.floor(glass.height / 2) - 1, glass.width, 2, P.wood);
  // A glint on the top-left pane.
  for (let i = 0; i < 4; i++) rect(g, glass.x + 2 + i, glass.y + 6 - i, 1, 1, P.highlight, 0.45);
  // Sill.
  rect(g, left - 2, top + h - 1, w + 4, 3, P.woodLight);
  rect(g, left - 2, top + h + 2, w + 4, 1, P.woodDark);
  // Rod and olive curtains, gathered by tie-backs.
  rect(g, left - 8, top - 3, w + 16, 2, P.woodDark);
  rect(g, left - 9, top - 4, 2, 4, P.ink);
  rect(g, left + w + 7, top - 4, 2, 4, P.ink);
  for (const side of [-1, 1] as const) {
    const cx = side < 0 ? left - 4 : left + w + 4;
    for (let y = top - 1; y < top + h + 6; y++) {
      // Narrow at the tie-back, wider at the top and the hem.
      const pinch = Math.abs(y - (top + h - 6));
      const half = Math.min(6, 2 + Math.floor(pinch / 3));
      const x0 = cx - half;
      rect(g, x0 - 1, y, half * 2 + 2, 1, P.ink);
      rect(g, x0, y, half * 2, 1, P.olive);
      rect(g, x0 + 1, y, 1, 1, P.oliveLight);
      rect(g, cx + (side < 0 ? 1 : -2), y, 1, 1, P.oliveDark);
    }
    rect(g, cx - 3, top + h - 7, 6, 2, P.linen);
    rect(g, cx - 3, top + h - 5, 6, 1, P.linenShade);
    rect(g, cx - 6, top + h + 6, 13, 1, P.ink);
  }
}

/** Things on the back wall, in the gaps the tall furniture leaves. */
function paintWallDecor(g: Graphics): void {
  // String lights in loose swags above the bed corner (the bulbs glow in paintLight).
  for (const [x0, x1] of [[6, 40], [40, 76]] as const) {
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / (x1 - x0);
      rect(g, x, 3 + Math.round(5 * Math.sin(t * Math.PI)), 1, 1, P.woodDeep);
    }
  }
  for (let x = 9; x < 76; x += 6) {
    const local = x < 40 ? (x - 6) / 34 : (x - 40) / 36;
    const y = 4 + Math.round(5 * Math.sin(local * Math.PI));
    rect(g, x, y, 2, 2, P.glow);
    rect(g, x, y, 1, 1, P.highlight);
  }

  // A framed landscape over the bed and three photos pinned beside it.
  box(g, 34, 12, 20, 14, P.woodDark);
  rect(g, 36, 14, 16, 10, P.skyMid);
  rect(g, 36, 14, 16, 4, P.skyTop);
  rect(g, 47, 15, 2, 2, P.glow);
  rect(g, 36, 20, 16, 4, P.oliveDark);
  rect(g, 39, 18, 6, 2, P.oliveDark);
  rows(g, 41, 16, ['..o..', '.ooo.', '.ooo.'], { o: P.purple });
  for (const [px, tone] of [[58, P.skyLow], [65, P.oliveLight], [72, P.fabricBlue]] as const) {
    box(g, px, 15, 6, 7, P.highlight, P.wallDeep);
    rect(g, px + 1, 16, 4, 4, tone);
    rect(g, px + 2, 14, 2, 1, P.red);
  }

  // A cork board of notes and card sketches, left of the monitor.
  box(g, 132, 7, 26, 18, P.woodLight, P.woodDark);
  rect(g, 133, 8, 24, 16, P.pot);
  for (let i = 0; i < 18; i++) rect(g, 133 + Math.floor(noise(i, 3) * 24), 8 + Math.floor(noise(3, i) * 16), 1, 1, P.potDark, 0.6);
  for (const [nx, ny, tone] of [[135, 10, P.linen], [143, 9, P.highlight], [150, 12, P.linen], [137, 17, P.highlight], [146, 16, P.fortress]] as const) {
    rect(g, nx, ny, 5, 6, tone);
    rect(g, nx + 1, ny + 2, 3, 1, P.linenShade);
    rect(g, nx + 2, ny, 1, 1, P.red);
  }

  // A card poster: a star on a deep night, above the corner by the shelf.
  box(g, 188, 4, 16, 22, P.skyTop, P.woodDark);
  rect(g, 189, 18, 14, 7, P.skyMid);
  rows(g, 192, 7, ['...y...', '..yyy..', 'yyyyyyy', '.yyyyy.', '..yyy..', '.yy.yy.', 'y.....y'], { y: P.coin });
  rect(g, 191, 21, 10, 1, P.highlight, 0.7);
}

/**
 * Warm light (STYLE_GUIDE.md §2: lamps, string lights, glow under the back
 * wall): the bedside lamp on the wall and floor, the monitor's cool glow,
 * the string lights, an amber strip along the skirting board and the
 * window's light falling on the floor.
 */
function paintLight(g: Graphics): void {
  const { floor } = ROOM;
  // Amber strip along the skirting board (warmer than the reference's violet: §2 keeps violet for Luna).
  rect(g, 0, SKIRTING_Y - 2, ROOM.width, 2, P.glow, 0.35);
  rect(g, 0, SKIRTING_Y - 4, ROOM.width, 2, P.glow, 0.15);
  rect(g, 0, floor.y + 1, ROOM.width, 2, P.glow, 0.12);
  // String lights.
  for (let x = 9; x < 76; x += 6) {
    const local = x < 40 ? (x - 6) / 34 : (x - 40) / 36;
    ellipse(g, x + 1, 5 + Math.round(5 * Math.sin(local * Math.PI)), 4, 3, P.glow, 0.14);
  }
  // Bedside lamp: on the wall behind it and in a pool on the floor beside the bed.
  glow(g, 17, 30, 20, 14, P.glow, 0.1);
  glow(g, 17, 70, 18, 8, P.glow, 0.08);
  // Monitor: a cool glow on the wall behind the screen.
  glow(g, 172, 26, 26, 14, P.spell, 0.08);
  // A soft pool over the card table, under its lamp.
  glow(g, 237, 128, 40, 22, P.glow, 0.05);
  // Window light on the floor, slanting down and to the right.
  const glass = ROOM_WINDOW;
  for (let i = 0; i < 26; i++) {
    const alpha = 0.13 * (1 - i / 26);
    rect(g, glass.x - 2 + Math.floor(i * 0.6), floor.y + 1 + i, glass.width + 4, 1, P.glow, alpha);
  }
}

/** A soft drop shadow below and to the right of everything standing on the floor (light from the top left). */
function paintFloorShadows(g: Graphics): void {
  const { floor } = ROOM;
  for (const piece of FURNITURE) {
    const c = piece.collision;
    if (c === null) continue;
    const bottom = c.y + c.height;
    const right = c.x + c.width;
    if (bottom < floor.y + floor.height) {
      rect(g, c.x + 2, bottom, c.width - 1, 2, P.ink, 0.2);
      rect(g, c.x + 3, bottom + 2, c.width - 2, 1, P.ink, 0.1);
    }
    if (right < floor.x + floor.width) {
      rect(g, right, c.y + 3, 2, c.height - 1, P.ink, 0.15);
      rect(g, right + 2, c.y + 4, 1, c.height - 2, P.ink, 0.07);
    }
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
  // A doorway in the front wall, under the doormat.
  rect(g, 132, front, 24, height - front, P.woodDark);
  rect(g, 133, front, 22, 1, P.ink, 0.5);
  rect(g, 131, front, 1, height - front, P.frameDark);
  rect(g, 156, front, 1, height - front, P.frameDark);
}

function paintFurniture(g: Graphics, id: FurnitureId, w: number, h: number): void {
  switch (id) {
    case 'bed':
      blockBed(g, w, h);
      return;
    case 'nightstand':
      blockNightstand(g, w, h);
      return;
    case 'computer':
      blockComputerDesk(g, w, h);
      return;
    case 'bookshelf':
      blockBookshelf(g, w, h);
      return;
    case 'cabinet':
      blockCabinet(g, w, h);
      return;
    case 'desk':
      blockCardTable(g, w, h);
      return;
    case 'beanBag':
      blockBeanBag(g, w, h);
      return;
    case 'catBed':
      blockCatBed(g, w, h);
      return;
    case 'plant':
    case 'tallPlant':
      blockPlant(g, w, h);
      return;
    case 'rug':
      paintRug(g, w, h);
      return;
    case 'roundRug':
      paintRoundRug(g, w, h);
      return;
    case 'doormat':
      paintDoormat(g, w, h);
      return;
    default: {
      const unknown: never = id;
      throw new Error(`No art for ${String(unknown)}`);
    }
  }
}

// Blockouts (docs/ROOM_ART_PLAN.md): plain shapes at their final size, to be replaced by sprites.

/** A block seen from above at an angle: a flat top in `color` and a darker front face, outlined in ink. */
function block(g: Graphics, x: number, y: number, w: number, h: number, top: number, color: number): void {
  box(g, x, y, w, h, shade(color, 0.78));
  rect(g, x + 1, y + 1, w - 2, top - 1, color);
  rect(g, x + 1, y + top, w - 2, 1, P.ink, 0.35);
}

/** The bed: headboard, a cream sheet with a pillow, an olive blanket and a footboard. */
function blockBed(g: Graphics, w: number, h: number): void {
  block(g, 0, 0, w, 16, 6, P.wood);
  block(g, 2, 10, w - 4, h - 16, h - 22, P.linen);
  block(g, 6, 13, w - 12, 10, 7, P.highlight);
  block(g, 2, 28, w - 4, h - 34, h - 40, P.olive);
  block(g, 0, h - 10, w, 10, 3, P.wood);
}

/** The nightstand: a lamp on a small chest of drawers. */
function blockNightstand(g: Graphics, w: number, h: number): void {
  rect(g, 8, 8, 2, 6, P.woodDark);
  block(g, 3, 0, 12, 9, 6, P.lampShade);
  block(g, 0, 13, w, h - 13, 6, P.wood);
  rect(g, 3, 24, w - 6, 1, P.woodDark);
}

/** The computer desk: the monitor and keyboard on a desk, and a chair pulled up to it. */
function blockComputerDesk(g: Graphics, w: number, h: number): void {
  block(g, 0, 14, w, 22, 16, P.wood);
  block(g, 1, 35, 6, h - 37, 2, P.woodDark);
  block(g, w - 20, 35, 20, h - 37, 3, P.wood);
  // Monitor and stand (the cursor blinks at COMPUTER_CURSOR).
  rect(g, 29, 22, 6, 4, P.ink);
  box(g, 18, 2, 28, 21, P.ink);
  rect(g, 20, 4, 24, 17, P.screen);
  rect(g, 20, 4, 24, 2, P.screenDark);
  rect(g, 23, 7, 8, 1, P.highlight);
  rect(g, 23, 9, 12, 1, P.highlight, 0.7);
  block(g, 20, 25, 24, 5, 3, P.beige);
  // Chair, pulled up in front.
  block(g, 24, 30, 16, 10, 8, P.oliveDark);
  block(g, 23, 38, 18, 9, 5, P.olive);
  rect(g, 31, 47, 2, 3, P.ink);
  rect(g, 25, 50, 14, 2, P.ink);
}

/** The collection shelf: binders, card boxes and boosters on three shelves under a top for figurines. */
function blockBookshelf(g: Graphics, w: number, h: number): void {
  block(g, 0, 8, w, h - 8, 4, P.wood);
  rect(g, 3, 13, w - 6, h - 24, P.woodDeep);
  const shelves = [13, 29, 45] as const;
  const fills = [
    [P.fabricBlue, P.red, P.poison, P.fortress, P.purple, P.oliveLight],
    [P.oliveLight, P.coin, P.red, P.fabricBlue],
    [P.purple, P.purple, P.purple, P.linen],
  ] as const;
  shelves.forEach((top, i) => {
    const colors = fills[i] ?? fills[0];
    const slot = Math.floor((w - 8) / colors.length);
    colors.forEach((color, j) => {
      const height = i === 0 ? 12 : 9;
      box(g, 4 + j * slot, top + 14 - height, slot - 1, height, color);
    });
    rect(g, 3, top + 14, w - 6, 2, P.woodLight);
  });
  // Figurine stands on top (the figurines come with the real sprite).
  for (const fx of [8, 24, 40] as const) block(g, fx, 2, 9, 7, 3, P.beigeDark);
}

/** The display cabinet: a lit glass case with three shelves for the favourites (CABINET_CARDS). */
function blockCabinet(g: Graphics, w: number, h: number): void {
  box(g, 0, 0, w, h, P.wood);
  rect(g, 1, 1, w - 2, 2, P.woodLight);
  rect(g, 2, 4, w - 4, h - 8, P.sky);
  for (let shelf = 0; shelf < 3; shelf++) {
    const top = CABINET_CARDS.top - 2 + shelf * CABINET_CARDS.shelfStep;
    rect(g, 2, top - 2, w - 4, 2, P.glow, 0.8);
    rect(g, 2, top, w - 4, 3, P.glow, 0.35);
    rect(g, 2, top + CABINET_CARDS.height + 2, w - 4, 1, P.woodLight);
  }
  rect(g, w - 5, 5, 1, h - 10, P.highlight, 0.5);
  rect(g, 1, h - 4, w - 2, 3, P.woodDark);
}

/** The card table: a play mat, card boxes and boosters on a table, with two stools in front. */
function blockCardTable(g: Graphics, w: number, h: number): void {
  block(g, 0, 6, w, 30, 24, P.wood);
  rect(g, 14, 10, 26, 16, P.oliveDark);
  rect(g, 15, 11, 24, 14, P.olive);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 2; r++) box(g, 17 + c * 7, 12 + r * 6, 6, 5, P.purple);
  for (const [bx, color] of [[3, P.poison], [3, P.fortress]] as const) block(g, bx, color === P.poison ? 9 : 17, 9, 7, 4, color);
  // Boosters (TABLE_BOOSTERS twinkles over them).
  box(g, 45, 10, 6, 9, P.fortress);
  box(g, 51, 11, 6, 9, P.purple);
  rect(g, 3, 36, 3, 6, P.woodDark);
  rect(g, w - 6, 36, 3, 6, P.woodDark);
  for (const sx of [12, 38] as const) {
    block(g, sx, 38, 14, 8, 5, P.olive);
    rect(g, sx + 2, 46, 2, h - 46, P.woodDark);
    rect(g, sx + 10, 46, 2, h - 46, P.woodDark);
  }
}

/** The bean bag: a soft olive lump with a dimple where you sit. */
function blockBeanBag(g: Graphics, w: number, h: number): void {
  outlinedEllipse(g, w / 2, h / 2 + 1, w / 2, h / 2 - 1, P.oliveDark);
  ellipse(g, w / 2 - 1, h / 2 - 2, w / 2 - 3, h / 2 - 4, P.olive);
  ellipse(g, w / 2 + 2, h / 2, 6, 4, P.oliveDark);
}

/** The cat bed: a round cushion with a sleeping cat curled on it. */
function blockCatBed(g: Graphics, w: number, h: number): void {
  outlinedEllipse(g, w / 2, h / 2 + 2, w / 2, h / 2 - 2, P.oliveDark);
  ellipse(g, w / 2, h / 2 + 1, w / 2 - 4, h / 2 - 5, P.olive);
  outlinedEllipse(g, w / 2, h / 2, 10, 6, P.linen);
  ellipse(g, w / 2 - 3, h / 2 - 1, 6, 4, P.catOrange);
}

/** A potted plant: a round green crown over a terracotta pot. */
function blockPlant(g: Graphics, w: number, h: number): void {
  const potHeight = 11;
  outlinedEllipse(g, w / 2, (h - potHeight) / 2 + 1, w / 2, (h - potHeight) / 2 + 1, P.plant);
  ellipse(g, w / 2 - 2, (h - potHeight) / 2 - 1, w / 2 - 4, (h - potHeight) / 2 - 3, P.plantLight);
  block(g, 2, h - potHeight, w - 4, potHeight, 3, P.pot);
}

// Rugs: finished art (they are part of the room's structure, not PixelLab props).

/** The card table's rug: olive with a cream border, a stitched inner line and vines in the corners. */
function paintRug(g: Graphics, w: number, h: number): void {
  rect(g, 0, 0, w, h, P.oliveDark);
  rect(g, 1, 1, w - 2, h - 2, P.linen);
  rect(g, 1, 1, w - 2, 1, P.highlight, 0.6);
  rect(g, 5, 5, w - 10, h - 10, P.oliveDark);
  rect(g, 6, 6, w - 12, h - 12, P.olive);
  for (let x = 9; x < w - 9; x += 3) {
    rect(g, x, 8, 2, 1, P.oliveLight);
    rect(g, x, h - 9, 2, 1, P.oliveLight);
  }
  for (let y = 10; y < h - 10; y += 3) {
    rect(g, 8, y, 1, 2, P.oliveLight);
    rect(g, w - 9, y, 1, 2, P.oliveLight);
  }
  const vine = ['.l..l', 'lll.l', '.llll', '..ll.', '...l.'];
  for (const [vx, vy] of [[11, 11], [w - 16, 11], [11, h - 16], [w - 16, h - 16]] as const) rows(g, vx, vy, vine, { l: P.oliveLight });
  // Wear in the middle, where the table stands.
  rect(g, 14, 14, w - 28, h - 28, P.oliveLight, 0.12);
}

/** The lounge's round rug: cream with a ring of green leaves. */
function paintRoundRug(g: Graphics, w: number, h: number): void {
  const cx = w / 2;
  const cy = h / 2;
  ellipse(g, cx, cy, cx, cy, P.linenShade);
  ellipse(g, cx, cy, cx - 1, cy - 1, P.linen);
  ellipse(g, cx, cy, cx - 6, cy - 4, P.oliveLight);
  ellipse(g, cx, cy, cx - 7, cy - 5, P.linen);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const lx = Math.round(cx + Math.cos(a) * (cx - 10));
    const ly = Math.round(cy + Math.sin(a) * (cy - 7));
    rect(g, lx, ly, 2, 1, P.olive);
    rect(g, lx + (Math.cos(a) > 0 ? 1 : -1), ly - 1, 1, 1, P.oliveLight);
  }
  ellipse(g, cx - 4, cy - 3, cx - 16, cy - 12, P.highlight, 0.25);
}

/** The doormat inside the doorway: green with a cream diamond pattern. */
function paintDoormat(g: Graphics, w: number, h: number): void {
  box(g, 0, 0, w, h, P.olive, P.oliveDark);
  rect(g, 2, 2, w - 4, h - 4, P.oliveDark);
  rect(g, 3, 3, w - 6, h - 6, P.olive);
  rows(g, Math.floor(w / 2) - 6, Math.floor(h / 2) - 2, ['.l..l...l..l.', 'l..l.l.l.l..l', '.l..l...l..l.'], { l: P.linen });
}

/**
 * The player at 24×40 (STYLE_GUIDE.md §5): a chibi collector in a blue
 * hoodie, big head, four facings and a two-step walk. A placeholder until
 * the hand-drawn sprite exists.
 */
function paintPlayer(g: Graphics, facing: Facing, frame: number): void {
  const step = frame === 0 ? 0 : frame === 1 ? 1 : -1;
  const side = facing === 'left' || facing === 'right';
  // Legs and shoes, moving with the step.
  const leftLift = Math.max(0, -step);
  const rightLift = Math.max(0, step);
  rect(g, 7, 31, 4, 6 - leftLift, P.trousers);
  rect(g, 13, 31, 4, 6 - rightLift, P.trousers);
  rect(g, 6, 37 - leftLift, 6, 3, P.ink);
  rect(g, 12, 37 - rightLift, 6, 3, P.ink);
  rect(g, 7, 37 - leftLift, 3, 1, P.beigeDark);
  rect(g, 13, 37 - rightLift, 3, 1, P.beigeDark);
  // Hoodie with a card pouch.
  rect(g, 4, 19, 16, 14, P.ink);
  rect(g, 5, 20, 14, 12, P.hoodie);
  rect(g, 5, 20, 14, 1, P.hoodieLight);
  rect(g, 5, 30, 14, 2, P.hoodieDark);
  if (facing === 'down') {
    rect(g, 8, 25, 8, 4, P.hoodieDark);
    rect(g, 9, 25, 6, 1, P.hoodie);
    rect(g, 10, 20, 1, 4, P.highlight);
    rect(g, 13, 20, 1, 4, P.highlight);
  }
  if (facing === 'up') rect(g, 7, 20, 10, 4, P.hoodieDark);
  // Arms swing opposite to the legs.
  if (side) {
    const ax = facing === 'left' ? 9 + step : 11 - step;
    rect(g, ax - 1, 21, 6, 10, P.ink);
    rect(g, ax, 22, 4, 8, P.hoodieDark);
    rect(g, ax, 30, 4, 1, P.skin);
  } else {
    rect(g, 2, 21 + step, 3, 9, P.ink);
    rect(g, 19, 21 - step, 3, 9, P.ink);
    rect(g, 3, 22 + step, 2, 7, P.hoodieDark);
    rect(g, 19, 22 - step, 2, 7, P.hoodieDark);
    rect(g, 3, 29 + step, 2, 1, P.skin);
    rect(g, 19, 29 - step, 2, 1, P.skin);
  }
  // Head: outline, skin, hair; eyes show the facing.
  rect(g, 3, 1, 18, 19, P.ink);
  rect(g, 4, 2, 16, 17, P.skin);
  rect(g, 4, 17, 16, 2, P.skinShade);
  rect(g, 4, 2, 16, 5, P.hair);
  rect(g, 7, 3, 6, 1, P.hairLight);
  switch (facing) {
    case 'down':
      rect(g, 4, 7, 3, 5, P.hair);
      rect(g, 17, 7, 3, 5, P.hair);
      rect(g, 8, 7, 3, 1, P.hair);
      rect(g, 7, 11, 2, 4, P.ink);
      rect(g, 15, 11, 2, 4, P.ink);
      rect(g, 7, 11, 1, 1, P.highlight);
      rect(g, 15, 11, 1, 1, P.highlight);
      rect(g, 5, 15, 2, 1, P.blush);
      rect(g, 17, 15, 2, 1, P.blush);
      rect(g, 11, 16, 2, 1, P.skinShade);
      return;
    case 'up':
      rect(g, 4, 2, 16, 16, P.hair);
      rect(g, 7, 4, 8, 1, P.hairLight);
      rect(g, 4, 17, 16, 1, P.hairLight);
      return;
    case 'left':
      rect(g, 11, 2, 9, 14, P.hair);
      rect(g, 13, 4, 5, 1, P.hairLight);
      rect(g, 6, 11, 2, 4, P.ink);
      rect(g, 6, 11, 1, 1, P.highlight);
      rect(g, 5, 15, 2, 1, P.blush);
      return;
    case 'right':
      rect(g, 4, 2, 9, 14, P.hair);
      rect(g, 6, 4, 5, 1, P.hairLight);
      rect(g, 16, 11, 2, 4, P.ink);
      rect(g, 17, 11, 1, 1, P.highlight);
      rect(g, 17, 15, 2, 1, P.blush);
      return;
    default: {
      const unknown: never = facing;
      throw new Error(`Unknown facing ${String(unknown)}`);
    }
  }
}
