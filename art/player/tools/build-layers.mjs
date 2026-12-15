// Splits PixelLab's dressed player (art/player/dressed/v1) into a bare base and
// separate clothing layers that stack on it pixel for pixel.
//   node art/player/tools/build-layers.mjs [--labels]
//   node art/player/tools/build-layers.mjs --frame <32x32 png> --dir south --name stepL --out <folder> [--dy -1]
// The second form splits one animation frame with that direction's settings, the
// head moved by dy rows (a step that lifts the head 1 px uses --dy -1).
// Every pixel of the dressed sprite goes to exactly one layer or to the base, so
// base + all layers == the dressed sprite (checked at the end). Where a layer
// covered the body, the base gets a hand-shaped fill: a bald skull under the hair,
// skin under the glasses, a grey-beige bodysuit under the clothes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const SRC = path.join(root, 'dressed', 'v1');
const OUT = path.join(root, 'layers', 'v1');
const argv = process.argv.slice(2);
const showLabels = argv.includes('--labels');
const opt = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null);

const OUTLINE_IN = '310003';
const OUTLINE = '3a1c10'; // the style guide's warm dark brown
const SKIN = new Set(['f9cd9c', 'f8c08f', 'f19973', 'f3a97d', 'ed8867', 'f6b584', 'f57359', 'de6a50', 'd74844', 'd1191f', '4c0706']);
const TROUSERS = new Set(['542228', '6d3339']);
const SHOES = new Set(['883f28', '7a3425']); // shoe colours, wherever the foot is (a lifted foot sits above shoesTop)
const SKIN_LIGHT = 'f9cd9c';
// Head skin, re-shaded as one round form lit from the top-left (eyes, blush and outline keep their colours).
const HEAD_RESHADE = new Set(['f9cd9c', 'f8c08f', 'f6b584', 'f3a97d', 'f19973']);
const HEAD_TONES = { high: 'fde2bd', main: 'f9cd9c', shade: 'f3b384', rim: 'eb9a6e' };
function headTone(s, x, y) {
  const u = (x - s.cx) / s.rx, v = (y - s.cy) / s.ry, r = Math.hypot(u, v), d = (u + v) / Math.SQRT2;
  if (d > 0.55 && r > 0.7) return HEAD_TONES.rim;
  if (d > 0.3 && r > 0.55) return HEAD_TONES.shade;
  if (Math.hypot(u + 0.35, v + 0.45) < 0.3) return HEAD_TONES.high;
  return HEAD_TONES.main;
}
// Bodysuit ramp (from base v1), dark to light.
const SUIT = ['9f8c7b', 'b8a68d', 'c5b297', 'd6c7ad'];

// Per direction: first body row, first shoe row, the skull (an ellipse in pixel
// centres), the eye row (blush-coloured specks above it are hair shadow and get
// re-shaded), the glasses frame area (rows -> [x0, x1]) and hand fixes to the
// base face where the glasses had drawn its edge ([x, y, tone or 'outline']).
const DIRS = {
  south: { bodyTop: 19, shoesTop: 29, eyeRow: 15, skull: { cx: 15.5, cy: 11.5, rx: 8.6, ry: 9.2 },
    glasses: { 13: [10, 21], 14: [9, 22], 15: [10, 21], 16: [10, 21], 17: [10, 13, 18, 21] } },
  north: { bodyTop: 19, shoesTop: 28, eyeRow: 19, skull: { cx: 15.5, cy: 10.5, rx: 8.6, ry: 8.6 }, glasses: {} },
  east: { bodyTop: 19, shoesTop: 28, eyeRow: 14, skull: { cx: 14.0, cy: 10.0, rx: 8.4, ry: 8.4 },
    glasses: { 12: [19, 21], 13: [17, 17, 20, 20], 14: [13, 17, 20, 21], 15: [17, 17, 20, 20], 16: [18, 19] },
    fixes: [[23, 11, 'outline'], [21, 14, 'rim'], [20, 15, 'rim'], [19, 16, 'rim']] },
  west: { bodyTop: 19, shoesTop: 28, eyeRow: 14, skull: { cx: 17.0, cy: 10.0, rx: 8.4, ry: 8.4 },
    glasses: { 12: [11, 13], 13: [12, 12, 15, 15], 14: [11, 12, 14, 14, 16, 19], 15: [12, 12, 16, 16], 16: [13, 15] },
    fixes: [[9, 11, 'outline'], [10, 12, 'main'], [11, 13, 'main'], [10, 14, 'main'], [10, 15, 'main']] },
};
const LAYERS = ['shoes', 'trousers', 'sweater', 'hair', 'glasses']; // bottom to top
const PRIORITY = ['hair', 'glasses', 'sweater', 'trousers', 'shoes', 'base'];
const LABEL_CHAR = { base: 'b', hair: 'H', glasses: 'G', sweater: 'S', trousers: 'T', shoes: 'F' };

const hex = (d, i) => [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
const rgb = (h) => [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16));
const lum = (h) => { const [r, g, b] = rgb(h); return 0.299 * r + 0.587 * g + 0.114 * b; };

function inGlasses(cfg, x, y) {
  const r = cfg.glasses[y];
  if (!r) return false;
  for (let k = 0; k < r.length; k += 2) if (x >= r[k] && x <= r[k + 1]) return true;
  return false;
}
function inSkull(s, x, y) { return ((x - s.cx) / s.rx) ** 2 + ((y - s.cy) / s.ry) ** 2 <= 1; }

function build(dir, cfg, srcFile = path.join(SRC, `dressed-${dir}.png`), outDir = OUT, name = dir) {
  const png = PNG.sync.read(fs.readFileSync(srcFile));
  const { width: W, height: H, data } = png;
  const col = (x, y) => (data[(y * W + x) * 4 + 3] === 0 ? null : hex(data, (y * W + x) * 4));
  const label = Array.from({ length: H }, () => Array(W).fill(null));

  // 1. Colour pixels by zone.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = col(x, y);
    if (!c || c === OUTLINE_IN) continue;
    if (SKIN.has(c)) label[y][x] = 'base';
    else if (TROUSERS.has(c)) label[y][x] = 'trousers';
    else if (y < cfg.bodyTop) label[y][x] = 'hair';
    else if (SHOES.has(c)) label[y][x] = 'shoes';
    else if (y >= cfg.shoesTop) label[y][x] = 'shoes';
    else label[y][x] = 'sweater';
  }
  // 2. Glasses frames are outline pixels inside the glasses area.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (col(x, y) === OUTLINE_IN && inGlasses(cfg, x, y)) label[y][x] = 'glasses';
  // 3. Other outline pixels join their highest-priority neighbour, repeated until every one has a label.
  for (let pass = 0; pass < 40; pass++) {
    let changed = false;
    const next = label.map((r) => r.slice());
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (col(x, y) !== OUTLINE_IN || label[y][x]) continue;
      const near = [];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const l = label[y + dy]?.[x + dx];
        if (l && l !== 'glasses') near.push(l);
      }
      if (near.length) { next[y][x] = PRIORITY.find((p) => near.includes(p)); changed = true; }
    }
    label.splice(0, H, ...next);
    if (!changed) break;
  }

  if (showLabels) {
    console.log(`=== ${dir}`);
    label.forEach((r, y) => console.log(String(y).padStart(2), r.map((l) => (l ? LABEL_CHAR[l] : '.')).join('')));
  }

  // 4. Layers: the dressed pixels of each label, outline recoloured.
  const outCol = (c) => (c === OUTLINE_IN ? OUTLINE : c);
  const layers = {};
  for (const name of LAYERS) layers[name] = new PNG({ width: W, height: H });
  const base = new PNG({ width: W, height: H });
  const put = (img, x, y, h) => { const i = (y * W + x) * 4; const [r, g, b] = rgb(h); img.data.set([r, g, b, 255], i); };
  const has = (img, x, y) => img.data[(y * W + x) * 4 + 3] > 0;

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const l = label[y][x], c = col(x, y);
    if (!c) continue;
    if (!l) throw new Error(`${dir}: pixel ${x},${y} has no label`);
    if (l === 'base') put(base, x, y, outCol(c));
    else put(layers[l], x, y, outCol(c));
  }

  // 5. Base fills under the layers.
  const s = cfg.skull;
  // Skull: skin inside the ellipse with an outline ring, lit from the top-left.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (has(base, x, y) || !inSkull(s, x, y)) continue;
    const l = label[y][x];
    if (l !== 'hair' && l !== 'glasses') continue; // never outside the dressed silhouette
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !inSkull(s, x + dx, y + dy));
    if (edge) { put(base, x, y, OUTLINE); continue; }
    put(base, x, y, headTone(s, x, y));
  }
  // Glasses pixels outside the skull (temples over the cheek) become skin.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (label[y][x] === 'glasses' && !has(base, x, y)) put(base, x, y, SKIN_LIGHT);
  // The face keeps its features but takes the skull's shading, so the patches
  // left by the lenses and the hair's shadow disappear.
  for (let y = 0; y < cfg.bodyTop; y++) for (let x = 0; x < W; x++) {
    if (!has(base, x, y)) continue;
    const c = hex(base.data, (y * W + x) * 4);
    if (HEAD_RESHADE.has(c) || (c === 'ed8867' && y < cfg.eyeRow)) put(base, x, y, headTone(s, x, y));
  }
  for (const [x, y, tone] of cfg.fixes ?? []) put(base, x, y, tone === 'outline' ? OUTLINE : HEAD_TONES[tone]);
  // Bodysuit under the sweater, trousers and shoes: same shape, grey-beige by brightness.
  const clothes = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const l = label[y][x];
    if (l === 'sweater' || l === 'trousers' || l === 'shoes') clothes.push([x, y, col(x, y)]);
  }
  const lums = clothes.filter(([, , c]) => c !== OUTLINE_IN).map(([, , c]) => lum(c));
  const lo = Math.min(...lums), hi = Math.max(...lums);
  for (const [x, y, c] of clothes) {
    if (c === OUTLINE_IN) { put(base, x, y, OUTLINE); continue; }
    const k = Math.min(SUIT.length - 1, Math.floor(((lum(c) - lo) / (hi - lo + 1e-6)) * SUIT.length));
    put(base, x, y, SUIT[k]);
  }

  // 6. Check: base under every layer gives back the dressed sprite.
  // Layer pixels must match exactly and the silhouette must be the same; visible
  // face pixels differ on purpose (re-shaded skin).
  let diff = 0, faceReshaded = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = col(x, y);
    let top = null, fromLayer = false;
    for (const name of [...LAYERS].reverse()) if (has(layers[name], x, y)) { top = hex(layers[name].data, (y * W + x) * 4); fromLayer = true; break; }
    if (!top && has(base, x, y)) top = hex(base.data, (y * W + x) * 4);
    const want = c ? outCol(c) : null;
    if (want === top) continue;
    if (!fromLayer && want && top) faceReshaded++;
    else diff++;
  }

  fs.mkdirSync(path.join(outDir, 'base'), { recursive: true });
  fs.writeFileSync(path.join(outDir, 'base', `${name}.png`), PNG.sync.write(base));
  for (const layer of LAYERS) {
    fs.mkdirSync(path.join(outDir, layer), { recursive: true });
    fs.writeFileSync(path.join(outDir, layer, `${name}.png`), PNG.sync.write(layers[layer]));
  }
  const counts = Object.fromEntries(LAYERS.map((n) => [n, label.flat().filter((l) => l === n).length]));
  console.log(`${name}: composite differs from dressed in ${diff} pixels (${faceReshaded} face pixels re-shaded on purpose); layer pixels ${JSON.stringify(counts)}`);
  if (diff) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = data[(y * W + x) * 4 + 3];
    if (a > 0 && a < 255) console.log(`  ${dir}: half-transparent pixel at ${x},${y} (alpha ${a})`);
  }
}

function shifted(cfg, dy) {
  if (!dy) return cfg;
  const glasses = Object.fromEntries(Object.entries(cfg.glasses).map(([y, r]) => [Number(y) + dy, r]));
  return { ...cfg, bodyTop: cfg.bodyTop + dy, eyeRow: cfg.eyeRow + dy, skull: { ...cfg.skull, cy: cfg.skull.cy + dy }, glasses,
    fixes: (cfg.fixes ?? []).map(([x, y, t]) => [x, y + dy, t]) };
}
if (opt('--frame')) {
  const dir = opt('--dir') ?? 'south';
  build(dir, shifted(DIRS[dir], Number(opt('--dy') ?? 0)), path.resolve(opt('--frame')), path.resolve(opt('--out')), opt('--name') ?? dir);
} else {
  for (const [dir, cfg] of Object.entries(DIRS)) build(dir, cfg);
}
