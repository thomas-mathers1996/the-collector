/**
 * Drops a new piece of art into the room (art/README.md): cleans it up,
 * checks it against the piece's def and writes a side-by-side to review.
 *
 * Usage: npm run art:import -- <image.png> <id>[-<turn>] [--pad] [--palette] [--keep-background] [--dry]
 *
 * 1. Pixels are made fully opaque or fully clear.
 * 2. A flat background colour touching every corner is removed (unless --keep-background).
 * 3. The art is trimmed to its opaque pixels.
 * 4. It must then be exactly the def's sprite size. With --pad, smaller art is
 *    placed bottom-centre on a canvas of that size. Bigger art is refused:
 *    pixel art is never scaled, so crop it or redraw it.
 * 5. With --palette, every colour snaps to the nearest palette colour (art/style.json).
 * 6. It is written to src/game/room/sprites/<id>.png (not with --dry); the old
 *    sprite, if any, is kept in art/inbox/replaced/.
 * 7. art/inbox/out/<id>-compare.png shows old, new, and new beside the player, at ×6.
 * 8. The art check runs on the result.
 */
import fs from 'node:fs';
import path from 'node:path';
import { alphaAt, blank, blit, crop, distance, fromHex, nearest, readImage, rgbAt, writeImage, type Image, type Rgb } from './lib/png';
import { checkSprite, targetFor } from './lib/sprites';
import { ROOT, SPRITES_DIR, loadStyle, paletteRgb } from './lib/style';

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const [input, name] = args.filter((a) => !a.startsWith('--'));
if (input === undefined || name === undefined) {
  console.error('Usage: npm run art:import -- <image.png> <id>[-<turn>] [--pad] [--palette] [--keep-background] [--dry]');
  process.exit(1);
}
const fileName = `${name}.png`;
const target = targetFor(fileName);
if (target === undefined) {
  console.error(`"${name}" is not a furniture id (or a turned view of one) in src/content/furniture.ts.`);
  process.exit(1);
}
const style = loadStyle();

function hardenAlpha(image: Image): Image {
  const data = new Uint8Array(image.data);
  for (let i = 3; i < data.length; i += 4) data[i] = (data[i] ?? 0) >= 128 ? 255 : 0;
  return { ...image, data };
}

/** Clears a flat background: the colour at all four corners, flood-filled from the edges. */
function removeBackground(image: Image): Image {
  const { width: w, height: h } = image;
  const corners: [number, number][] = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
  if (corners.some(([x, y]) => alphaAt(image, x, y) === 0)) return image;
  const bg = rgbAt(image, 0, 0);
  if (corners.some(([x, y]) => distance(rgbAt(image, x, y), bg) > 12)) return image;
  const data = new Uint8Array(image.data);
  const seen = new Uint8Array(w * h);
  const stack: [number, number][] = [];
  for (let x = 0; x < w; x++) stack.push([x, 0], [x, h - 1]);
  for (let y = 0; y < h; y++) stack.push([0, y], [w - 1, y]);
  let cleared = 0;
  while (stack.length > 0) {
    const [x, y] = stack.pop() ?? [0, 0];
    if (x < 0 || y < 0 || x >= w || y >= h || seen[y * w + x] === 1) continue;
    seen[y * w + x] = 1;
    if (alphaAt(image, x, y) === 0 || distance(rgbAt(image, x, y), bg) > 12) continue;
    data[(y * w + x) * 4 + 3] = 0;
    cleared++;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  console.log(`Removed the background colour (${String(cleared)} pixels).`);
  return { ...image, data };
}

function trim(image: Image): Image {
  let x0 = image.width;
  let y0 = image.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (alphaAt(image, x, y) === 0) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) {
    console.error('The image is empty after removing its background.');
    process.exit(1);
  }
  return crop(image, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}

function snapToPalette(image: Image, palette: readonly Rgb[]): Image {
  const data = new Uint8Array(image.data);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const { colour } = nearest([data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0], palette);
    data.set(colour, i);
  }
  return { ...image, data };
}

let art = hardenAlpha(readImage(input));
if (!flags.has('--keep-background')) art = removeBackground(art);
art = trim(art);
const { width: tw, height: th } = target.size;
if (art.width > tw || art.height > th) {
  console.error(`The art is ${String(art.width)}×${String(art.height)} after trimming, bigger than the def's ${String(tw)}×${String(th)}. Pixel art is never scaled: crop it, redraw it, or change the def's size first.`);
  process.exit(1);
}
if (art.width !== tw || art.height !== th) {
  if (!flags.has('--pad')) {
    console.error(`The art is ${String(art.width)}×${String(art.height)} after trimming; the def wants ${String(tw)}×${String(th)}. Add --pad to place it bottom-centre, or change the def's size.`);
    process.exit(1);
  }
  const padded = blank(tw, th);
  blit(padded, art, Math.floor((tw - art.width) / 2), th - art.height);
  art = padded;
  console.log(`Padded to ${String(tw)}×${String(th)}, bottom-centre.`);
}
if (flags.has('--palette')) art = snapToPalette(art, paletteRgb(style));

const spritePath = path.join(SPRITES_DIR, fileName);
const old = fs.existsSync(spritePath) ? readImage(spritePath) : undefined;

// Side by side at ×6: old, new, and new beside the standing player on a floor colour.
const SCALE = 6;
const GAP = 4;
const player = readImage(path.join(ROOT, style.player.sheet));
const [cellW, cellH] = style.player.cell;
const standing = crop(player, 0, 0, cellW, cellH);
const panelW = Math.max(tw, old?.width ?? 0);
const panelH = Math.max(th, old?.height ?? 0, cellH);
const roomW = tw + cellW;
const sheet = blank((panelW * 2 + roomW + GAP * 4) * SCALE, (panelH + GAP * 2) * SCALE, [36, 32, 38, 255]);
const floor: Rgb = fromHex('#5c321f');
const panel = (x: number, w: number, colour: Rgb): void => {
  const bg = blank(w * SCALE, panelH * SCALE, [colour[0], colour[1], colour[2], 255]);
  blit(sheet, bg, x * SCALE, GAP * SCALE);
};
panel(GAP, panelW, [70, 64, 72]);
panel(GAP * 2 + panelW, panelW, [70, 64, 72]);
panel(GAP * 3 + panelW * 2, roomW, floor);
if (old !== undefined) blit(sheet, old, GAP * SCALE, (GAP + panelH - old.height) * SCALE, SCALE);
blit(sheet, art, (GAP * 2 + panelW) * SCALE, (GAP + panelH - th) * SCALE, SCALE);
const roomX = GAP * 3 + panelW * 2;
blit(sheet, art, roomX * SCALE, (GAP + panelH - th) * SCALE, SCALE);
blit(sheet, standing, (roomX + tw) * SCALE, (GAP + panelH - (style.player.feetRow + 1)) * SCALE, SCALE);
const comparePath = path.join(ROOT, 'art/inbox/out', `${name}-compare.png`);
writeImage(comparePath, sheet);

if (flags.has('--dry')) {
  console.log(`Dry run: ${fileName} was not written.`);
} else {
  if (old !== undefined) writeImage(path.join(ROOT, 'art/inbox/replaced', `${name}-${String(Date.now())}.png`), old);
  writeImage(spritePath, art);
  console.log(`Wrote src/game/room/sprites/${fileName} (${String(tw)}×${String(th)}).`);
}
console.log(`Compare (old | new | beside the player, ×${String(SCALE)}): ${path.relative(ROOT, comparePath)}`);
const issues = checkSprite(fileName, art, style);
for (const issue of issues) console.log(`${issue.severity}: ${issue.text}`);
if (issues.length === 0) console.log('Art check: no issues.');
