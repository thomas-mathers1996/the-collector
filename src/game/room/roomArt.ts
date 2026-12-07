import type Phaser from 'phaser';
import { FURNITURE_DEFS } from '../../content/furniture';
import { ROOM, type Facing, type Furniture, type FurnitureId, type Point, type ResolvedRoom } from '../../world';
import { TEXTURE_KEYS } from '../scenes/keys';

/**
 * The bedroom's art, drawn in code at room-pixel size and shown at ×3 with
 * nearest-neighbour scaling (STYLE_GUIDE.md §4, docs/ROOM_ART_PLAN.md).
 *
 * The room is an **empty shell** with every piece of furniture and decor
 * on top as its own sprite. The shell (floor, wall strip, frame and doorway)
 * is Tom's empty-room image, turned into clean pixel art by
 * `npm run art:shell` (`src/game/room/shell/room-shell.png`, loaded at
 * boot); this file adds what lies over it: the string lights, light and
 * shade, and the blockouts. The window is a wall piece drawn here after
 * Tom's window image. The colours below were sampled from the dark-plank
 * target (`art/room/target-dark-plank.png`) and Tom's images.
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
  // The rug and doormat, after Tom's target image: a tan weave in an olive-brown border.
  rugTan: 0xdfa155,
  rugTanLight: 0xeab063,
  rugTanShade: 0xc98d45,
  rugBorder: 0x7f6420,
  rugBorderLight: 0x9a7a2c,
  rugBorderDark: 0x5c4618,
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


/** Room pixels: the window's glass, from where the window hangs (its sprite has the glass 5 pixels in and 6 down); dust drifts in its light (roomTouches). */
export function windowGlassAt(sprite: Point): { x: number; y: number; width: number; height: number } {
  return { x: sprite.x + 5, y: sprite.y + 6, width: 30, height: 12 };
}

/** Sprite pixels on the computer: where its text cursor blinks (roomTouches). */
export const COMPUTER_CURSOR = { x: 33, y: 10, width: 2, height: 2 } as const;

/** Sprite pixels on the card table: where boosters twinkle while some wait to be opened (roomTouches). */
export const TABLE_BOOSTERS = { x: 34, y: 6, width: 16, height: 12 } as const;

/** Sprite pixels on the box shelf (the display cabinet): where RoomScene draws the favourites, three per shelf. */
export const CABINET_CARDS = { width: 6, height: 8, left: 5, step: 11, top: 21, shelfStep: 10, perShelf: 3 } as const;

/** How far the shell image reaches outside the room on each side, in room pixels: the frame, deeper at the bottom for the doorway. */
export const SHELL_INSET = { left: 6, top: 8, right: 6, bottom: 11 } as const;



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


function pick<T>(list: readonly T[], index: number, fallback: T): T {
  return list[((index % list.length) + list.length) % list.length] ?? fallback;
}

/** A colour with each channel multiplied by `factor` (below 1 darkens). */
function shade(color: number, factor: number): number {
  const channel = (shift: number): number => Math.min(255, Math.round(((color >> shift) & 0xff) * factor)) << shift;
  return channel(16) | channel(8) | channel(0);
}

export function makeRoomTextures(scene: Phaser.Scene): void {
  for (const def of FURNITURE_DEFS) {
    draw(scene, TEXTURE_KEYS.furniture(def.id), def.sprite.width, def.sprite.height, (g) => {
      paintFurniture(g, def.id, def.sprite.width, def.sprite.height);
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
 * The shell (Tom's empty room, `room-shell.png`) with its frame, behind a
 * room drawn at `origin` and `scale`, over a soft shadow. The room's own
 * texture (lights and shadows) goes on top of it.
 */
export function drawRoomFrame(scene: Phaser.Scene, origin: Point, scale: number, depth: number): Phaser.GameObjects.Container {
  const left = origin.x - SHELL_INSET.left * scale;
  const top = origin.y - SHELL_INSET.top * scale;
  const width = (ROOM.width + SHELL_INSET.left + SHELL_INSET.right) * scale;
  const height = (ROOM.height + SHELL_INSET.top + SHELL_INSET.bottom) * scale;
  const shadow = scene.add.rectangle(left + 2 * scale, top + 3 * scale, width, height, 0x000000, 0.3).setOrigin(0, 0);
  const shell = scene.add.image(left, top, TEXTURE_KEYS.roomShell).setOrigin(0, 0).setScale(scale);
  return scene.add.container(0, 0, [shadow, shell]).setDepth(depth);
}

/** The room-light textures made so far, newest last (a few are kept, so going back and forth while decorating is instant). */
const lightKeys: string[] = [];
const LIGHT_KEYS_KEPT = 6;

/**
 * The texture over the shell for one arrangement of the room (decorating,
 * docs/ROOM_PLACEMENT_PLAN.md §8): the string lights, which never move, and
 * the light and shade of every piece where it stands now: its soft drop
 * shadow and its lamps. `hidden` leaves a piece out (the one being carried).
 * Textures are cached by arrangement; returns the key.
 */
export function roomLightTexture(scene: Phaser.Scene, room: ResolvedRoom, hidden: number | null = null): string {
  const pieces = room.pieces.filter((p) => p.uid !== hidden);
  const key = `${TEXTURE_KEYS.roomBase}:${pieces.map((p) => `${p.id}@${String(p.footprint.x)},${String(p.footprint.y)}`).join(';')}`;
  if (scene.textures.exists(key)) return key;
  draw(scene, key, ROOM.width, ROOM.height, (g) => {
    const light = new LightMap(ROOM.width, ROOM.height);
    paintStringLights(g);
    addVignette(light);
    addLight(light, pieces);
    addFloorShadows(light, pieces);
    light.paint(g);
  });
  lightKeys.push(key);
  while (lightKeys.length > LIGHT_KEYS_KEPT) {
    const old = lightKeys.shift();
    if (old !== undefined) scene.textures.remove(old);
  }
  return key;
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
    for (const [color, layer] of this.layers) this.paintLayer(g, layer, color, 0.04, 0.6);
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


/**
 * The window on the back wall, after Tom's window image: a wooden frame with
 * a deep top rail and sill, two panes of dusk sky (deep purple fading to
 * pink and orange at the horizon) over a purple mountain range.
 */
function paintWindow(g: Graphics, w: number, h: number): void {
  const sky = [0x594992, 0x5d468c, 0x6b478c, 0x8a4e87, 0xad5480, 0xce5d6c, 0xe86c57] as const;
  const glass = { top: 6, height: 12 };
  for (const [x0, x1] of [[5, 19], [22, 35]] as const) {
    for (let i = 0; i < glass.height; i++) rect(g, x0, glass.top + i, x1 - x0, 1, pick(sky, i, P.skyMid));
    // Mountains: two ridges, the far one lighter.
    for (let x = x0; x < x1; x++) {
      const far = 5 + Math.round(1.6 * Math.sin(x * 0.55) + Math.sin(x * 0.23 + 1));
      const near = 3 + Math.round(1.2 * Math.sin(x * 0.4 + 2) + 0.8 * Math.sin(x * 0.9));
      rect(g, x, glass.top + glass.height - far, 1, far, 0x674189);
      rect(g, x, glass.top + glass.height - near, 1, near, 0x503c6c);
    }
    rect(g, x0 + 1, glass.top + 1, 1, 1, P.highlight, 0.8);
  }
  // Glints of sun on the ridges.
  rect(g, 16, glass.top + 7, 3, 1, 0xfdbc51);
  rect(g, 22, glass.top + 7, 3, 1, 0xfdbc51);
  // Frame: posts, the mullion, the top rail and the sill, each with a lit lip.
  for (const [x, width] of [[1, 4], [19, 3], [35, 4]] as const) {
    rect(g, x, 4, width, h - 9, 0x893e21);
    rect(g, x, 4, 1, h - 9, 0xbb571f);
  }
  rect(g, 4, glass.top - 1, w - 8, 1, 0x0d0503, 0.6);
  for (const [y, height] of [[0, 5], [h - 6, 5]] as const) {
    box(g, 0, y, w, height, 0x893e21, P.ink);
    rect(g, 1, y + 1, w - 2, 1, 0xdf7221);
    rect(g, 1, y + height - 2, w - 2, 1, 0x6c2f1f);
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

/** A light on a piece, relative to its sprite: a warm lantern, the amber strip under a shelf, a screen's glow or a window's. */
type PieceLight =
  | { kind: 'lantern'; x: number; y: number }
  | { kind: 'shelfGlow' }
  | { kind: 'screen'; x: number; y: number }
  | { kind: 'window' };

/** Where each piece's lights sit on its sprite, so they move with it (docs/ROOM_PLACEMENT_PLAN.md §8). */
const PIECE_LIGHTS: Partial<Record<FurnitureId, readonly PieceLight[]>> = {
  nightstand: [{ kind: 'lantern', x: 10, y: 4 }],
  computer: [
    { kind: 'lantern', x: 53, y: 16 },
    { kind: 'screen', x: 31, y: 13 },
  ],
  lowShelf: [{ kind: 'lantern', x: 24, y: 17 }],
  bookshelf: [{ kind: 'shelfGlow' }],
  cabinet: [{ kind: 'shelfGlow' }],
  window: [{ kind: 'window' }],
};

/**
 * Light over the shell (STYLE_GUIDE.md §2; the shell image has its own
 * shading): the string lights, then each piece's own lights: warm pools
 * around the lanterns, an amber glow under the collection shelves, the
 * monitor's teal glow and the window's.
 */
function addLight(light: LightMap, pieces: readonly Furniture[]): void {
  for (const b of stringBulbs()) light.glow(b.x + 1, b.y + 1, 6, 5, P.glow, 0.3);
  for (const piece of pieces) {
    const { x: sx, y: sy, width } = piece.sprite;
    for (const spec of PIECE_LIGHTS[piece.id] ?? []) {
      switch (spec.kind) {
        case 'lantern':
          light.glow(sx + spec.x, sy + spec.y, 30, 22, P.glow, 0.55);
          light.glow(sx + spec.x, sy + spec.y + 20, 42, 22, P.glow, 0.32);
          break;
        case 'shelfGlow': {
          // Amber glow under the shelf, spilling onto the floor.
          const left = sx + 2;
          const right = sx + width - 2;
          const top = sy + 41;
          light.light(P.glow, { x: left, y: top, width: right - left, height: 20 }, (x, y) => {
            const edge = Math.min(1, (x - left) / 6, (right - x) / 6);
            return Math.max(0, edge) * (1 - (y - top) / 20) ** 2 * 0.55;
          });
          break;
        }
        case 'screen':
          light.glow(sx + spec.x, sy + spec.y, 22, 14, P.screenLight, 0.14);
          break;
        case 'window': {
          const glass = windowGlassAt(piece.sprite);
          light.glow(glass.x + glass.width / 2, glass.y + glass.height / 2, glass.width / 2 + 14, glass.height / 2 + 10, P.skyGlow, 0.12);
          break;
        }
        default: {
          const unknown: never = spec;
          throw new Error(`Unknown light ${JSON.stringify(unknown)}`);
        }
      }
    }
  }
}

/**
 * The room's corners and edges in a soft dusk (Tom's target image is darker
 * away from the middle), so the lamp pools read; the middle stays clear.
 */
function addVignette(light: LightMap): void {
  const cx = ROOM.width / 2;
  const cy = ROOM.height * 0.55;
  light.shade({ x: 0, y: 0, width: ROOM.width, height: ROOM.height }, (x, y) => {
    const dx = (x + 0.5 - cx) / (ROOM.width * 0.62);
    const dy = (y + 0.5 - cy) / (ROOM.height * 0.62);
    const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
    return 0.04 + 0.26 * d * d * d;
  });
}

/** Soft drop shadows below and to the right of every standing piece (light from the top left), fading out. */
function addFloorShadows(light: LightMap, pieces: readonly Furniture[]): void {
  for (const piece of pieces) {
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
    case 'window':
      paintWindow(g, w, h);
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

/** The central rug (Tom's target image): an olive-brown border with tan diamond motifs and a tan line around a woven tan middle, with fringes. */
function paintRug(g: Graphics, w: number, h: number): void {
  for (let y = 0; y < h; y += 2) {
    rect(g, 0, y, 2, 1, P.rugTanLight);
    rect(g, 0, y + 1, 1, 1, P.rugTanShade);
    rect(g, w - 2, y, 2, 1, P.rugTanLight);
    rect(g, w - 1, y + 1, 1, 1, P.rugTanShade);
  }
  box(g, 2, 0, w - 4, h, P.rugBorder, P.rugBorderDark);
  rect(g, 3, 1, w - 6, 1, P.rugBorderLight);
  rect(g, 7, 5, w - 14, h - 10, P.rugTan);
  rect(g, 8, 6, w - 16, h - 12, P.rugBorder);
  rect(g, 10, 8, w - 20, h - 16, P.rugBorderDark);
  rect(g, 11, 9, w - 22, h - 18, P.rugTan);
  for (let y = 10; y < h - 10; y++) {
    for (let x = 12 + (y % 2); x < w - 12; x += 2) rect(g, x, y, 1, 1, y % 4 < 2 ? P.rugTanShade : P.rugTanLight, 0.6);
  }
  const diamond = ['..l..', '.lll.', 'lllll', '.lll.', '..l..'];
  for (const dx of [w / 2 - 2, w / 2 - 12, w / 2 + 8]) {
    rows(g, Math.round(dx), 1, diamond.slice(1, 4), { l: P.rugTan });
    rows(g, Math.round(dx), h - 4, diamond.slice(1, 4), { l: P.rugTan });
  }
  for (const dy of [h / 2 - 2, h / 2 - 12, h / 2 + 8]) {
    rows(g, 3, Math.round(dy), diamond.slice(0, 5).map((r) => r.slice(1, 4)), { l: P.rugTan });
    rows(g, w - 6, Math.round(dy), diamond.slice(0, 5).map((r) => r.slice(1, 4)), { l: P.rugTan });
  }
  for (const [cx, cy] of [[4, 2], [w - 7, 2], [4, h - 5], [w - 7, h - 5]] as const) rows(g, cx, cy, ['.l.', 'lll', '.l.'], { l: P.rugTanLight });
}

/** The doormat inside the doorway: olive-brown with a row of gold diamonds, like the rug. */
function paintDoormat(g: Graphics, w: number, h: number): void {
  box(g, 0, 0, w, h, P.rugBorder, P.rugBorderDark);
  rect(g, 1, 1, w - 2, 1, P.rugBorderLight);
  rect(g, 2, 2, w - 4, h - 4, P.rugTanShade);
  rect(g, 3, 3, w - 6, h - 6, P.rugBorder);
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
