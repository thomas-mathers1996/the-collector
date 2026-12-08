import type Phaser from 'phaser';
import { furnitureDef } from '../../content/furniture';
import { ROOM, type Furniture, type Point, type ResolvedRoom } from '../../world';
import { TEXTURE_KEYS } from '../scenes/keys';
import { draw, rect, type Graphics } from './paint';
import { ROOM_PALETTE } from './palette';
import { windowGlassAt } from './roomArt';

/**
 * The room's light and shade over the shell (STYLE_GUIDE.md §2,
 * docs/ROOM_PLACEMENT_PLAN.md §8): string lights, a soft vignette, each
 * piece's own lights (its `lights` in the furniture data) and its drop
 * shadow, worked out per pixel and drawn as a few dithered alpha levels.
 */

const P = ROOM_PALETTE;

/** The room-light textures made so far, newest last (a few are kept, so going back and forth while decorating is instant). */
const lightKeys: string[] = [];
const LIGHT_KEYS_KEPT = 6;

/**
 * The texture over the shell for one arrangement of the room (decorating,
 * docs/ROOM_PLACEMENT_PLAN.md §8): the string lights, which never move, and
 * the light and shade of every piece where it stands now: its soft drop
 * shadow and its lamps. `hidden` leaves pieces out (the one being carried and what stands on it).
 * Textures are cached by arrangement; returns the key.
 */
export function roomLightTexture(scene: Phaser.Scene, room: ResolvedRoom, hidden: readonly number[] = []): string {
  const pieces = room.pieces.filter((p) => !hidden.includes(p.uid));
  const key = `${TEXTURE_KEYS.roomBase}:${pieces.map((p) => `${p.id}@${String(p.footprint.x)},${String(p.footprint.y)},${p.turn}`).join(';')}`;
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
    // Lights are placed on the down-facing sprite; a turned piece casts none until its turned views get their own.
    for (const spec of piece.turn === 'down' ? (furnitureDef(piece.id).lights ?? []) : []) {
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
