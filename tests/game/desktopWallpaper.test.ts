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

  it('puts the pale sun about two thirds across, above the lake', () => {
    expect(pixel(paintWallpaper(), 403, 98)).toBe(0xfff0a8);
  });
});
