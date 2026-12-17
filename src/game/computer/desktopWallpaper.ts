/** Porch Light, below the 44 px status strip. The scenery uses larger pixel
 * clusters than the shortcuts so the hillside stays in the background. */
export const WALLPAPER = { width: 588, height: 290 } as const;

export function paintWallpaper(): Uint8ClampedArray<ArrayBuffer> {
  const { width, height } = WALLPAPER;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const ink = 0x303661;
  function rect(x: number, y: number, w: number, h: number, colour = ink): void {
    const rgba = [colour >> 16, (colour >> 8) & 255, colour & 255, 255];
    for (let row = y; row < y + h; row++) {
      for (let col = x; col < x + w; col++) pixels.set(rgba, (row * width + col) * 4);
    }
  }

  // Each pair gives the left edge and height of a stair step down to the base.
  function layer(colour: number, steps: readonly [number, number][]): void {
    for (const [i, [x, y]] of steps.entries()) {
      const end = steps[i + 1]?.[0] ?? width;
      rect(x, y, end - x, height - y, colour);
    }
  }
  rect(0, 0, width, height, 0x9094d1);
  layer(0xd79aa9, [
    [0, 226], [48, 228], [124, 226], [204, 224], [244, 221],
    [284, 224], [356, 222], [394, 220], [420, 222], [456, 218],
  ]);
  layer(0x6e7eb6, [
    [0, 234], [10, 232], [22, 230], [44, 232], [54, 236], [88, 238],
    [118, 234], [136, 232], [160, 236], [180, 232], [204, 230], [218, 228],
    [244, 224], [280, 226], [292, 228], [318, 232], [340, 234], [354, 230],
    [378, 226], [392, 224], [404, 226], [414, 228], [430, 226], [448, 224],
  ]);
  layer(ink, [
    [0, 270], [6, 268], [28, 266], [60, 264], [78, 262], [100, 260],
    [126, 258], [150, 256], [170, 254], [194, 252], [222, 250], [244, 248],
    [278, 246], [296, 244], [318, 242], [340, 238], [362, 236], [382, 234],
    [400, 232], [420, 230], [436, 226], [448, 224], [460, 222], [478, 220],
    [488, 218], [548, 216], [570, 214],
  ]);

  function pine(x: number, base: number, size: number): void {
    const branches = [1, 3, 5, 3, 5, 7, 5, 7, 9, 7, 9, 11];
    branches.forEach((w, i) => {
      rect(x - Math.floor(w / 2) * size, base + (i - 14) * size, w * size, size);
    });
    rect(x, base - 2 * size, size, 3 * size);
  }
  pine(466, 222, 3);
  pine(544, 218, 2);
  rect(488, 202, 38, 18);
  rect(516, 186, 6, 14);
  for (let i = 0; i < 11; i++) rect(506 - i * 2, 184 + i * 2, 2 + i * 4, 2);
  for (const x of [494, 508]) rect(x, 206, 6, 6, 0xffbc69);
  return pixels;
}
