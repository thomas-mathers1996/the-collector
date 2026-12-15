// Lays same-size PNG frames side by side on the room's floor tone, enlarged by a whole number.
//   node art/player/tools/strip.mjs <out.png> <scale> <frame.png>...
import fs from 'node:fs';
import { PNG } from 'pngjs';

const [out, scaleArg, ...files] = process.argv.slice(2);
const scale = Number(scaleArg);
const BG = [0x5a, 0x3c, 0x2d];
const frames = files.map((f) => PNG.sync.read(fs.readFileSync(f)));
const fw = frames[0].width, fh = frames[0].height, gap = 1;
const img = new PNG({ width: (fw * frames.length + gap * (frames.length - 1)) * scale, height: fh * scale });
for (let i = 0; i < img.data.length; i += 4) { img.data[i] = 30; img.data[i + 1] = 20; img.data[i + 2] = 15; img.data[i + 3] = 255; }
frames.forEach((f, n) => {
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    const s = (y * fw + x) * 4;
    const c = f.data[s + 3] < 128 ? BG : [f.data[s], f.data[s + 1], f.data[s + 2]];
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
      const X = ((n * (fw + gap)) + x) * scale + dx, Y = y * scale + dy;
      const d = (Y * img.width + X) * 4;
      img.data[d] = c[0]; img.data[d + 1] = c[1]; img.data[d + 2] = c[2]; img.data[d + 3] = 255;
    }
  }
});
fs.writeFileSync(out, PNG.sync.write(img));
