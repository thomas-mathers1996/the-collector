// Makes west from east (mirrored), then the final walk sheet and one preview GIF per direction.
//   node art/player/tools/walk-final.mjs
// Sheet: art/player/final/player-walk.png, 32x32 cells, columns stand, stepL, stepR;
// rows down (south), up (north), left (west), right (east). Steps are the steadied ones.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wt = path.join(root, 'walk-test');
const read = (p) => PNG.sync.read(fs.readFileSync(p));
const save = (img, p) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, PNG.sync.write(img)); };
const mirror = (img) => {
  const out = new PNG({ width: img.width, height: img.height });
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const s = (y * img.width + x) * 4, d = (y * img.width + (img.width - 1 - x)) * 4;
    for (let k = 0; k < 4; k++) out.data[d + k] = img.data[s + k];
  }
  return out;
};
for (const f of ['stand.png', 'steady/stepL.png', 'steady/stepR.png']) save(mirror(read(path.join(wt, 'east', f))), path.join(wt, 'west', f));

const rows = [['down', 'south'], ['up', 'north'], ['left', 'west'], ['right', 'east']];
const cells = (dir) => [path.join(wt, dir, 'stand.png'), path.join(wt, dir, 'steady/stepL.png'), path.join(wt, dir, 'steady/stepR.png')];
const sheet = new PNG({ width: 96, height: 128 });
rows.forEach(([, dir], r) => cells(dir).forEach((file, c) => {
  const img = read(file);
  if (img.width !== 32 || img.height !== 32) throw new Error(`${file} is not 32x32`);
  for (let y = 0; y < 32; y++) img.data.copy(sheet.data, ((r * 32 + y) * 96 + c * 32) * 4, y * 32 * 4, (y + 1) * 32 * 4);
}));
const final = path.join(root, 'final');
save(sheet, path.join(final, 'player-walk.png'));
for (const [name, dir] of rows) {
  const [stand, l, r] = cells(dir);
  execFileSync(process.execPath, [path.join(root, 'tools', 'make-gif.mjs'), path.join(final, `walk-${name}-x8.gif`), '8', '8', stand, l, stand, r], { stdio: 'inherit' });
}
console.log('wrote', path.join(final, 'player-walk.png'), 'and 4 GIFs');
