/**
 * Small PNG and colour helpers for the art scripts (art/README.md). Node only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

export type Rgb = readonly [number, number, number];

export interface Image {
  readonly width: number;
  readonly height: number;
  /** RGBA, row by row. */
  readonly data: Uint8Array;
}

export function readImage(file: string): Image {
  const png = PNG.sync.read(fs.readFileSync(file));
  return { width: png.width, height: png.height, data: new Uint8Array(png.data) };
}

export function writeImage(file: string, image: Image): void {
  const png = new PNG({ width: image.width, height: image.height });
  png.data = Buffer.from(image.data);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, PNG.sync.write(png));
}

export function blank(width: number, height: number, fill: readonly [number, number, number, number] = [0, 0, 0, 0]): Image {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set(fill, i);
  return { width, height, data };
}

export function alphaAt(image: Image, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return 0;
  return image.data[(y * image.width + x) * 4 + 3] ?? 0;
}

export function rgbAt(image: Image, x: number, y: number): Rgb {
  const i = (y * image.width + x) * 4;
  return [image.data[i] ?? 0, image.data[i + 1] ?? 0, image.data[i + 2] ?? 0];
}

export function toHex(rgb: Rgb): string {
  return `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

export function fromHex(hex: string): Rgb {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Straight-line distance in RGB (0 to about 441). */
export function distance(a: Rgb, b: Rgb): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function nearest(colour: Rgb, palette: readonly Rgb[]): { colour: Rgb; distance: number } {
  let best: Rgb = palette[0] ?? colour;
  let bestDistance = Infinity;
  for (const p of palette) {
    const d = distance(colour, p);
    if (d < bestDistance) {
      best = p;
      bestDistance = d;
    }
  }
  return { colour: best, distance: bestDistance };
}

/** Opaque colours and how many pixels use each. */
export function colourCounts(image: Image): Map<string, number> {
  const counts = new Map<string, number>();
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (alphaAt(image, x, y) === 0) continue;
      const hex = toHex(rgbAt(image, x, y));
      counts.set(hex, (counts.get(hex) ?? 0) + 1);
    }
  }
  return counts;
}

/** Copies `src` into `dst` at (dx, dy), `scale` screen pixels per pixel, skipping transparent pixels. */
export function blit(dst: Image, src: Image, dx: number, dy: number, scale = 1): void {
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const si = (y * src.width + x) * 4;
      if ((src.data[si + 3] ?? 0) === 0) continue;
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          const tx = dx + x * scale + sx;
          const ty = dy + y * scale + sy;
          if (tx < 0 || ty < 0 || tx >= dst.width || ty >= dst.height) continue;
          dst.data.set(src.data.subarray(si, si + 4), (ty * dst.width + tx) * 4);
        }
      }
    }
  }
}

/** Cuts a rectangle out of an image. */
export function crop(image: Image, x0: number, y0: number, width: number, height: number): Image {
  const out = blank(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = x0 + x;
      const sy = y0 + y;
      if (sx < 0 || sy < 0 || sx >= image.width || sy >= image.height) continue;
      const si = (sy * image.width + sx) * 4;
      out.data.set(image.data.subarray(si, si + 4), (y * width + x) * 4);
    }
  }
  return out;
}

/**
 * Reduces weighted colours to `k` with k-means, starting from the most used
 * ones spread apart. Deterministic: no randomness.
 */
export function kMeans(weighted: ReadonlyMap<string, number>, k: number, rounds = 20): Rgb[] {
  const points = [...weighted].map(([hex, weight]) => ({ rgb: fromHex(hex), weight })).sort((a, b) => b.weight - a.weight);
  const centres: Rgb[] = [];
  for (const p of points) {
    if (centres.length >= k) break;
    if (centres.every((c) => distance(c, p.rgb) > 24)) centres.push(p.rgb);
  }
  for (let round = 0; round < rounds; round++) {
    const sums = centres.map(() => ({ r: 0, g: 0, b: 0, w: 0 }));
    for (const p of points) {
      let best = 0;
      let bestDistance = Infinity;
      centres.forEach((c, i) => {
        const d = distance(c, p.rgb);
        if (d < bestDistance) {
          best = i;
          bestDistance = d;
        }
      });
      const s = sums[best];
      if (s === undefined) continue;
      s.r += p.rgb[0] * p.weight;
      s.g += p.rgb[1] * p.weight;
      s.b += p.rgb[2] * p.weight;
      s.w += p.weight;
    }
    sums.forEach((s, i) => {
      if (s.w > 0) centres[i] = [Math.round(s.r / s.w), Math.round(s.g / s.w), Math.round(s.b / s.w)];
    });
  }
  return centres;
}
