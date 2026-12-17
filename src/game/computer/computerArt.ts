import type Phaser from 'phaser';
import { TEXTURE_KEYS } from '../scenes/keys';
import { paintWallpaper, WALLPAPER } from './desktopWallpaper';

/**
 * Colours of the computer's retro desktop (STYLE_GUIDE.md §3.2, UI row, and
 * §6.2): a cream monitor bezel, a blue-grey desktop, grey windows with blue
 * title bars. Placeholder art; real sprites replace it under the same keys.
 */
export const OS_PALETTE = {
  bezel: 0xe0dfc0,
  bezelShade: 0xc5baa3,
  ink: 0x302616,
  desktop: 0x7e90c0,
  title: 0x5a78d2,
  window: 0xd5d1c8,
  highlight: 0xfffdf4,
  coin: 0xe9b636,
  led: 0x7ddc8a,
  red: 0xc0504d,
  blue: 0x6990c3,
  purple: 0x8c6bc8,
} as const;

const P = OS_PALETTE;

/** Desktop icons and the booster picture are UI art, drawn at ×2 (STYLE_GUIDE.md §4). */
export const UI_SCALE = 2;
export const ICON_SIZE = 24;
export const BOOSTER_SIZE = { width: 32, height: 44 } as const;

export type DesktopApp = 'rivals' | 'shop' | 'settings';

type Paint = (g: Phaser.GameObjects.Graphics) => void;

function draw(scene: Phaser.Scene, key: string, width: number, height: number, paint: Paint): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  paint(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

function box(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fill: number): void {
  g.fillStyle(P.ink);
  g.fillRect(x, y, w, h);
  g.fillStyle(fill);
  g.fillRect(x + 1, y + 1, w - 2, h - 2);
}

/** Texture keys only the computer uses, kept here so `keys.ts` stays untouched. */
export const DESKTOP_KEYS = {
  wallpaper: 'desktop-wallpaper',
  coin: 'desktop-coin',
  pack: 'desktop-pack',
  /** The 24 × 24 icon shown in the column while a window is open. */
  smallIcon: (app: DesktopApp) => `desktop-icon-small-${app}`,
} as const;

/** Desktop icons are 32 × 32 at rest and 24 × 24 (`ICON_SIZE`) while a window is open, both at ×2 (Classic Desktop). */
export const DESKTOP_ICON_SIZE = 32;

/** Colours of the Classic Desktop shell (2026-12-17): the top strip, window frame and icon art. */
export const DESKTOP_PALETTE = {
  strip: 0x312c50,
  cream: 0xf6ecd2,
  muted: 0xa9a3c9,
  titleBar: 0x4a62a8,
  frame: 0xefe3c4,
  select: 0x8fa6e8,
  selectEdge: 0xc7d3f5,
  cardBlue: 0x4a64b4,
  outline: 0x32243c,
  ivory: 0xfff2cc,
  coral: 0xe75849,
  honey: 0xffbc69,
} as const;

const D = DESKTOP_PALETTE;

/** Clip the corners by one pixel and leave a dark lip below each card. */
function paintRivals(g: Phaser.GameObjects.Graphics, small: boolean): void {
  const width = small ? 13 : 17;
  const height = small ? 17 : 22;
  function card(x: number, y: number, face: number, shade: number): void {
    g.fillStyle(D.outline);
    g.fillRect(x + 1, y, width - 2, height + 1);
    g.fillRect(x, y + 1, width, height - 1);
    g.fillStyle(D.ivory);
    g.fillRect(x + 1, y + 1, width - 2, height - 2);
    g.fillStyle(shade);
    g.fillRect(x + 2, y + 2, width - 4, height - 4);
    g.fillStyle(face);
    g.fillRect(x + 2, y + 2, width - 5, height - 6);
    g.fillStyle(P.highlight);
    g.fillRect(x + 3, y + 3, 2, 1);
  }
  card(1, small ? 5 : 8, D.coral, 0xa43849);
  g.fillStyle(D.honey);
  const r = small ? 2 : 3;
  for (let i = -r; i <= r; i++) {
    const dx = r - Math.abs(i);
    g.fillRect((small ? 6 : 8) - dx, (small ? 13 : 19) + i, dx * 2 + 1, 1);
  }
  const x = small ? 10 : 14;
  card(x, 2, 0x4368bd, 0x283971);
  // A four-point glint on the blue card.
  const cx = x + Math.floor(width / 2);
  const cy = 2 + Math.floor(height / 2);
  g.fillStyle(D.ivory);
  g.fillRect(cx - r - 1, cy, r * 2 + 3, 1);
  g.fillRect(cx, cy - r - 2, 1, r * 2 + 5);
  g.fillRect(cx - 1, cy - 1, 3, 3);
  g.fillStyle(D.honey);
  g.fillRect(cx, cy, 1, 1);
}

function paintShop(g: Phaser.GameObjects.Graphics, small: boolean): void {
  const size = small ? ICON_SIZE : DESKTOP_ICON_SIZE;
  const stripe = 4;
  const count = small ? 5 : 7;
  const top = small ? 3 : 4;
  const sill = small ? 9 : 12;
  const bottom = size - 2;
  const door = small ? 6 : 8;
  box(g, 3, sill, size - 6, bottom - sill, D.ivory);
  g.fillStyle(0xd98a55);
  g.fillRect(4, sill, size - 8, 3);
  g.fillRect(4, bottom - 3, size - 8, 2);
  box(g, 5, sill + 4, door, bottom - sill - 4, 0x844158);
  g.fillStyle(D.honey);
  g.fillRect(door + 2, sill + (small ? 7 : 10), 1, 2);
  const wx = 6 + door;
  box(g, wx, sill + 4, size - wx - 5, small ? 6 : 9, 0x55a6bf);
  g.fillStyle(0xbbeeed);
  g.fillRect(wx + 1, sill + 5, size - wx - 7, small ? 2 : 4);
  g.fillStyle(P.highlight);
  g.fillRect(wx + 1, sill + 5, 2, 1);
  // Scalloped striped canopy, with a shaded fold under each stripe.
  g.fillStyle(D.outline);
  g.fillRect(2, top - 1, size - 4, 1);
  g.fillRect(1, top, size - 2, sill - top + 1);
  for (let i = 0; i < count; i++) {
    const x = 2 + stripe * i;
    g.fillStyle(D.outline);
    g.fillRect(x + 1, sill + 1, 2, 1);
    g.fillStyle(i % 2 ? 0xe2b784 : 0xad3443);
    g.fillRect(x, top, stripe, sill - top);
    g.fillRect(x + 1, sill, 2, 1);
    g.fillStyle(i % 2 ? D.ivory : D.coral);
    g.fillRect(x, top, stripe, sill - top - 2);
    g.fillStyle(i % 2 ? P.highlight : 0xff9573);
    g.fillRect(x, top, stripe, 1);
  }
}

/** Eight teeth cut on the pixel grid. The light rim faces the upper left. */
function paintGear(g: Phaser.GameObjects.Graphics, small: boolean): void {
  const size = small ? ICON_SIZE : DESKTOP_ICON_SIZE;
  const c = size / 2;
  const radius = small ? 8 : 11;
  const arm = small ? 2 : 3;
  const hole = small ? 3 : 4;
  function inside(x: number, y: number): boolean {
    const a = Math.abs(x - c + 0.5);
    const b = Math.abs(y - c + 0.5);
    return a * a + b * b <= radius * radius ||
      (Math.min(a, b) < arm && Math.max(a, b) < c - 1) ||
      (Math.abs(a - b) <= arm && a + b <= (small ? 15 : 20));
  }
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if (!inside(x, y)) continue;
      const d = Math.hypot(x - c + 0.5, y - c + 0.5);
      let colour: number = 0xb5c9de;
      if (d < hole) colour = 0x51446f;
      else if (d < hole + 1 || !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) colour = D.outline;
      else if (d < hole + 2) colour = x + y < size ? 0x687298 : P.highlight;
      else if (!inside(x + 2, y + 2)) colour = 0x687298;
      else if (!inside(x - 2, y - 2)) colour = P.highlight;
      g.fillStyle(colour);
      g.fillRect(x, y, 1, 1);
    }
  }
}

const ICON_PAINTERS: Record<DesktopApp, (g: Phaser.GameObjects.Graphics, small: boolean) => void> = {
  rivals: paintRivals,
  shop: paintShop,
  settings: paintGear,
};

function makeWallpaper(scene: Phaser.Scene): void {
  if (scene.textures.exists(DESKTOP_KEYS.wallpaper)) return;
  const texture = scene.textures.createCanvas(DESKTOP_KEYS.wallpaper, WALLPAPER.width, WALLPAPER.height);
  if (texture === null) return;
  texture.context.putImageData(new ImageData(paintWallpaper(), WALLPAPER.width, WALLPAPER.height), 0, 0);
  texture.refresh();
}

export function makeComputerTextures(scene: Phaser.Scene): void {
  makeWallpaper(scene);
  for (const app of Object.keys(ICON_PAINTERS) as DesktopApp[]) {
    draw(scene, TEXTURE_KEYS.desktopIcon(app), DESKTOP_ICON_SIZE, DESKTOP_ICON_SIZE, (g) => {
      ICON_PAINTERS[app](g, false);
    });
    draw(scene, DESKTOP_KEYS.smallIcon(app), ICON_SIZE, ICON_SIZE, (g) => {
      ICON_PAINTERS[app](g, true);
    });
  }
  // The top strip's coin (10 × 10) and booster (9 × 13).
  draw(scene, DESKTOP_KEYS.coin, 10, 10, (g) => {
    g.fillStyle(P.ink);
    g.fillRect(2, 0, 6, 10);
    g.fillRect(0, 2, 10, 6);
    g.fillRect(1, 1, 8, 8);
    g.fillStyle(P.coin);
    g.fillRect(2, 1, 6, 8);
    g.fillRect(1, 2, 8, 6);
    g.fillStyle(0xfff0a8);
    g.fillRect(2, 2, 2, 1);
    g.fillStyle(0xb7801c);
    g.fillRect(4, 3, 2, 4);
  });
  draw(scene, DESKTOP_KEYS.pack, 9, 13, (g) => {
    box(g, 0, 1, 9, 11, D.cardBlue);
    g.fillStyle(P.window);
    g.fillRect(1, 0, 7, 2);
    g.fillRect(1, 11, 7, 2);
    g.fillStyle(P.highlight);
    g.fillRect(2, 5, 5, 2);
    g.fillRect(4, 4, 1, 4);
  });
  // A booster pack: crimped foil ends, a coloured band and a star.
  draw(scene, TEXTURE_KEYS.booster, BOOSTER_SIZE.width, BOOSTER_SIZE.height, (g) => {
    const { width: w, height: h } = BOOSTER_SIZE;
    box(g, 0, 3, w, h - 6, P.purple);
    g.fillStyle(P.window);
    g.fillRect(1, 0, w - 2, 4);
    g.fillRect(1, h - 4, w - 2, 4);
    g.fillStyle(P.ink);
    for (let x = 2; x < w - 2; x += 3) {
      g.fillRect(x, 0, 1, 3);
      g.fillRect(x, h - 3, 1, 3);
    }
    g.fillStyle(P.title);
    g.fillRect(1, 15, w - 2, 12);
    g.fillStyle(P.coin);
    g.fillRect(14, 16, 4, 10);
    g.fillRect(11, 19, 10, 4);
    g.fillStyle(P.highlight);
    g.fillRect(3, 6, 2, 6);
    g.fillRect(3, 30, 2, 8);
  });
}
