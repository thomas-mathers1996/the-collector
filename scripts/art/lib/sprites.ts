/**
 * The room's sprite files and the checks every one of them must pass
 * (art/README.md). Used by `npm run art:check`, `npm run art:import` and
 * `tests/art/sprites.test.ts`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { FURNITURE_DEFS, type FurnitureDef } from '../../../src/content/furniture';
import { alphaAt, colourCounts, fromHex, nearest, readImage, type Image } from './png';
import { SPRITES_DIR, inSpan, paletteRgb, spanText, type Style } from './style';

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Turned views (`<id>-<turn>.png`) live in a def's optional `turned` map; read loosely so this works before and after that field exists. */
type TurnedViews = Readonly<Record<string, Size | undefined>>;

function turnedViews(def: FurnitureDef): TurnedViews | undefined {
  return (def as { turned?: TurnedViews }).turned;
}

export interface SpriteTarget {
  readonly def: FurnitureDef;
  readonly turn: string | undefined;
  /** The size the PNG must have. */
  readonly size: Size;
}

/** What a sprite file name stands for, or undefined if it matches no piece. */
export function targetFor(fileName: string, defs: readonly FurnitureDef[] = FURNITURE_DEFS): SpriteTarget | undefined {
  const stem = fileName.replace(/\.png$/, '');
  const whole = defs.find((d) => d.id === stem);
  if (whole !== undefined) return { def: whole, turn: undefined, size: whole.sprite };
  const dash = stem.lastIndexOf('-');
  if (dash < 0) return undefined;
  const def = defs.find((d) => d.id === stem.slice(0, dash));
  const turn = stem.slice(dash + 1);
  const view = def === undefined ? undefined : turnedViews(def)?.[turn];
  return def === undefined || view === undefined ? undefined : { def, turn, size: view };
}

export function spriteFiles(dir = SPRITES_DIR): string[] {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
}

export type Severity = 'error' | 'warning';

export interface Issue {
  readonly severity: Severity;
  readonly text: string;
}

/** Opaque pixels with no opaque neighbour on any side: usually AI noise. */
export function strayPixels(image: Image): number {
  let count = 0;
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (alphaAt(image, x, y) === 0) continue;
      const lonely = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx = 0, dy = 0]) => alphaAt(image, x + dx, y + dy) === 0);
      if (lonely) count++;
    }
  }
  return count;
}

export function semiTransparentPixels(image: Image): number {
  let count = 0;
  for (let i = 3; i < image.data.length; i += 4) {
    const a = image.data[i] ?? 0;
    if (a !== 0 && a !== 255) count++;
  }
  return count;
}

/**
 * Checks one sprite. Errors break the game or the look outright (wrong size,
 * unknown name, half-transparent pixels); warnings are for a person to judge.
 */
export function checkSprite(fileName: string, image: Image, style: Style, defs: readonly FurnitureDef[] = FURNITURE_DEFS): Issue[] {
  const issues: Issue[] = [];
  const target = targetFor(fileName, defs);
  if (target === undefined) {
    issues.push({ severity: 'error', text: 'matches no furniture id (or turned view), so the game ignores it' });
  } else if (image.width !== target.size.width || image.height !== target.size.height) {
    issues.push({
      severity: 'error',
      text: `is ${String(image.width)}×${String(image.height)}, its def says ${String(target.size.width)}×${String(target.size.height)}`,
    });
  }
  const semi = semiTransparentPixels(image);
  if (semi > 0) issues.push({ severity: 'error', text: `${String(semi)} half-transparent pixels (pixel art is fully opaque or fully clear)` });

  const counts = colourCounts(image);
  if (counts.size > style.limits.maxColours) {
    issues.push({ severity: 'warning', text: `${String(counts.size)} colours (limit ${String(style.limits.maxColours)}): looks noisy or blurred` });
  }
  const palette = paletteRgb(style);
  let opaque = 0;
  let off = 0;
  for (const [hex, n] of counts) {
    opaque += n;
    if (nearest(fromHex(hex), palette).distance > style.limits.offPaletteDistance) off += n;
  }
  if (opaque > 0 && off / opaque > style.limits.maxOffPaletteShare) {
    issues.push({ severity: 'warning', text: `${String(Math.round((off / opaque) * 100))}% of pixels are off the ${style.palette.status} palette` });
  }
  const stray = strayPixels(image);
  if (stray > 0) issues.push({ severity: 'warning', text: `${String(stray)} stray single pixels` });

  if (target !== undefined && target.turn === undefined) {
    const typeId = style.pieceTypes[target.def.id];
    const type = typeId === undefined ? undefined : style.sizeTypes[typeId];
    if (type !== undefined && !(inSpan(target.size.width, type.sprite[0]) && inSpan(target.size.height, type.sprite[1]))) {
      issues.push({
        severity: 'warning',
        text: `def size ${String(target.size.width)}×${String(target.size.height)} is not the size standard for "${type.name}" (${spanText(type.sprite[0])}×${spanText(type.sprite[1])})`,
      });
    }
  }
  return issues;
}

export function checkAllSprites(style: Style, dir = SPRITES_DIR): { file: string; issues: Issue[] }[] {
  return spriteFiles(dir).map((file) => ({ file, issues: checkSprite(file, readImage(path.join(dir, file)), style) }));
}
