import { describe, expect, it } from 'vitest';
import { paintWallpaper, WALLPAPER } from '../../src/game/computer/desktopWallpaper';

function pixel(pixels: Uint8ClampedArray, x: number, y: number): number {
  const i = (y * WALLPAPER.width + x) * 4;
  return ((pixels[i] ?? 0) << 16) | ((pixels[i + 1] ?? 0) << 8) | (pixels[i + 2] ?? 0);
}

describe('desktop wallpaper', () => {
  it('fills the screen below the top strip at ×2, every pixel opaque', () => {
    const pixels = paintWallpaper();
    expect(WALLPAPER.width * 2).toBe(1176);
    expect(WALLPAPER.height * 2).toBe(580);
    expect(pixels.length).toBe(WALLPAPER.width * WALLPAPER.height * 4);
    for (let i = 3; i < pixels.length; i += 4) expect(pixels[i]).toBe(255);
  });

  it('is the same every time', () => {
    expect(paintWallpaper()).toEqual(paintWallpaper());
  });

  it('keeps the shortcut area clear and both cabin windows lit', () => {
    const pixels = paintWallpaper();
    for (let y = 0; y < 220; y++) expect(pixel(pixels, 41, y)).toBe(0x9094d1);
    for (const x of [496, 510]) expect(pixel(pixels, x, 208)).toBe(0xffbc69);
    expect(pixel(pixels, 504, 208)).toBe(0x303661);
  });
});
