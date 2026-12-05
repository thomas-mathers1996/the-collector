import type Phaser from 'phaser';
import { FURNITURE, ROOM, type Facing, type FurnitureId, type Point } from '../../world';
import { TEXTURE_KEYS } from '../scenes/keys';

/**
 * The bedroom's art, drawn in code at room-pixel size and shown at ×3 with
 * nearest-neighbour scaling (STYLE_GUIDE.md §4, docs/ROOM_ART_PLAN.md).
 *
 * The target is the dark-plank room image chosen on 2026-12-05
 * (`art/room/target-dark-plank.png`); the colours below were sampled from it.
 * The room is an **empty shell**, drawn properly here: dark wood planks
 * covering the whole floor (nothing missing under the furniture), the warm
 * plaster wall strip with a dark wainscot, the curtained window at dusk, the
 * string lights, light and shade, and the orange wood frame with the door.
 * Every piece of furniture and decor is its own sprite so the room can be
 * decorated later. Until the real sprites arrive, they are **blockouts**
 * (plain shapes at their final size); a PNG in `src/game/room/sprites/` named
 * after a furniture id replaces one (`roomSprites.ts`).
 */
export const ROOM_PALETTE = {
  // Back wall: warm plaster, shaded towards the ceiling, over a dark wainscot.
  wallCream: 0xd48b51,
  wallLight: 0xdb9659,
  wallShade: 0xc87c4b,
  wallDeep: 0xa76642,
  wallTop: 0x8f5537,
  wainscot: 0x6b2e18,
  wainscotLight: 0x7d3a1f,
  wainscotDark: 0x351a10,
  lip: 0xbb5922,
  // Floor: dark reddish wood planks, lit from the top left.
  floor: 0x92431f,
  floorWarm: 0x974520,
  floorMid: 0x8c401f,
  floorLight: 0x9e4a20,
  floorHi: 0xa9501f,
  floorShade: 0x833d1f,
  floorSeam: 0x612e18,
  // Furniture wood and the outline colour.
  wood: 0xa4661f,
  woodLight: 0xc98a3c,
  woodDark: 0x814328,
  woodDeep: 0x5e3020,
  ink: 0x3a1c10,
  // The frame: orange wood with a bright lip, a dark inner edge and a shadowed top.
  frame: 0xb85320,
  frameLight: 0xeb801d,
  frameDark: 0x803b15,
  frameTop: 0x953f22,
  frameInner: 0x472112,
  frameOuter: 0x55251b,
  // Olive textiles and plants.
  olive: 0x8a9a48,
  oliveLight: 0xa9b763,
  oliveDark: 0x5f6c30,
  plant: 0x719744,
  plantLight: 0x9cc25a,
  plantDark: 0x2e5a2a,
  pot: 0xc8843a,
  potLight: 0xe0a25a,
  potDark: 0x8e5522,
  // Cream and linen for sheets, rugs and paper.
  linen: 0xf1e2c0,
  linenShade: 0xd6c19a,
  // Accents.
  fabricBlue: 0x4a6ea6,
  red: 0xc8463a,
  purple: 0x7a5aa0,
  coin: 0xe9b636,
  lampShade: 0xffd889,
  lampShadeDark: 0xe6a84e,
  glow: 0xffc870,
  highlight: 0xfffdf4,
  // The window at dusk.
  skyTop: 0x3c3a78,
  skyMid: 0x7a5aa0,
  skyLow: 0xe08a6a,
  skyGlow: 0xf6b06a,
  hills: 0x4a2e58,
  sky: 0xaedfe4,
  screen: 0x2e8f86,
  screenLight: 0x7fe0c8,
  beige: 0xd5d1c8,
  beigeDark: 0xaaa497,
  // Card groups, for binders, boxes and boosters.
  poison: 0x8acb9e,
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
export const ROOM_WINDOW = { x: 38, y: 7, width: 26, height: 15 } as const;

/** Sprite pixels on the computer: where its text cursor blinks (roomTouches). */
export const COMPUTER_CURSOR = { x: 33, y: 10, width: 2, height: 2 } as const;

/** Sprite pixels on the card table: where boosters twinkle while some wait to be opened (roomTouches). */
export const TABLE_BOOSTERS = { x: 34, y: 6, width: 16, height: 12 } as const;

/** Sprite pixels on the box shelf (the display cabinet): where RoomScene draws the favourites, three per shelf. */
export const CABINET_CARDS = { width: 6, height: 8, left: 6, step: 10, top: 18, shelfStep: 11, perShelf: 3 } as const;

/** How far the frame reaches outside the room texture, in room pixels (the bottom is deeper, see drawRoomFrame). */
export const FRAME_BAND = 6;

/** The doorway in the frame's bottom edge, in room x. */
const DOOR = { x: 108, width: 40 } as const;

/** The wall strip: plaster down to WALL_LIP, then the wainscot down to the floor. */
const WALL_LIP = 24;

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
 * The frame around the cutaway room (STYLE_GUIDE.md §4), in screen space
 * around a room drawn at `origin` and `scale`, after the target image: a
 * dark outline, orange wood with a little grain (darker along the top,
 * which faces away from the light), a bright lip and a dark inner edge, a
 * deeper front edge, and the doorway with its step in the bottom edge.
 */
export function drawRoomFrame(scene: Phaser.Scene, origin: Point, scale: number, depth: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(depth);
  const s = scale;
  const band = FRAME_BAND;
  const front = 3;
  // Room-pixel rectangle relative to the room's origin, drawn in screen space.
  const px = (x: number, y: number, w: number, h: number, color: number, alpha = 1): void => {
    rect(g, origin.x + x * s, origin.y + y * s, w * s, h * s, color, alpha);
  };
  const W = ROOM.width;
  const H = ROOM.height;
  px(-band + 1, -band + 3, W + band * 2, H + band * 2 + front, 0x000000, 0.3);
  px(-band - 1, -band - 1, W + band * 2 + 2, H + band * 2 + front + 2, P.ink);
  // Wood: sides, bottom and the darker top.
  px(-band, -band, W + band * 2, H + band * 2, P.frame);
  px(-band, -band, W + band * 2, band, P.frameTop);
  // Front face below the bottom edge.
  px(-band, H + band, W + band * 2, front, P.frameOuter);
  // Grain along each side.
  for (let i = 0; i < W + band * 2; i++) {
    if (noise(i, 11) < 0.2) px(-band + i, -band + 2, Math.ceil(noise(i, 12) * 14), 1, P.frameInner, 0.25);
    if (noise(i, 29) < 0.2) px(-band + i, H + 2, Math.ceil(noise(i, 30) * 14), 1, P.frameDark, 0.35);
  }
  for (let j = 0; j < H; j++) {
    if (noise(5, j) < 0.15) px(-band + 2, j, 1, 3, P.frameDark, 0.35);
    if (noise(7, j) < 0.15) px(W + 3, j, 1, 3, P.frameDark, 0.35);
  }
  // Bright lips on the outer edge and around the inside, then the dark inner edge.
  px(-band, -band, W + band * 2, 1, P.frameDark);
  px(-band, H + band - 1, W + band * 2, 1, P.frameLight);
  px(-3, -3, W + 6, 1, P.frameLight, 0.5);
  px(-3, -3, 1, H + 4, P.frameLight);
  px(W + 2, -3, 1, H + 4, P.frameLight);
  px(-3, H + 1, W + 6, 1, P.frameLight);
  px(-2, -2, W + 4, 2, P.frameInner);
  px(-2, -2, 2, H + 3, P.frameInner);
  px(W, -2, 2, H + 3, P.frameInner);
  px(-2, H, W + 4, 1, P.frameInner);
  // The doorway: a gap in the bottom edge with posts and a wooden step.
  px(DOOR.x, H, DOOR.width, band + front, P.floorMid);
  for (let y = H; y < H + band + front; y += 3) {
    px(DOOR.x + 4, y, DOOR.width - 8, 2, P.floorWarm);
    px(DOOR.x + 4, y + 2, DOOR.width - 8, 1, P.floorSeam);
  }
  for (const postX of [DOOR.x, DOOR.x + DOOR.width - 4]) {
    px(postX, H - 1, 4, band + front + 1, P.frame);
    px(postX, H - 1, 4, 1, P.frameLight);
    px(postX, H - 1, 1, band + front + 1, P.frameLight, 0.6);
    px(postX + 3, H - 1, 1, band + front + 1, P.frameDark);
  }
  return g;
}

function paintRoom(g: Graphics): void {
  const light = new LightMap(ROOM.width, ROOM.height);
  paintFloor(g);
  paintWall(g);
  paintWindow(g);
  paintStringLights(g);
  addLight(light);
  addFloorShadows(light);
  light.paint(g);
}

/** A 4×4 ordered-dither threshold for a pixel, in [0, 1). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
function bayer(x: number, y: number): number {
  return ((BAYER[(y % 4) * 4 + (x % 4)] ?? 0) + 0.5) / 16;
}

/**
 * Soft light and shade for the room, worked out per pixel, then drawn as a
 * few alpha levels with ordered dithering between them. That gives smooth
 * gradients (lamp pools, the window's light, shadows that fade out) that
 * still sit on the pixel grid, instead of hard-edged stacked ellipses.
 */
class LightMap {
  private readonly layers = new Map<number, Float32Array>();
  private readonly dark: Float32Array;

  constructor(
    private readonly width: number,
    private readonly height: number,
  ) {
    this.dark = new Float32Array(width * height);
  }

  /** Adds light of `color` falling off from the centre of an ellipse: `strength` at the centre, 0 at the edge. */
  glow(cx: number, cy: number, rx: number, ry: number, color: number, strength: number): void {
    const layer = this.layer(color);
    this.each(cx - rx, cy - ry, rx * 2, ry * 2, (x, y) => {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d < 1) layer[y * this.width + x] = (layer[y * this.width + x] ?? 0) + strength * (1 - d) * (1 - d);
    });
  }

  /** Adds light of `color` from any per-pixel function. */
  light(color: number, area: { x: number; y: number; width: number; height: number }, amount: (x: number, y: number) => number): void {
    const layer = this.layer(color);
    this.each(area.x, area.y, area.width, area.height, (x, y) => {
      layer[y * this.width + x] = (layer[y * this.width + x] ?? 0) + amount(x, y);
    });
  }

  /** Adds shade (ink) from a per-pixel function. */
  shade(area: { x: number; y: number; width: number; height: number }, amount: (x: number, y: number) => number): void {
    this.each(area.x, area.y, area.width, area.height, (x, y) => {
      this.dark[y * this.width + x] = (this.dark[y * this.width + x] ?? 0) + amount(x, y);
    });
  }

  paint(g: Graphics): void {
    this.paintLayer(g, this.dark, P.ink, 0.045, 0.5);
    for (const [color, layer] of this.layers) this.paintLayer(g, layer, color, 0.04, 0.45);
  }

  /** Quantises each pixel to a multiple of `step` (dithered between levels) and draws runs of equal alpha. */
  private paintLayer(g: Graphics, values: Float32Array, color: number, step: number, cap: number): void {
    for (let y = 0; y < this.height; y++) {
      let runStart = 0;
      let runLevel = 0;
      for (let x = 0; x <= this.width; x++) {
        let level = 0;
        if (x < this.width) {
          const v = Math.min(cap, values[y * this.width + x] ?? 0) / step;
          const base = Math.floor(v);
          level = base + (v - base > bayer(x, y) ? 1 : 0);
        }
        if (x === this.width || level !== runLevel) {
          if (runLevel > 0) rect(g, runStart, y, x - runStart, 1, color, runLevel * step);
          runStart = x;
          runLevel = level;
        }
      }
    }
  }

  private layer(color: number): Float32Array {
    let layer = this.layers.get(color);
    if (layer === undefined) {
      layer = new Float32Array(this.width * this.height);
      this.layers.set(color, layer);
    }
    return layer;
  }

  private each(x0: number, y0: number, w: number, h: number, visit: (x: number, y: number) => void): void {
    const left = Math.max(0, Math.floor(x0));
    const top = Math.max(0, Math.floor(y0));
    const right = Math.min(this.width, Math.ceil(x0 + w));
    const bottom = Math.min(this.height, Math.ceil(y0 + h));
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) visit(x, y);
  }
}


/** Plank rows: 5 pixels of board and a 1-pixel seam, as in the target image. */
const PLANK_ROW = 6;

/**
 * Dark reddish planks in staggered rows over the whole floor: long boards
 * in close tones, each with a lit top edge, a shaded bottom edge, faint
 * grain, a dark joint and a lit start.
 */
function paintFloor(g: Graphics): void {
  const { floor } = ROOM;
  rect(g, floor.x, floor.y, floor.width, floor.height, P.floor);
  const lengths = [44, 60, 52, 70, 38, 64, 48, 56] as const;
  const tones = [P.floor, P.floorWarm, P.floorMid, P.floor, P.floorLight, P.floorWarm] as const;
  for (let row = 0, y = floor.y; y < floor.y + floor.height; y += PLANK_ROW, row++) {
    let x = floor.x - Math.floor(noise(row, 3) * 50);
    for (let i = row * 7; x < floor.x + floor.width; i++) {
      const length = pick(lengths, Math.floor(noise(i, row) * lengths.length), 50);
      const tone = pick(tones, Math.floor(noise(row, i) * tones.length), P.floor);
      rect(g, x, y, length, PLANK_ROW - 1, tone);
      rect(g, x, y, length, 1, P.floorHi, 0.45);
      rect(g, x, y + PLANK_ROW - 2, length, 1, P.floorShade, 0.6);
      // Grain: thin broken streaks along the board.
      const grainY = y + 1 + Math.floor(noise(i, 17) * 3);
      for (let gx = x + 3; gx < x + length - 3; gx++) if (noise(gx, grainY + i) < 0.4) rect(g, gx, grainY, 1, 1, P.floorShade, 0.35);
      // Joint: the end of this board dark, the start of the next lit.
      rect(g, x + length - 1, y, 1, PLANK_ROW - 1, P.floorSeam);
      rect(g, x + length, y, 1, PLANK_ROW - 1, P.floorHi, 0.4);
      x += length;
    }
    rect(g, floor.x, y + PLANK_ROW - 1, floor.width, 1, P.floorSeam);
  }
}

/** The wall strip: plaster shaded under the ceiling, a lit lip, and a dark wainscot down to the floor. */
function paintWall(g: Graphics): void {
  const { width, floor } = ROOM;
  rect(g, 0, 0, width, WALL_LIP, P.wallCream);
  // Shade under the ceiling in a few bands, dithered where they meet.
  const bands = [P.wallTop, P.wallDeep, P.wallDeep, P.wallShade] as const;
  bands.forEach((color, i) => { rect(g, 0, i, width, 1, color); });
  for (let x = 0; x < width; x++) if ((x + 0) % 2 === 0) rect(g, x, 4, 1, 1, P.wallShade);
  // Faint plaster texture.
  for (let y = 6; y < WALL_LIP - 1; y += 3) {
    for (let x = (y * 5) % 9; x < width; x += 9) if (noise(x, y) < 0.15) rect(g, x, y, 3 + Math.floor(noise(y, x) * 4), 1, P.wallLight, 0.7);
  }
  rect(g, 0, WALL_LIP - 1, width, 1, P.wallShade);
  // Lip and wainscot.
  rect(g, 0, WALL_LIP, width, 1, P.woodDeep);
  rect(g, 0, WALL_LIP + 1, width, 1, P.lip);
  rect(g, 0, WALL_LIP + 2, width, floor.y - WALL_LIP - 3, P.wainscot);
  for (let x = 20; x < width; x += 32) rect(g, x, WALL_LIP + 2, 1, floor.y - WALL_LIP - 3, P.wainscotLight);
  rect(g, 0, floor.y - 1, width, 1, P.wainscotDark);
}

/** The curtained window at dusk, with a rod, a sill and olive curtains. */
function paintWindow(g: Graphics): void {
  const glass = ROOM_WINDOW;
  const left = glass.x - 2;
  const top = glass.y - 2;
  const w = glass.width + 4;
  const h = glass.height + 4;
  box(g, left, top, w, h, P.woodDark);
  rect(g, left + 1, top + 1, w - 2, 1, P.woodLight);
  const bands = [P.skyTop, P.skyTop, P.skyMid, P.skyMid, P.skyLow, P.skyGlow] as const;
  for (let i = 0; i < glass.height; i++) rect(g, glass.x, glass.y + i, glass.width, 1, pick(bands, Math.floor((i / glass.height) * bands.length), P.skyMid));
  for (let x = 0; x < glass.width; x++) {
    const hill = 2 + Math.round(1.5 * Math.sin(x * 0.45) + Math.sin(x * 0.17 + 2));
    rect(g, glass.x + x, glass.y + glass.height - hill, 1, hill, P.hills);
  }
  for (const [sx, sy] of [[3, 2], [11, 1], [19, 3], [23, 1]] as const) rect(g, glass.x + sx, glass.y + sy, 1, 1, P.highlight, 0.9);
  rect(g, glass.x + Math.floor(glass.width / 2) - 1, glass.y, 2, glass.height, P.woodDark);
  rect(g, glass.x, glass.y + Math.floor(glass.height / 2), glass.width, 1, P.woodDark);
  rect(g, left - 2, top + h - 1, w + 4, 2, P.woodLight);
  rect(g, left - 2, top + h + 1, w + 4, 1, P.woodDeep);
  // Rod and curtains, gathered by tie-backs.
  rect(g, left - 7, top - 2, w + 14, 2, P.woodDeep);
  for (const side of [-1, 1] as const) {
    const cx = side < 0 ? left - 3 : left + w + 3;
    for (let y = top - 1; y < top + h + 3; y++) {
      const pinch = Math.abs(y - (top + h - 5));
      const half = Math.min(5, 2 + Math.floor(pinch / 3));
      rect(g, cx - half - 1, y, half * 2 + 2, 1, P.ink);
      rect(g, cx - half, y, half * 2, 1, P.olive);
      rect(g, cx - half + 1, y, 1, 1, P.oliveLight);
      rect(g, cx + (side < 0 ? 1 : -2), y, 1, 1, P.oliveDark);
    }
    rect(g, cx - 3, top + h - 6, 6, 2, P.oliveLight);
    rect(g, cx - 3, top + h - 4, 6, 1, P.oliveDark);
  }
}

/** Positions of the string lights' bulbs: two loose swags along the top of the wall. */
function stringBulbs(): Point[] {
  const bulbs: Point[] = [];
  for (const [x0, x1] of [[88, 128], [128, 170]] as const) {
    for (let x = x0 + 3; x < x1; x += 7) {
      const t = (x - x0) / (x1 - x0);
      bulbs.push({ x, y: 2 + Math.round(5 * Math.sin(t * Math.PI)) });
    }
  }
  return bulbs;
}

function paintStringLights(g: Graphics): void {
  for (const [x0, x1] of [[88, 128], [128, 170]] as const) {
    for (let x = x0; x <= x1; x++) rect(g, x, 1 + Math.round(5 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI)), 1, 1, P.woodDeep);
  }
  for (const b of stringBulbs()) {
    rect(g, b.x, b.y, 2, 2, P.lampShade);
    rect(g, b.x, b.y, 1, 1, P.highlight);
    rect(g, b.x, b.y + 2, 2, 1, P.lampShadeDark);
  }
}

/** Light sources in room pixels: lanterns on the nightstand, the desk and the low shelf. */
const LANTERNS: readonly (readonly [number, number])[] = [
  [56, 34],
  [130, 30],
  [30, 152],
];

/**
 * Light and shade (STYLE_GUIDE.md §2; light from the top left): the wall
 * darker towards the ceiling and the corners, the floor darker under the
 * back wall and towards the edges, warm pools around the lanterns, the
 * string lights, the window, an amber glow under the collection shelves and
 * the monitor's teal glow.
 */
function addLight(light: LightMap): void {
  const { floor, width } = ROOM;
  light.shade({ x: 0, y: 0, width, height: floor.y }, (x) => Math.max(0, 1 - Math.min(x, width - x) / 50) * 0.12);
  light.shade({ x: 0, y: floor.y, width, height: floor.height }, (x, y) => {
    const fromSide = Math.min(x - floor.x, floor.x + floor.width - x);
    const sides = Math.max(0, 1 - fromSide / 36) * 0.12;
    const wall = Math.max(0, 1 - (y - floor.y) / 10) * 0.3;
    const front = Math.max(0, (y - floor.y - floor.height * 0.7) / (floor.height * 0.3)) * 0.08;
    return sides + wall + front;
  });
  for (const b of stringBulbs()) light.glow(b.x + 1, b.y + 1, 6, 5, P.glow, 0.3);
  for (const [lx, ly] of LANTERNS) {
    light.glow(lx, ly, 22, 16, P.glow, 0.32);
    light.glow(lx, ly + 18, 30, 14, P.glow, 0.2);
  }
  // Amber glow under the collection shelves, spilling onto the floor.
  light.light(P.glow, { x: 146, y: 50, width: 76, height: 14 }, (x, y) => {
    const edge = Math.min(1, (x - 146) / 6, (222 - x) / 6);
    return Math.max(0, edge) * (1 - (y - 50) / 14) ** 2 * 0.4;
  });
  // The monitor's cool glow on the wall behind it.
  light.glow(108, 30, 22, 14, P.screenLight, 0.14);
  // The window glows on the wall and lets a little light onto the floor.
  const glass = ROOM_WINDOW;
  light.glow(glass.x + glass.width / 2, glass.y + glass.height / 2, glass.width / 2 + 14, glass.height / 2 + 10, P.skyGlow, 0.12);
}

/** Soft drop shadows below and to the right of every standing piece (light from the top left), fading out. */
function addFloorShadows(light: LightMap): void {
  for (const piece of FURNITURE) {
    const c = piece.collision;
    if (c === null) continue;
    const bottom = c.y + c.height;
    const right = c.x + c.width;
    light.shade({ x: c.x + 1, y: bottom, width: c.width + 3, height: 5 }, (x, y) => {
      const fade = 1 - (y - bottom) / 5;
      const ends = Math.min(1, (x - c.x) / 3, (right + 3 - x) / 4);
      return 0.4 * fade * fade * Math.max(0, ends);
    });
    light.shade({ x: right, y: c.y + 2, width: 4, height: c.height - 2 }, (x, y) => {
      const fade = 1 - (x - right) / 4;
      const top = Math.min(1, (y - c.y - 2) / 4);
      return 0.3 * fade * fade * top;
    });
  }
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
      blockBoxShelf(g, w, h);
      return;
    case 'desk':
      blockCardTable(g, w, h);
      return;
    case 'stool':
      blockStool(g, w, h);
      return;
    case 'pouf':
      blockPouf(g, w, h);
      return;
    case 'cushion':
      blockCushion(g, w, h);
      return;
    case 'lowShelf':
      blockLowShelf(g, w, h);
      return;
    case 'plant':
    case 'cornerPlant':
    case 'tallPlant':
      blockPlant(g, w, h);
      return;
    case 'hangingPlant':
      blockHangingPlant(g, w, h);
      return;
    case 'rug':
      paintRug(g, w, h);
      return;
    case 'doormat':
      paintDoormat(g, w, h);
      return;
    case 'poster':
    case 'smallPoster':
    case 'picture':
      blockFrame(g, w, h, id === 'poster' ? P.skyLow : id === 'smallPoster' ? P.plant : P.sky);
      return;
    case 'corkBoard':
      blockCorkBoard(g, w, h);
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

/** A glowing lantern, 8×12, at (x, y). */
function lantern(g: Graphics, x: number, y: number): void {
  rect(g, x + 2, y, 4, 1, P.ink);
  box(g, x, y + 1, 8, 11, P.lampShade, P.woodDeep);
  rect(g, x + 1, y + 2, 6, 1, P.woodDark);
  rect(g, x + 2, y + 4, 4, 5, P.highlight);
  rect(g, x + 1, y + 10, 6, 1, P.woodDark);
}

function blockBed(g: Graphics, w: number, h: number): void {
  block(g, 0, 0, w, 14, 6, P.wood);
  block(g, 3, 9, w - 6, h - 16, h - 22, P.linen);
  block(g, 8, 12, w - 16, 12, 8, P.highlight);
  block(g, 3, 32, w - 6, h - 42, h - 48, P.olive);
  for (let y = 38; y < h - 14; y += 8) for (let x = 8; x < w - 8; x += 8) rect(g, x, y, 2, 2, P.oliveLight);
  block(g, 0, h - 10, w, 10, 3, P.wood);
}

function blockNightstand(g: Graphics, w: number, h: number): void {
  lantern(g, 4, 0);
  block(g, 0, 12, w, h - 12, 7, P.wood);
  rect(g, 6, 24, 4, 1, P.coin);
}

function blockComputerDesk(g: Graphics, w: number, h: number): void {
  block(g, 0, 10, w, 26, 18, P.wood);
  block(g, 2, 34, 14, h - 40, 3, P.woodDark);
  block(g, w - 16, 34, 14, h - 40, 3, P.woodDark);
  // Laptop-style monitor with a teal screen (the cursor blinks at COMPUTER_CURSOR).
  box(g, 28, 4, 18, 14, P.ink);
  rect(g, 30, 6, 14, 10, P.screen);
  rect(g, 31, 7, 4, 1, P.screenLight);
  block(g, 26, 17, 22, 5, 3, P.beige);
  // Headphones and a lantern.
  box(g, 8, 6, 8, 10, P.woodDeep);
  rect(g, 10, 8, 4, 6, P.wood);
  lantern(g, 54, 6);
  // Chair pulled up in front.
  block(g, 26, 34, 14, 10, 7, P.olive);
  rect(g, 32, 44, 2, 6, P.ink);
  rect(g, 27, 50, 12, 2, P.ink);
}

function blockBookshelf(g: Graphics, w: number, h: number): void {
  block(g, 0, 6, w, h - 6, 6, P.wood);
  rect(g, 2, 13, w - 4, h - 18, P.woodDeep);
  const colors = [P.oliveDark, P.fabricBlue, P.red, P.olive, P.coin, P.fabricBlue, P.oliveDark, P.red] as const;
  for (const top of [14, 26] as const) {
    colors.forEach((c, i) => { box(g, 3 + i * 4, top, 4, 10, c); });
    rect(g, 2, top + 10, w - 4, 2, P.woodLight);
  }
}

/** The box shelf (the display cabinet): two rows of three card boxes, where the favourites sit, and figurine stands on top. */
function blockBoxShelf(g: Graphics, w: number, h: number): void {
  block(g, 0, 6, w, h - 6, 6, P.wood);
  rect(g, 2, 13, w - 4, h - 18, P.woodDeep);
  const boxColors = [P.oliveDark, P.fabricBlue, P.coin] as const;
  for (let shelf = 0; shelf < 2; shelf++) {
    const top = CABINET_CARDS.top - 2 + shelf * CABINET_CARDS.shelfStep;
    for (let i = 0; i < 3; i++) box(g, CABINET_CARDS.left - 2 + i * CABINET_CARDS.step, top, CABINET_CARDS.width + 4, CABINET_CARDS.height + 2, pick(boxColors, i + shelf, P.olive));
    rect(g, 2, top + CABINET_CARDS.height + 2, w - 4, 1, P.woodLight);
  }
  for (const fx of [6, 17, 28] as const) block(g, fx, 0, 7, 6, 3, P.beigeDark);
}

/** The card table: a bare wooden top on four legs (cards and boosters come with the real sprite). */
function blockCardTable(g: Graphics, w: number, h: number): void {
  block(g, 0, 0, w, h - 6, h - 12, P.woodLight);
  for (let y = 4; y < h - 14; y += 6) rect(g, 2, y, w - 4, 1, P.wood, 0.4);
  for (const lx of [2, w - 6] as const) rect(g, lx, h - 6, 4, 6, P.woodDark);
}

function blockStool(g: Graphics, w: number, h: number): void {
  outlinedEllipse(g, w / 2, 5, w / 2, 5, P.olive);
  rect(g, w / 2 - 1, 3, 2, 2, P.coin);
  rect(g, 3, 10, 2, h - 10, P.woodDark);
  rect(g, w - 5, 10, 2, h - 10, P.woodDark);
}

function blockPouf(g: Graphics, w: number, h: number): void {
  outlinedEllipse(g, w / 2, h / 2 + 1, w / 2, h / 2 - 1, P.oliveDark);
  ellipse(g, w / 2, h / 2 - 2, w / 2 - 3, h / 2 - 5, P.olive);
  rect(g, w / 2 - 1, h / 2 - 3, 2, 2, P.coin);
}

function blockCushion(g: Graphics, w: number, h: number): void {
  box(g, 0, 0, w, h, P.olive, P.oliveDark);
  rect(g, 2, 2, w - 4, h - 4, P.oliveLight, 0.5);
  rect(g, w / 2 - 1, h / 2 - 1, 2, 2, P.oliveDark);
}

function blockLowShelf(g: Graphics, w: number, h: number): void {
  block(g, 0, 16, w, h - 16, 6, P.wood);
  rect(g, 2, 24, w - 4, h - 28, P.woodDeep);
  for (let i = 0; i < 6; i++) box(g, 3 + i * 4, 26, 4, 8, pick([P.oliveDark, P.red, P.fabricBlue, P.coin] as const, i, P.red));
  rect(g, 2, 34, w - 4, 2, P.woodLight);
  outlinedEllipse(g, 9, 10, 7, 7, P.plant);
  for (const [fx, fy] of [[6, 7], [11, 6], [9, 11]] as const) rect(g, fx, fy, 2, 2, P.highlight);
  lantern(g, 20, 6);
}

function blockPlant(g: Graphics, w: number, h: number): void {
  const potHeight = Math.min(12, Math.floor(h / 3));
  outlinedEllipse(g, w / 2, (h - potHeight) / 2 + 1, w / 2, (h - potHeight) / 2 + 1, P.plant);
  ellipse(g, w / 2 - 2, (h - potHeight) / 2 - 1, w / 2 - 4, (h - potHeight) / 2 - 3, P.plantLight);
  block(g, 3, h - potHeight, w - 6, potHeight, 3, P.pot);
}

function blockHangingPlant(g: Graphics, w: number, h: number): void {
  rect(g, w / 2 - 1, 0, 2, 3, P.woodDeep);
  for (let i = 0; i < 6; i++) rect(g, w / 2 - 4 + (i % 2) * 7, 3 + i, 1, 1, P.woodDeep);
  block(g, w / 2 - 5, 9, 10, 7, 3, P.pot);
  outlinedEllipse(g, w / 2, 17, w / 2, 7, P.plant);
  for (const vx of [3, 8, 13] as const) rect(g, vx, 20, 2, h - 20 - (vx % 3) * 3, P.plantDark);
}

function blockFrame(g: Graphics, w: number, h: number, art: number): void {
  box(g, 0, 0, w, h, P.woodDark);
  rect(g, 2, 2, w - 4, h - 4, art);
  rect(g, 2, h - 5, w - 4, 3, shade(art, 0.7));
}

function blockCorkBoard(g: Graphics, w: number, h: number): void {
  box(g, 0, 0, w, h, P.pot, P.woodDark);
  for (const [nx, ny] of [[3, 3], [10, 2], [18, 4], [26, 3], [12, 9], [22, 9]] as const) {
    rect(g, nx, ny, 6, 5, P.linen);
    rect(g, nx + 2, ny, 1, 1, P.red);
  }
}

// Flat floor pieces: finished art.

/** The central rug: an olive border with diamond motifs around a woven cream middle, with fringes. */
function paintRug(g: Graphics, w: number, h: number): void {
  for (let y = 0; y < h; y += 2) {
    rect(g, 0, y, 2, 1, P.linenShade);
    rect(g, w - 2, y, 2, 1, P.linenShade);
  }
  box(g, 2, 0, w - 4, h, P.olive, P.oliveDark);
  rect(g, 5, 3, w - 10, h - 6, P.linen);
  rect(g, 6, 4, w - 12, h - 8, P.olive);
  rect(g, 10, 8, w - 20, h - 16, P.oliveDark);
  rect(g, 11, 9, w - 22, h - 18, P.linen);
  for (let y = 10; y < h - 10; y++) for (let x = 12 + (y % 2); x < w - 12; x += 2) rect(g, x, y, 1, 1, P.linenShade, 0.5);
  const diamond = ['..l..', '.lll.', 'lllll', '.lll.', '..l..'];
  for (const dx of [w / 2 - 2, w / 2 - 12, w / 2 + 8]) {
    rows(g, Math.round(dx), 2, diamond.slice(1, 4), { l: P.linen });
    rows(g, Math.round(dx), h - 5, diamond.slice(1, 4), { l: P.linen });
  }
  for (const dy of [h / 2 - 2, h / 2 - 12, h / 2 + 8]) {
    rows(g, 3, Math.round(dy), diamond, { l: P.linen });
    rows(g, w - 8, Math.round(dy), diamond, { l: P.linen });
  }
}

/** The doormat inside the doorway: olive with a row of cream diamonds. */
function paintDoormat(g: Graphics, w: number, h: number): void {
  box(g, 0, 0, w, h, P.olive, P.oliveDark);
  rect(g, 2, 2, w - 4, h - 4, P.oliveDark);
  rect(g, 3, 3, w - 6, h - 6, P.olive);
  rows(g, Math.floor(w / 2) - 8, Math.floor(h / 2) - 1, ['.l...l...l.', 'lll.lll.lll', '.l...l...l.'], { l: P.coin });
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
