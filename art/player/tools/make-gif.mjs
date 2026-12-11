// Writes a looping animated GIF from same-size PNG frames, enlarged by a whole number.
//   node art/player/tools/make-gif.mjs <out.gif> <scale> <fps> <frame.png>...
// Frames are laid on a brown backdrop (the room's floor tone); at most 255 colours in all.
import fs from 'node:fs';
import { PNG } from 'pngjs';

const [out, scaleArg, fpsArg, ...files] = process.argv.slice(2);
const scale = Number(scaleArg), delay = Math.round(100 / Number(fpsArg));
const BG = [0x5a, 0x3c, 0x2d];
const frames = files.map((f) => PNG.sync.read(fs.readFileSync(f)));
const w = frames[0].width * scale, h = frames[0].height * scale;

const palette = [BG], index = new Map([[BG.join(), 0]]);
const indexed = frames.map((img) => {
  const px = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((Math.floor(y / scale)) * img.width + Math.floor(x / scale)) * 4;
    const c = img.data[i + 3] < 128 ? BG : [img.data[i], img.data[i + 1], img.data[i + 2]];
    const k = c.join();
    if (!index.has(k)) { if (palette.length >= 256) throw new Error('too many colours'); index.set(k, palette.length); palette.push(c); }
    px[y * w + x] = index.get(k);
  }
  return px;
});
const bits = Math.max(2, Math.ceil(Math.log2(palette.length)));
const tableSize = 1 << bits;

// LZW for GIF: codes grow from bits+1 up to 12, with a clear code whenever the table is full.
function lzw(px) {
  const clear = tableSize, end = clear + 1, outBytes = [];
  let size = bits + 1, next = end + 1, cur = 0, curBits = 0, dict = new Map();
  const emit = (code) => { cur |= code << curBits; curBits += size; while (curBits >= 8) { outBytes.push(cur & 255); cur >>= 8; curBits -= 8; } };
  emit(clear);
  let prefix = px[0];
  for (let i = 1; i < px.length; i++) {
    const k = prefix * 4096 + px[i];
    if (dict.has(k)) { prefix = dict.get(k); continue; }
    emit(prefix);
    if (next < 4096) { dict.set(k, next++); if (next > 1 << size && size < 12) size++; }
    else { emit(clear); dict = new Map(); size = bits + 1; next = end + 1; }
    prefix = px[i];
  }
  emit(prefix); emit(end);
  if (curBits > 0) outBytes.push(cur & 255);
  return outBytes;
}

const bytes = [];
const u16 = (v) => bytes.push(v & 255, v >> 8);
bytes.push(...Buffer.from('GIF89a'));
u16(w); u16(h); bytes.push(0xf0 | (bits - 1), 0, 0);
for (let i = 0; i < tableSize; i++) bytes.push(...(palette[i] ?? [0, 0, 0]));
bytes.push(0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0); // loop forever
for (const px of indexed) {
  bytes.push(0x21, 0xf9, 4, 0x04, delay & 255, delay >> 8, 0, 0);
  bytes.push(0x2c); u16(0); u16(0); u16(w); u16(h); bytes.push(0);
  bytes.push(bits);
  const data = lzw(px);
  for (let i = 0; i < data.length; i += 255) { const chunk = data.slice(i, i + 255); bytes.push(chunk.length, ...chunk); }
  bytes.push(0);
}
bytes.push(0x3b);
fs.writeFileSync(out, Buffer.from(bytes));
console.log(`${out}: ${frames.length} frames, ${w}x${h}, ${palette.length} colours, ${delay * 10} ms each`);
