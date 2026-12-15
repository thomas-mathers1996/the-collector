// Compares animation frames with a standing sprite.
//   node art/player/tools/measure-frames.mjs <standing.png> <frame.png>...
// For each frame: the figure's bounds, the offset where the standing sprite fits it
// best, and how many pixels differ there in the head (rows above `--head`, default 19)
// and in the body. Transparent pixels count as equal whatever their RGB.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const args = process.argv.slice(2);
const headAt = args.includes('--head') ? Number(args.splice(args.indexOf('--head'), 2)[1]) : 19;
const [refPath, ...frames] = args;
const read = (p) => PNG.sync.read(fs.readFileSync(p));
const px = (img, x, y) => {
  if (x < 0 || y < 0 || x >= img.width || y >= img.height) return 0;
  const i = (y * img.width + x) * 4;
  return img.data[i + 3] === 0 ? 0 : ((img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2]) + 1;
};
function bounds(img) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++)
    if (px(img, x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
const ref = read(refPath);
const range = (n) => Array.from({ length: n }, (_, i) => i);
for (const f of frames) {
  const img = read(f);
  const b = bounds(img);
  let best = null;
  for (const ox of range(img.width - ref.width + 1)) for (const oy of range(img.height - ref.height + 1)) {
    let head = 0, body = 0;
    for (let y = 0; y < ref.height; y++) for (let x = 0; x < ref.width; x++)
      if (px(ref, x, y) !== px(img, x + ox, y + oy)) { if (y < headAt) head++; else body++; }
    if (!best || head + body < best.head + best.body) best = { ox, oy, head, body };
  }
  console.log(`${path.basename(f)}: ${img.width}x${img.height}, figure ${b.w}x${b.h} at x${b.x0}-${b.x1} y${b.y0}-${b.y1}; ` +
    `best fit at (${best.ox},${best.oy}): ${best.head} head px and ${best.body} body px differ`);
}
