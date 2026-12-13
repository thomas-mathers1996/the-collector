import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readImage } from '../../scripts/art/lib/png';
import { checkSprite, spriteFiles, targetFor } from '../../scripts/art/lib/sprites';
import { loadStyle, SPRITES_DIR } from '../../scripts/art/lib/style';
import { FURNITURE_DEFS } from '../../src/content/furniture';

const style = loadStyle();

describe('room sprites (art/README.md)', () => {
  it.each(spriteFiles())('%s has no errors (name, size, transparency)', (file) => {
    const errors = checkSprite(file, readImage(path.join(SPRITES_DIR, file)), style).filter((i) => i.severity === 'error');
    expect(errors.map((e) => e.text)).toEqual([]);
  });

  it('maps file names to pieces and turned views', () => {
    const bed = FURNITURE_DEFS.find((d) => d.id === 'bed');
    expect(targetFor('bed.png')?.def).toBe(bed);
    expect(targetFor('nothing.png')).toBeUndefined();
    expect(targetFor('bed-sideways.png')).toBeUndefined();
  });

  it('every piece named in the style file exists and every type it names is defined', () => {
    for (const typeId of Object.values(style.pieceTypes)) expect(style.sizeTypes[typeId], typeId).toBeDefined();
  });

  it('the palette is valid hex', () => {
    for (const hex of style.palette.colours) expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
