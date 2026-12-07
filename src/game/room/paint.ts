import type Phaser from 'phaser';
import { ROOM_PALETTE } from './palette';

/** Small pixel-drawing helpers for the room's code art and light: whole-pixel rectangles, rows and ellipses. */

const P = ROOM_PALETTE;

export type Graphics = Phaser.GameObjects.Graphics;
export type Paint = (g: Graphics) => void;

export function draw(scene: Phaser.Scene, key: string, width: number, height: number, paint: Paint): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  paint(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

export function rect(g: Graphics, x: number, y: number, w: number, h: number, color: number, alpha = 1): void {
  g.fillStyle(color, alpha);
  g.fillRect(x, y, w, h);
}

/** A filled box with a 1-pixel outline (ink unless given). */
export function box(g: Graphics, x: number, y: number, w: number, h: number, fill: number, outline: number = P.ink): void {
  rect(g, x, y, w, h, outline);
  rect(g, x + 1, y + 1, w - 2, h - 2, fill);
}

/** Pixel rows: each character is a colour from `colors`; anything else is left empty. */
export function rows(g: Graphics, x: number, y: number, art: readonly string[], colors: Readonly<Record<string, number>>): void {
  art.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const color = colors[row.charAt(dx)];
      if (color !== undefined) rect(g, x + dx, y + dy, 1, 1, color);
    }
  });
}

/** A filled ellipse made of whole-pixel rows, centred on (cx, cy). */
export function ellipse(g: Graphics, cx: number, cy: number, rx: number, ry: number, color: number, alpha = 1): void {
  for (let y = -ry; y < ry; y++) {
    const t = (y + 0.5) / ry;
    const half = Math.round(rx * Math.sqrt(1 - t * t));
    if (half > 0) rect(g, cx - half, cy + y, half * 2, 1, color, alpha);
  }
}

/** An ellipse with a 1-pixel ink outline. */
export function outlinedEllipse(g: Graphics, cx: number, cy: number, rx: number, ry: number, fill: number): void {
  ellipse(g, cx, cy, rx, ry, P.ink);
  ellipse(g, cx, cy, rx - 1, ry - 1, fill);
}


export function pick<T>(list: readonly T[], index: number, fallback: T): T {
  return list[((index % list.length) + list.length) % list.length] ?? fallback;
}

/** A colour with each channel multiplied by `factor` (below 1 darkens). */
export function shade(color: number, factor: number): number {
  const channel = (shift: number): number => Math.min(255, Math.round(((color >> shift) & 0xff) * factor)) << shift;
  return channel(16) | channel(8) | channel(0);
}
