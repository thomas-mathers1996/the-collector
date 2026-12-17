/**
 * The computer's desktop wallpaper (Classic Desktop, 2026-12-17): an original
 * pixel sunset over a lake, with layered mountains, pines and a small lit
 * cabin. It is drawn once, pixel by pixel, from fixed shapes and a hash, so it
 * is the same every time. No Phaser here: `paintWallpaper` returns RGBA pixels
 * that `computerArt.ts` puts on a canvas texture, shown at ×2.
 */

/** The wallpaper fills the screen below the 44 px top strip: 1176 × 580 game pixels at ×2. */
export const WALLPAPER = { width: 588, height: 290 } as const;

const SKY: readonly { from: number; color: number }[] = [
  { from: 0, color: 0x5c5fa8 },
  { from: 18, color: 0x6e6db4 },
  { from: 30, color: 0x8679bd },
  { from: 42, color: 0x9f86c2 },
  { from: 56, color: 0xbb92c0 },
  { from: 72, color: 0xd89cb6 },
  { from: 88, color: 0xeda7a6 },
  { from: 102, color: 0xf6b596 },
  { from: 116, color: 0xf9c48f },
  { from: 130, color: 0xfbd18e },
];

const C = {
  star: 0xfff4cc,
  sun: 0xfff0a8,
  sunRim: 0xfde3a0,
  cloudHigh: 0xf0b6c8,
  cloudHighShade: 0xd696b6,
  cloudLow: 0xfcd3b8,
  cloudLowShade: 0xf0a9a8,
  farHills: 0xc48eab,
  farRim: 0xdba3b3,
  midHills: 0x93709f,
  nearHills: 0x6d5d8e,
  lake: 0x8070a3,
  lakeLight: 0x9686b6,
  lakeDark: 0x6e6194,
  shoreShadow: 0x6a5c8f,
  glint: 0xfbd28e,
  glintSoft: 0xf3b392,
  backPines: 0x3b3460,
  ground: 0x2c2746,
  roof: 0x8a4b5c,
  roofLight: 0xa55e6c,
  wall: 0x4a3b55,
  window: 0xf8c96a,
  firefly: 0xf8d77a,
} as const;

/** Sun centre and radius, about 68% across the screen and just above the mountains. */
const SUN = { x: 403, y: 98, r: 36 } as const;
const LAKE_TOP = 164;

/** A fixed hash of a point to [0, 1): the wallpaper's only "randomness". */
function hash(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

class Canvas {
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;

  constructor(readonly width: number, readonly height: number) {
    this.pixels = new Uint8ClampedArray(width * height * 4);
  }

  set(x: number, y: number, color: number): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = (y * this.width + x) * 4;
    this.pixels[i] = (color >> 16) & 0xff;
    this.pixels[i + 1] = (color >> 8) & 0xff;
    this.pixels[i + 2] = color & 0xff;
    this.pixels[i + 3] = 0xff;
  }

  rect(x: number, y: number, w: number, h: number, color: number): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, color);
  }
}

/** The top of the foreground: low along the shore, rising into the pine slopes at both sides. */
function groundTop(x: number): number {
  let top = 230 + Math.round(2 * Math.sin(x * 0.07));
  if (x < 84) top -= Math.round((84 - x) * 0.9);
  if (x > 470) top -= Math.round((x - 470) * 0.6);
  return top;
}

/** A stepped ridge line: the height changes only every `step` columns, like hand-placed pixels. */
function ridge(x: number, base: number, amp: number, phase: number, step: number): number {
  const sx = Math.floor(x / step) * step;
  const wave = Math.sin(sx * 0.021 + phase) * 0.6 + Math.sin(sx * 0.053 + phase * 2.3) * 0.3 + Math.sin(sx * 0.11 + phase * 0.7) * 0.1;
  return Math.round(base - amp * (0.5 + 0.5 * wave));
}

function paintSky(c: Canvas): void {
  for (const [i, band] of SKY.entries()) {
    const to = SKY[i + 1]?.from ?? LAKE_TOP;
    c.rect(0, band.from, c.width, to - band.from, band.color);
    // A checker row where two bands meet, so the steps read as pixel dithering.
    const above = SKY[i - 1];
    if (above !== undefined) for (let x = band.from % 2; x < c.width; x += 2) c.set(x, band.from, above.color);
  }
  for (let y = 0; y < 60; y++) for (let x = 0; x < c.width; x++) if (hash(x, y, 1) < 0.004) c.set(x, y, C.star);
  for (const [x, y] of [[18, 11], [78, 14], [157, 8], [218, 70], [2, 61], [300, 20], [470, 10], [545, 36]] as const) {
    c.set(x, y, C.star);
    c.set(x - 1, y, C.star);
    c.set(x + 1, y, C.star);
    c.set(x, y - 1, C.star);
    c.set(x, y + 1, C.star);
  }
}

function paintSun(c: Canvas): void {
  for (let dy = -SUN.r; dy <= SUN.r; dy++) {
    const half = Math.round(Math.sqrt(SUN.r * SUN.r - dy * dy));
    c.rect(SUN.x - half, SUN.y + dy, half * 2 + 1, 1, C.sun);
    c.set(SUN.x - half, SUN.y + dy, C.sunRim);
    c.set(SUN.x + half, SUN.y + dy, C.sunRim);
  }
}

/** A flat-bottomed stepped cloud: a short top row, wider middle rows and a shaded base. */
function cloud(c: Canvas, x: number, y: number, w: number): void {
  const high = y < 60;
  const light = high ? C.cloudHigh : C.cloudLow;
  const shade = high ? C.cloudHighShade : C.cloudLowShade;
  const at = (f: number): number => x + Math.round(w * f);
  c.rect(at(0.3), y, at(0.62) - at(0.3), 2, light);
  c.rect(at(0.12), y + 2, at(0.88) - at(0.12), 2, light);
  c.rect(x, y + 4, w, 2, light);
  c.rect(at(0.18), y + 6, w - Math.round(w * 0.18), 2, shade);
}

function paintClouds(c: Canvas): void {
  cloud(c, 158, 24, 74);
  cloud(c, 180, 36, 42);
  cloud(c, 49, 50, 36);
  cloud(c, 500, 30, 88);
  cloud(c, 470, 46, 76);
  cloud(c, 520, 60, 68);
  cloud(c, 243, 68, 86);
  cloud(c, 300, 96, 52);
  cloud(c, 455, 108, 40);
}

function paintMountains(c: Canvas): void {
  for (let x = 0; x < c.width; x++) {
    const far = ridge(x, 140, 34, 0.4, 3);
    c.rect(x, far, 1, LAKE_TOP - far, C.farHills);
    c.set(x, far, C.farRim);
    const mid = ridge(x, 158, 24, 2.1, 4);
    c.rect(x, mid, 1, LAKE_TOP - mid, C.midHills);
    const near = ridge(x, 166, 14, 4.2, 5);
    if (near < LAKE_TOP) c.rect(x, near, 1, LAKE_TOP - near, C.nearHills);
  }
}

function paintLake(c: Canvas): void {
  for (let y = LAKE_TOP; y < c.height; y++) {
    const d = y - LAKE_TOP;
    for (let x = 0; x < c.width; x++) {
      const streak = hash(Math.floor(x / 7), y, 2);
      let color: number = streak < 0.1 ? C.lakeLight : streak > 0.92 ? C.lakeDark : C.lake;
      // The hills' shadow along the far shore, with a broken edge.
      if (d < 4 || (d < 7 && hash(Math.floor(x / 4), y, 3) < 0.5)) color = C.shoreShadow;
      c.set(x, y, color);
    }
    // The sun's path on the water: stripes that narrow and break up towards the viewer.
    if (d >= 3 && d % 3 !== 2) {
      const half = Math.max(8, 46 - Math.round(d * 0.45));
      for (let x = SUN.x - half; x <= SUN.x + half; x++) {
        const h = hash(Math.floor(x / 5), y, 4);
        if (h < 0.42) c.set(x, y, C.glint);
        else if (h < 0.58) c.set(x, y, C.glintSoft);
      }
    }
  }
}

/** A stepped pine: tiers that widen downwards, each starting a little narrower than the last ended. */
function pine(c: Canvas, cx: number, top: number, height: number, color: number): void {
  for (let r = 0; r < height; r++) {
    const tier = r % 8;
    const half = Math.floor(r * 0.22) + Math.floor(tier * 0.5);
    c.rect(cx - half, top + r, half * 2 + 1, 1, color);
  }
  c.rect(cx, top - 2, 1, 2, color);
}

function paintPines(c: Canvas, color: number, trees: readonly (readonly [number, number])[]): void {
  for (const [x, top] of trees) pine(c, x, top, groundTop(x) - top + 6, color);
}

function paintGround(c: Canvas): void {
  for (let x = 0; x < c.width; x++) {
    const top = groundTop(x);
    c.rect(x, top, 1, c.height - top, C.ground);
    // Grass and reeds along the edge.
    const h = hash(x, 0, 5);
    if (h < 0.3) c.rect(x, top - 1 - Math.floor(h * 14), 1, 1 + Math.floor(h * 14), C.ground);
  }
}

function paintCabin(c: Canvas): void {
  const left = 160;
  const right = 200;
  const eaves = 181;
  // A jetty under the cabin, reaching into the lake.
  c.rect(146, 208, 92, 5, C.ground);
  for (const x of [150, 172, 196, 222, 234]) c.rect(x, 213, 2, 18, C.ground);
  // Chimney, then the roof over it.
  c.rect(191, 158, 5, 16, C.ground);
  for (let y = 156; y <= eaves; y++) {
    const half = Math.round((y - 156) * 0.95) + 1;
    c.rect(180 - half, y, half * 2 + 1, 1, C.ground);
    if (half > 1) c.rect(180 - half + 1, y, half * 2 - 1, 1, y < 160 ? C.roofLight : C.roof);
  }
  c.rect(left - 2, eaves, right - left + 5, 2, C.ground);
  c.rect(left, eaves + 2, right - left + 1, 208 - eaves - 2, C.wall);
  c.rect(left, eaves + 2, 1, 208 - eaves - 2, C.ground);
  c.rect(right, eaves + 2, 1, 208 - eaves - 2, C.ground);
  for (const wx of [165, 185]) {
    c.rect(wx - 1, 188, 12, 11, C.ground);
    c.rect(wx, 189, 10, 9, C.window);
    c.rect(wx + 4, 189, 2, 9, C.wall);
    c.rect(wx, 193, 10, 1, C.wall);
  }
  // The lit windows' reflection below the jetty.
  for (const [x, y] of [[166, 216], [170, 218], [187, 216], [191, 219], [168, 221], [189, 222]] as const) c.rect(x, y, 3, 1, C.glintSoft);
}

function paintFireflies(c: Canvas): void {
  for (const [x, y] of [[40, 200], [96, 232], [128, 250], [262, 236], [318, 262], [404, 244], [452, 228], [520, 214], [560, 250], [220, 270]] as const) {
    if (y > groundTop(x) + 3) c.set(x, y, C.firefly);
  }
}

/** The wallpaper's pixels, RGBA, row by row (`WALLPAPER.width` × `WALLPAPER.height`). Always the same. */
export function paintWallpaper(): Uint8ClampedArray<ArrayBuffer> {
  const c = new Canvas(WALLPAPER.width, WALLPAPER.height);
  paintSky(c);
  paintSun(c);
  paintClouds(c);
  paintMountains(c);
  paintLake(c);
  paintPines(c, C.backPines, [[10, 96], [30, 112], [48, 130], [66, 150], [92, 172], [120, 186], [470, 150], [492, 138], [512, 128], [540, 120], [566, 112], [584, 104]]);
  paintGround(c);
  paintPines(c, C.ground, [[4, 78], [20, 92], [38, 116], [58, 140], [82, 164], [110, 180], [134, 190], [244, 196], [480, 160], [500, 146], [526, 134], [554, 118], [576, 128]]);
  paintCabin(c);
  paintFireflies(c);
  return c.pixels;
}
