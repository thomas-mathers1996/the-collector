/**
 * Reads the art bible's numbers from `art/style.json` (art/README.md).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fromHex, type Rgb } from './png';

export const ROOT = path.resolve(import.meta.dirname, '../../..');
export const SPRITES_DIR = path.join(ROOT, 'src/game/room/sprites');
export const STYLE_FILE = path.join(ROOT, 'art/style.json');

/** A size: an exact number or an inclusive [min, max] range. */
export type Span = number | readonly [number, number];

export interface SizeType {
  readonly name: string;
  readonly footprint?: readonly [number, number];
  readonly sprite: readonly [Span, Span];
}

export interface Style {
  readonly player: { readonly cell: readonly [number, number]; readonly feetRow: number; readonly sheet: string };
  readonly limits: { readonly maxColours: number; readonly offPaletteDistance: number; readonly maxOffPaletteShare: number };
  readonly palette: { readonly status: 'proposed' | 'locked'; readonly colours: readonly string[] };
  readonly sizeTypes: Readonly<Record<string, SizeType>>;
  readonly pieceTypes: Readonly<Record<string, string>>;
}

export function loadStyle(file = STYLE_FILE): Style {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as Style;
}

export function paletteRgb(style: Style): Rgb[] {
  return style.palette.colours.map(fromHex);
}

export function inSpan(value: number, span: Span): boolean {
  return typeof span === 'number' ? value === span : value >= span[0] && value <= span[1];
}

export function spanText(span: Span): string {
  return typeof span === 'number' ? String(span) : `${String(span[0])}–${String(span[1])}`;
}
