// Cuts a walk's stand and step frames to the standing sprite's 32x32 cell and steadies the head.
//   node art/player/tools/walk-cut.mjs <dir folder> <stepL frame> <stepR frame> <headRows> [--dump]
// The raw v3 frames are 44x44 with the standing sprite at (6, 6). For each step frame the head
// (cell rows 0..headRows-1 of the standing frame) is pasted over the step at the vertical offset
// (-2..2) where it differs least from the step's own head, so the face stays exactly the
// standing one and only bobs. Writes stand.png, stepL.png, stepR.png and steady/stepL.png, stepR.png.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const args = process.argv.slice(2);
const dump = args.includes('--dump');
const [dir, lArg, rArg, headArg] = args.filter((a) => a !== '--dump');
const headRows = Number(headArg);
const raw = (n) => PNG.sync.read(fs.readFileSync(path.join(dir, 'raw', `frame_${String(n).padStart(3, '0')}.png`)));
const crop = (img) => {
  const out = new PNG({ width: 32, height: 32 });
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const s = ((y + 6) * img.width + x + 6) * 4, d = (y * 32 + x) * 4;
    for (let k = 0; k < 4; k++) out.data[d + k] = img.data[s + k];
  }
  return out;
};
const key = (img, x, y) => {
  if (x < 0 || y < 0 || x >= 32 || y >= 32) return 0;
  const i = (y * 32 + x) * 4;
  return img.data[i + 3] === 0 ? 0 : ((img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2]) + 1;
};
const stand = crop(raw(0));
if (dump) {
  const cols = new Map(); const chars = '.abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  for (let y = 0; y < 32; y++) {
    let line = '';
    for (let x = 0; x < 32; x++) { const k = key(stand, x, y); if (!cols.has(k)) cols.set(k, chars[cols.size]); line += cols.get(k); }
    console.log(String(y).padStart(2), line);
  }
  process.exit(0);
}
const save = (img, file) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, PNG.sync.write(img)); };
save(stand, path.join(dir, 'stand.png'));
for (const [name, n] of [['stepL', Number(lArg)], ['stepR', Number(rArg)]]) {
  const step = crop(raw(n));
  save(step, path.join(dir, `${name}.png`));
  let best = null;
  for (let dy = -2; dy <= 2; dy++) {
    let diff = 0;
    for (let y = 0; y < headRows; y++) for (let x = 0; x < 32; x++) if (key(stand, x, y) !== key(step, x, y + dy)) diff++;
    if (!best || diff < best.diff) best = { dy, diff };
  }
  const out = new PNG({ width: 32, height: 32 });
  step.data.copy(out.data);
  // Clear the step's own head rows (where the standing head will go), then paste the standing head.
  const top = Math.min(0, best.dy), end = headRows + best.dy;
  for (let y = Math.max(0, top); y < end; y++) for (let x = 0; x < 32; x++) out.data[(y * 32 + x) * 4 + 3] = 0;
  for (let y = 0; y < headRows; y++) {
    const ty = y + best.dy;
    if (ty < 0 || ty >= 32) continue;
    for (let x = 0; x < 32; x++) {
      const s = (y * 32 + x) * 4, d = (ty * 32 + x) * 4;
      if (stand.data[s + 3] === 0) continue;
      for (let k = 0; k < 4; k++) out.data[d + k] = stand.data[s + k];
    }
  }
  save(out, path.join(dir, 'steady', `${name}.png`));
  console.log(`${name} = frame ${n}: head offset ${best.dy}, ${best.diff} head pixels differed; stand rows 0-${headRows - 1} pasted at rows ${best.dy}-${headRows - 1 + best.dy}`);
}
