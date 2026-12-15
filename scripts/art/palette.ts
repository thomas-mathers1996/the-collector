/**
 * Exports the art bible's palette (art/style.json) for drawing tools:
 * `art/palette.gpl` (Aseprite, GIMP, LibreSprite, Pixelorama: load it as a
 * palette) and `art/palette.png` (a swatch sheet, 16 pixels a colour).
 *
 * Usage:
 *   npm run art:palette                 write the two files
 *   npm run art:palette -- --propose 40 print a palette reduced from today's sprites, to compare or paste into style.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { blank, colourCounts, fromHex, kMeans, readImage, toHex, writeImage } from './lib/png';
import { spriteFiles } from './lib/sprites';
import { ROOT, SPRITES_DIR, loadStyle } from './lib/style';

const proposeAt = process.argv.indexOf('--propose');
if (proposeAt >= 0) {
  const k = Number(process.argv[proposeAt + 1] ?? 40);
  const all = new Map<string, number>();
  for (const file of spriteFiles()) {
    for (const [hex, n] of colourCounts(readImage(path.join(SPRITES_DIR, file)))) all.set(hex, (all.get(hex) ?? 0) + n);
  }
  console.log(`${String(all.size)} colours in today's sprites, reduced to ${String(k)}:`);
  console.log(JSON.stringify(kMeans(all, k).map(toHex)));
} else {
  const style = loadStyle();
  const colours = style.palette.colours;
  const lines = ['GIMP Palette', 'Name: The Collector', 'Columns: 8', '#'];
  for (const hex of colours) {
    const [r, g, b] = fromHex(hex);
    lines.push(`${String(r).padStart(3)} ${String(g).padStart(3)} ${String(b).padStart(3)}\t${hex}`);
  }
  fs.writeFileSync(path.join(ROOT, 'art/palette.gpl'), `${lines.join('\n')}\n`);

  const cell = 16;
  const columns = 8;
  const sheet = blank(columns * cell, Math.ceil(colours.length / columns) * cell);
  colours.forEach((hex, i) => {
    const [r, g, b] = fromHex(hex);
    for (let y = 0; y < cell; y++) {
      for (let x = 0; x < cell; x++) {
        sheet.data.set([r, g, b, 255], (((Math.floor(i / columns) * cell) + y) * sheet.width + (i % columns) * cell + x) * 4);
      }
    }
  });
  writeImage(path.join(ROOT, 'art/palette.png'), sheet);
  console.log(`Wrote art/palette.gpl and art/palette.png (${String(colours.length)} colours, ${style.palette.status}).`);
}
