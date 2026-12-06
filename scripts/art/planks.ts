/**
 * Restyles the shell's floor after Tom's target image
 * (`art/room/target-dark-plank.png`, 2026-12-06): the boards keep the
 * layout `npm run art:shell` found (6-pixel rows, joints from the source),
 * but each board takes one of the target's own board tones, the seams are
 * softer (the target's seam colour instead of near-black), every board has a
 * lit top edge and a darker bottom, and a few seeded grain lines run along
 * it. The frame is toned down the same way. Run after `npm run art:shell`; running it twice gives the same result.
 *
 * Usage: npm run art:planks
 */
import fs from 'node:fs';
import { PNG } from 'pngjs';

type Rgb = [number, number, number];

const FILE = 'src/game/room/shell/room-shell.png';
/** Must match `SHELL_INSET` in src/game/room/roomArt.ts and the shell script. */
const INSET = { left: 6, top: 8 };
const ROOM = { width: 256, height: 192 };
const WALL = 32;
const PLANK = 6;

/** Board tones measured on the target's open floor (median-cut, 2026-12-06). */
const TONES: readonly Rgb[] = [
  [146, 67, 32],
  [150, 69, 32],
  [154, 72, 31],
  [143, 66, 31],
  [140, 63, 30],
  [134, 61, 29],
];
const SEAM: Rgb = [98, 46, 25];
/** Lightness down a board (rows 0–4): a lit top edge, a darker bottom. */
const BOARD = [7, 2, 0, -2, -6] as const;
const GRAIN = -9;

const png = PNG.sync.read(fs.readFileSync(FILE));
const at = (x: number, y: number): Rgb => {
  const i = ((y + INSET.top) * png.width + (x + INSET.left)) * 4;
  return [png.data[i] ?? 0, png.data[i + 1] ?? 0, png.data[i + 2] ?? 0];
};
const set = (x: number, y: number, c: Rgb): void => {
  const i = ((y + INSET.top) * png.width + (x + INSET.left)) * 4;
  png.data[i] = c[0];
  png.data[i + 1] = c[1];
  png.data[i + 2] = c[2];
  png.data[i + 3] = 255;
};
const luma = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
const shade = (c: Rgb, d: number): Rgb =>
  c.map((v, i) => Math.max(0, Math.min(255, Math.round(v + d * (i === 0 ? 1 : i === 1 ? 0.5 : 0.25))))) as Rgb;

/** A small seeded RNG (mulberry32) so the grain never changes between runs. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let boards = 0;
for (let row = 0; WALL + row * PLANK < ROOM.height; row++) {
  const y0 = WALL + row * PLANK;
  const rows = Math.min(PLANK, ROOM.height - y0);
  // Joints: columns whose middle is much darker than both neighbours.
  const mid = y0 + 2;
  const joints: number[] = [];
  for (let x = 1; x < ROOM.width - 1; x++) {
    const d = luma(at(x, mid));
    if (d < luma(at(x - 1, mid)) - 15 && d < luma(at(x + 1, mid)) - 15) joints.push(x);
  }
  const edges = [0, ...joints, ROOM.width];
  let previous = -1;
  for (let b = 0; b < edges.length - 1; b++) {
    const xa = edges[b] ?? 0;
    const xb = edges[b + 1] ?? ROOM.width;
    const random = rng(row * 1009 + xa * 31 + 7);
    let toneIndex = Math.floor(random() * TONES.length);
    if (toneIndex === previous) toneIndex = (toneIndex + 1 + Math.floor(random() * (TONES.length - 1))) % TONES.length;
    previous = toneIndex;
    const tone = TONES[toneIndex] ?? TONES[0] ?? [0, 0, 0];
    for (let k = 0; k < rows; k++) {
      for (let x = xa; x < xb; x++) {
        let c: Rgb;
        if (k === PLANK - 1) c = SEAM;
        else if (x === xa && xa > 0) c = SEAM;
        else if (x === xa + 1 && xa > 0) c = shade(tone, 6);
        else c = shade(tone, BOARD[k] ?? 0);
        set(x, y0 + k, c);
      }
    }
    // Grain: one or two short darker lines along the board's middle rows.
    const lines = (xb - xa) / 28 + random() * 1.5;
    for (let n = 0; n < lines; n++) {
      const length = 3 + Math.floor(random() * 7);
      const gx = xa + 3 + Math.floor(random() * Math.max(1, xb - xa - length - 5));
      const gy = y0 + 1 + Math.floor(random() * 3);
      for (let x = gx; x < Math.min(xb - 1, gx + length); x++) set(x, gy, shade(tone, (BOARD[gy - y0] ?? 0) + GRAIN));
    }
    boards++;
  }
}

// The frame: the target's is a deeper, less orange wood with a soft dark
// inner edge instead of a black one. Exact colour swaps, so a second run
// changes nothing; the doorway keeps its own colours.
const FRAME_SWAPS: readonly (readonly [Rgb, Rgb])[] = [
  [[199, 86, 26], [176, 80, 32]],
  [[217, 99, 25], [190, 90, 34]],
  [[180, 73, 27], [160, 70, 30]],
  [[234, 116, 24], [206, 108, 40]],
  [[20, 6, 4], [54, 25, 15]],
];
const DOOR = { from: 106, to: 150 };
let swapped = 0;
for (let sy = 0; sy < png.height; sy++) {
  for (let sx = 0; sx < png.width; sx++) {
    const rx = sx - INSET.left;
    const ry = sy - INSET.top;
    const inside = rx >= 0 && rx < ROOM.width && ry >= 0 && ry < ROOM.height;
    const doorway = ry >= ROOM.height && rx >= DOOR.from && rx < DOOR.to;
    if (inside || doorway) continue;
    const i = (sy * png.width + sx) * 4;
    for (const [from, to] of FRAME_SWAPS) {
      if (png.data[i] === from[0] && png.data[i + 1] === from[1] && png.data[i + 2] === from[2]) {
        png.data[i] = to[0];
        png.data[i + 1] = to[1];
        png.data[i + 2] = to[2];
        swapped++;
        break;
      }
    }
  }
}

fs.writeFileSync(FILE, PNG.sync.write(png));
console.log(`Restyled ${String(boards)} boards and ${String(swapped)} frame pixels in ${FILE}.`);
