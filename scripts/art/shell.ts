/**
 * Turns Tom's empty-room images into the room's pixel-art shell
 * (docs/ROOM_ART_PLAN.md §4, 2026-12-06).
 *
 * The images are AI "pixel art" at about 5.4×5.1 screen pixels per pixel,
 * with a frame around a room whose inside is not exactly 4:3. Each image is
 * cut into cells so the room's inside maps to exactly 256×192 room pixels
 * (cells are 5% wider than tall, too little to see), the frame keeps a few
 * cells on each side, and each cell takes its most common colour (a dark
 * colour covering a fifth of the cell wins, so seams and outlines survive).
 * Then both images share one palette.
 *
 * Writes:
 * - `src/game/room/shell/room-shell.png`: the plain room with its frame;
 * (The window is too small to snap cleanly, so it is drawn in code after the
 * window image: `paintWindow` in src/game/room/roomArt.ts.)
 * - `art/room/shell/compare.png`: the window image and the result at ×3.
 *
 * Usage: npm run art:shell -- <plain.png> <window.png>
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

type Rgb = [number, number, number];

/** The room's inside in the source images (image pixels), measured on 2026-12-06. */
const INSIDE = { x: 32, y: 41, width: 1384, height: 988 };
/** Room pixels, and the frame cells kept around them. */
const ROOM = { width: 256, height: 192 };
const INSET = { left: 6, top: 8, right: 6, bottom: 11 };
const COLOURS = 40;

const [plainPath, windowPath] = process.argv.slice(2);
if (plainPath === undefined || windowPath === undefined) {
  console.error('Usage: npm run art:shell -- <plain.png> <window.png>');
  process.exit(1);
}

const cellW = INSIDE.width / ROOM.width;
const cellH = INSIDE.height / ROOM.height;
const cols = ROOM.width + INSET.left + INSET.right;
const rows = ROOM.height + INSET.top + INSET.bottom;
const x0 = INSIDE.x - INSET.left * cellW;
const y0 = INSIDE.y - INSET.top * cellH;

const luma = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

function cells(file: string): Rgb[] {
  const img = PNG.sync.read(fs.readFileSync(file));
  const out: Rgb[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const buckets = new Map<number, { n: number; sum: Rgb }>();
      let total = 0;
      for (let y = Math.ceil(y0 + r * cellH); y < y0 + (r + 1) * cellH; y++) {
        for (let x = Math.ceil(x0 + c * cellW); x < x0 + (c + 1) * cellW; x++) {
          if (x < 0 || y < 0 || x >= img.width || y >= img.height) continue;
          const i = (y * img.width + x) * 4;
          const px: Rgb = [img.data[i] ?? 0, img.data[i + 1] ?? 0, img.data[i + 2] ?? 0];
          const key = ((px[0] >> 4) << 8) | ((px[1] >> 4) << 4) | (px[2] >> 4);
          const b = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] };
          b.n++;
          b.sum = [b.sum[0] + px[0], b.sum[1] + px[1], b.sum[2] + px[2]];
          buckets.set(key, b);
          total++;
        }
      }
      const mean = (b: { n: number; sum: Rgb }): Rgb => [b.sum[0] / b.n, b.sum[1] / b.n, b.sum[2] / b.n];
      let top = { n: 0, sum: [0, 0, 0] as Rgb };
      for (const b of buckets.values()) if (b.n > top.n) top = b;
      let dark = top;
      for (const b of buckets.values()) if (b.n >= total * 0.2 && luma(mean(b)) < luma(mean(dark))) dark = b;
      if (top.n > 0 && dark !== top && luma(mean(dark)) < luma(mean(top)) - 30) top = dark;
      out.push(top.n === 0 ? [0, 0, 0] : (mean(top).map(Math.round) as Rgb));
    }
  }
  return out;
}

function nearest(p: Rgb, palette: Rgb[]): Rgb {
  let best = palette[0] ?? p;
  let bestD = Infinity;
  for (const c of palette) {
    const d = (p[0] - c[0]) ** 2 * 0.3 + (p[1] - c[1]) ** 2 * 0.59 + (p[2] - c[2]) ** 2 * 0.11;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

/** k-means in RGB, seeded with the most common colours. */
function palette(points: Rgb[], k: number): Rgb[] {
  const counts = new Map<string, { n: number; c: Rgb }>();
  for (const p of points) {
    const key = p.map((v) => v >> 3).join(',');
    const e = counts.get(key) ?? { n: 0, c: p };
    e.n++;
    counts.set(key, e);
  }
  let centres = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, k).map((e) => e.c);
  for (let iter = 0; iter < 15; iter++) {
    const sums = new Map<Rgb, { n: number; s: Rgb }>(centres.map((c) => [c, { n: 0, s: [0, 0, 0] }]));
    for (const p of points) {
      const s = sums.get(nearest(p, centres));
      if (s === undefined) continue;
      s.n++;
      s.s = [s.s[0] + p[0], s.s[1] + p[1], s.s[2] + p[2]];
    }
    centres = [...sums.entries()].map(([c, s]) => (s.n === 0 ? c : (s.s.map((v) => Math.round(v / s.n)) as Rgb)));
  }
  return centres;
}

function write(file: string, w: number, h: number, pixel: (x: number, y: number) => Rgb | null): void {
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = pixel(x, y);
      const i = (y * w + x) * 4;
      out.data[i] = p?.[0] ?? 0;
      out.data[i + 1] = p?.[1] ?? 0;
      out.data[i + 2] = p?.[2] ?? 0;
      out.data[i + 3] = p === null ? 0 : 255;
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, PNG.sync.write(out));
}

const plainRaw = cells(plainPath);
const windowRaw = cells(windowPath);
const pal = palette([...plainRaw, ...windowRaw], COLOURS);
const plain = plainRaw.map((c) => nearest(c, pal));
const win = windowRaw.map((c) => nearest(c, pal));
const at = (img: Rgb[], x: number, y: number): Rgb => img[y * cols + x] ?? [0, 0, 0];

write('art/room/shell/compare.png', cols * 3, rows * 3, (x, y) => at(win, Math.floor(x / 3), Math.floor(y / 3)));

// ---------------------------------------------------------------------------
// Rebuilding. Snapping alone breaks the planks' thin seams (a 5.1-pixel cell
// sometimes misses a 2-pixel line), so the shell is rebuilt from what the
// source shows: the frame and wall from their colour profiles, the planks
// row by row from the source's own joints and board tones, and only the
// doorway copied from the snapped cells.

const src = PNG.sync.read(fs.readFileSync(plainPath));
const px = (x: number, y: number): Rgb => {
  const i = (Math.min(src.height - 1, Math.max(0, y)) * src.width + Math.min(src.width - 1, Math.max(0, x))) * 4;
  return [src.data[i] ?? 0, src.data[i + 1] ?? 0, src.data[i + 2] ?? 0];
};
const key = (c: Rgb): string => c.join(',');

/** The most common snapped colour along a line of cells. */
function mode(colours: Rgb[]): Rgb {
  const n = new Map<string, { c: Rgb; n: number }>();
  for (const c of colours) {
    const e = n.get(key(c)) ?? { c, n: 0 };
    e.n++;
    n.set(key(c), e);
  }
  return [...n.values()].sort((a, b) => b.n - a.n)[0]?.c ?? [0, 0, 0];
}
const range = (a: number, b: number): number[] => Array.from({ length: b - a }, (_, i) => a + i);

const WALL = 32;
const top = range(0, INSET.top + WALL).map((y) => mode(range(INSET.left + 4, cols - INSET.right - 4).map((x) => at(plain, x, y))));
const bottomStart = INSET.top + ROOM.height;
const doorCols = (x: number): boolean => x >= INSET.left + 106 && x < INSET.left + 150;
const bottom = range(bottomStart, rows).map((y) => mode(range(INSET.left, cols - INSET.right).filter((x) => !doorCols(x)).map((x) => at(plain, x, y))));
const left = range(0, INSET.left).map((x) => mode(range(INSET.top + 40, bottomStart - 10).map((y) => at(plain, x, y))));
const right = range(0, INSET.right).map((d) => mode(range(INSET.top + 40, bottomStart - 10).map((y) => at(plain, cols - 1 - d, y))));

// Planks: the source's rows (seams found from its darkest lines), each split at its joints.
const FLOOR_TOP_SRC = 200;
/** The source's plank seams (image y), found from its darkest rows on 2026-12-06. */
const SEAMS_SRC = [200, 231, 261, 289, 318, 346, 375, 404, 432, 460, 489, 517, 545, 574, 603, 631, 660, 688, 718, 748, 779, 809, 840, 870, 900, 930, 960, 990, 1018, 1031];
const PLANK = 6;
const BOARD = [-12, -5, -1, 2, 7] as const; // lightness offsets down a board: darker top, lit bottom edge
const SEAM: Rgb = [90, 37, 19];
const scaleX = (x: number): number => Math.round((x - INSIDE.x) / cellW);
const floor = new Map<number, Rgb>();
const shade = (c: Rgb, d: number): Rgb => c.map((v, i) => Math.max(0, Math.min(255, Math.round(v + d * (i === 0 ? 1 : i === 1 ? 0.45 : 0.15))))) as Rgb;
for (let row = 0; row * PLANK < ROOM.height - WALL; row++) {
  const sy0 = SEAMS_SRC[row] ?? FLOOR_TOP_SRC;
  const midY = Math.round((sy0 + (SEAMS_SRC[row + 1] ?? sy0 + 28)) / 2);
  // Joints: columns along the board's middle much darker than their neighbours.
  const dark = (x: number): number => {
    let s = 0;
    for (let y = midY - 7; y <= midY + 7; y++) s += luma(px(x, y));
    return s / 15;
  };
  const joints: number[] = [];
  for (let x = INSIDE.x + 3; x < INSIDE.x + INSIDE.width - 3; x++) {
    const d = dark(x);
    if (d < dark(x - 3) - 7 && d < dark(x + 3) - 7 && d <= dark(x - 1) && d <= dark(x + 1)) {
      const rx = scaleX(x);
      if (joints.every((j) => Math.abs(j - rx) > 3)) joints.push(rx);
    }
  }
  const edges = [0, ...joints.filter((j) => j > 1 && j < ROOM.width - 1), ROOM.width];
  for (let b = 0; b < edges.length - 1; b++) {
    const xa = edges[b] ?? 0;
    const xb = edges[b + 1] ?? ROOM.width;
    // The board's own tone: the mean of its middle in the source.
    const sum: Rgb = [0, 0, 0];
    let n = 0;
    for (let sx = Math.round(INSIDE.x + (xa + 1) * cellW); sx < INSIDE.x + (xb - 1) * cellW; sx += 2) {
      for (let sy = sy0 + 6; sy < sy0 + 22; sy += 2) {
        const c = px(sx, sy);
        sum[0] += c[0];
        sum[1] += c[1];
        sum[2] += c[2];
        n++;
      }
    }
    const tone = nearest(sum.map((v) => v / Math.max(1, n)) as Rgb, pal);
    for (let x = xa; x < xb; x++) {
      for (let k = 0; k < PLANK; k++) {
        const y = WALL + row * PLANK + k;
        let c: Rgb = k === PLANK - 1 ? SEAM : shade(tone, BOARD[k] ?? 0);
        if (x === xa && xa > 0 && k < PLANK - 1) c = SEAM;
        else if (x === xa + 1 && xa > 0 && k < PLANK - 1) c = shade(tone, 8);
        floor.set(y * ROOM.width + x, nearest(c, pal));
      }
    }
  }
}

function shell(x: number, y: number): Rgb {
  const side = Math.min(x, cols - 1 - x);
  if (y < INSET.top) return side < Math.min(y, INSET.left) ? (x < cols / 2 ? left : right)[side] ?? [0, 0, 0] : top[y] ?? [0, 0, 0];
  if (y >= bottomStart) {
    if (doorCols(x)) return at(plain, x, y);
    const fromBottom = rows - 1 - y;
    return side < Math.min(fromBottom, INSET.left) ? (x < cols / 2 ? left : right)[side] ?? [0, 0, 0] : bottom[y - bottomStart] ?? [0, 0, 0];
  }
  if (x < INSET.left) return left[x] ?? [0, 0, 0];
  if (x >= cols - INSET.right) return right[cols - 1 - x] ?? [0, 0, 0];
  if (y < INSET.top + WALL) return top[y] ?? [0, 0, 0];
  return floor.get((y - INSET.top) * ROOM.width + (x - INSET.left)) ?? [255, 0, 255];
}

write('src/game/room/shell/room-shell.png', cols, rows, shell);
write('art/room/shell/rebuilt-x3.png', cols * 3, rows * 3, (x, y) => shell(Math.floor(x / 3), Math.floor(y / 3)));

console.log(`Cells ${cellW.toFixed(3)}×${cellH.toFixed(3)} image px; wrote a ${String(cols)}×${String(rows)} shell (${String(pal.length)} colours).`);
