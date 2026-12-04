/**
 * Snaps an AI-made "pixel art" image onto a true pixel grid (docs/ROOM_ART_PLAN.md, plan v2).
 *
 * AI pixel art has uneven, blurred pixels. This finds the grid (the spacing
 * and offset where colour edges line up best, separately across and down),
 * takes the most common colour in the middle of each cell, reduces the
 * result to a fixed number of colours (k-means), and writes:
 * - `<out>/snapped.png`: one image pixel per grid cell;
 * - `<out>/snapped-x3.png`: the same at ×3, as the game draws it;
 * - `<out>/compare.png`: the original and the ×3 result side by side.
 *
 * Usage: npm run art:snap -- <input.png> <outDir> [colours=48] [columns]
 *
 * With `columns`, the grid is forced to square cells that many across
 * (the width divided by it), which suits images with no consistent grid.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

type Rgb = [number, number, number];

const [input, outDir, coloursArg, columnsArg] = process.argv.slice(2);
if (input === undefined || outDir === undefined) {
  console.error('Usage: npm run art:snap -- <input.png> <outDir> [colours=48]');
  process.exit(1);
}
const COLOURS = Number(coloursArg ?? 48);
const OUT: string = outDir;

const src = PNG.sync.read(fs.readFileSync(input));
const { width: W, height: H } = src;

function at(img: PNG, x: number, y: number): Rgb {
  const i = (y * img.width + x) * 4;
  return [img.data[i] ?? 0, img.data[i + 1] ?? 0, img.data[i + 2] ?? 0];
}

function diff(a: Rgb, b: Rgb): number {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
}

/** Edge strength between position i and i+1, summed along the other axis. */
function edgeProfile(across: boolean): Float64Array {
  const n = across ? W - 1 : H - 1;
  const profile = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    const span = across ? H : W;
    for (let j = 0; j < span; j += 2) {
      sum += across ? diff(at(src, i, j), at(src, i + 1, j)) : diff(at(src, j, i), at(src, j, i + 1));
    }
    profile[i] = sum;
  }
  return profile;
}

/** The spacing and offset whose cell boundaries collect the most edge strength, per boundary. */
function findGrid(profile: Float64Array): { spacing: number; offset: number } {
  let best = { spacing: 4, offset: 0, score: -Infinity };
  const mean = profile.reduce((a, b) => a + b, 0) / profile.length;
  for (let spacing = 3; spacing <= 9; spacing += 0.005) {
    for (let offset = 0; offset < spacing; offset += 0.25) {
      let score = 0;
      let count = 0;
      for (let b = offset; b < profile.length - 1; b += spacing) {
        const i = Math.floor(b);
        score += Math.max(profile[i] ?? 0, profile[i + 1] ?? 0) - mean;
        count++;
      }
      // Normalise so that small spacings (more boundaries) are not favoured for free.
      const value = score / Math.sqrt(count);
      if (value > best.score) best = { spacing, offset, score: value };
    }
  }
  return { spacing: best.spacing, offset: best.offset };
}

const forced = columnsArg === undefined ? null : src.width / Number(columnsArg);
const gx = forced === null ? findGrid(edgeProfile(true)) : { spacing: forced, offset: 0 };
const gy = forced === null ? findGrid(edgeProfile(false)) : { spacing: forced, offset: 0 };
const cols = Math.round((W - gx.offset) / gx.spacing);
const rows = Math.round((H - gy.offset) / gy.spacing);
console.log(`Grid: ${gx.spacing.toFixed(3)} px across (offset ${gx.offset}), ${gy.spacing.toFixed(3)} px down (offset ${gy.offset}) → ${cols}×${rows} cells`);

/**
 * The most common colour (4 bits per channel) in each cell, averaged within
 * that bucket. A dark colour covering at least a fifth of the cell wins
 * instead, so one-pixel outlines stay unbroken.
 */
const luma = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
const cells: Rgb[] = [];
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    const x0 = gx.offset + c * gx.spacing;
    const y0 = gy.offset + r * gy.spacing;
    const buckets = new Map<number, { n: number; sum: Rgb }>();
    let total = 0;
    for (let y = Math.ceil(y0); y < y0 + gy.spacing; y++) {
      for (let x = Math.ceil(x0); x < x0 + gx.spacing; x++) {
        if (x >= W || y >= H) continue;
        const px = at(src, x, y);
        const key = ((px[0] >> 4) << 8) | ((px[1] >> 4) << 4) | (px[2] >> 4);
        total++;
        const b = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] };
        b.n++;
        b.sum = [b.sum[0] + px[0], b.sum[1] + px[1], b.sum[2] + px[2]];
        buckets.set(key, b);
      }
    }
    let top = { n: 0, sum: [0, 0, 0] as Rgb };
    for (const b of buckets.values()) if (b.n > top.n) top = b;
    const mean = (b: { n: number; sum: Rgb }): Rgb => [b.sum[0] / b.n, b.sum[1] / b.n, b.sum[2] / b.n];
    let dark = top;
    for (const b of buckets.values()) if (b.n >= total * 0.2 && luma(mean(b)) < luma(mean(dark))) dark = b;
    if (dark !== top && luma(mean(dark)) < 90 && luma(mean(dark)) < luma(mean(top)) - 50) top = dark;
    const n = Math.max(1, top.n);
    cells.push([Math.round(top.sum[0] / n), Math.round(top.sum[1] / n), Math.round(top.sum[2] / n)]);
  }
}

/** k-means in RGB, seeded with the most common colours, to a fixed palette. */
function kmeans(points: Rgb[], k: number): Rgb[] {
  const counts = new Map<string, { n: number; c: Rgb }>();
  for (const p of points) {
    const key = p.map((v) => v >> 4).join(',');
    const e = counts.get(key) ?? { n: 0, c: p };
    e.n++;
    counts.set(key, e);
  }
  let centres = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, k).map((e) => e.c);
  for (let iter = 0; iter < 20; iter++) {
    const sums = centres.map(() => ({ n: 0, s: [0, 0, 0] as Rgb }));
    for (const p of points) {
      const i = nearest(p, centres);
      const s = sums[i];
      if (s === undefined) continue;
      s.n++;
      s.s = [s.s[0] + p[0], s.s[1] + p[1], s.s[2] + p[2]];
    }
    centres = sums.map((s, i) => (s.n === 0 ? (centres[i] ?? [0, 0, 0]) : [Math.round(s.s[0] / s.n), Math.round(s.s[1] / s.n), Math.round(s.s[2] / s.n)]));
  }
  return centres;
}

function nearest(p: Rgb, palette: Rgb[]): number {
  let best = 0;
  let bestD = Infinity;
  palette.forEach((c, i) => {
    const d = (p[0] - c[0]) ** 2 * 0.3 + (p[1] - c[1]) ** 2 * 0.59 + (p[2] - c[2]) ** 2 * 0.11;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

const palette = kmeans(cells, COLOURS);
const snapped = cells.map((c) => palette[nearest(c, palette)] ?? c);

function write(file: string, w: number, h: number, pixel: (x: number, y: number) => Rgb): void {
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = pixel(x, y);
      const i = (y * w + x) * 4;
      out.data[i] = r;
      out.data[i + 1] = g;
      out.data[i + 2] = b;
      out.data[i + 3] = 255;
    }
  }
  fs.writeFileSync(path.join(OUT, file), PNG.sync.write(out));
}

fs.mkdirSync(outDir, { recursive: true });
const cell = (x: number, y: number): Rgb => snapped[y * cols + x] ?? [0, 0, 0];
write('snapped.png', cols, rows, cell);
write('snapped-x3.png', cols * 3, rows * 3, (x, y) => cell(Math.floor(x / 3), Math.floor(y / 3)));
// Side by side: the original scaled to the ×3 height, then the result.
const ch = rows * 3;
const ow = Math.round((W * ch) / H);
write('compare.png', ow + 12 + cols * 3, ch, (x, y) => {
  if (x < ow) return at(src, Math.min(W - 1, Math.floor((x * W) / ow)), Math.min(H - 1, Math.floor((y * H) / ch)));
  if (x < ow + 12) return [20, 16, 24];
  return cell(Math.floor((x - ow - 12) / 3), Math.floor(y / 3));
});
fs.writeFileSync(path.join(outDir, 'palette.json'), JSON.stringify(palette.map((c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`), null, 1));
console.log(`Wrote ${outDir}/snapped.png (${cols}×${rows}, ${palette.length} colours), snapped-x3.png, compare.png and palette.json`);
