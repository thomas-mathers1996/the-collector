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
  cardRed: 0xd0504a,
  cardRedLight: 0xec8a74,
  cardBlue: 0x4a64b4,
  cardBlueLight: 0x8fb0e8,
  awning: 0xd8524c,
  shopWall: 0xe9c48a,
  shopDoor: 0x7a5a8a,
  glass: 0x8cc8e0,
  gear: 0xc4c0d0,
  gearShade: 0x8e8aa2,
  gearHole: 0x4a4560,
} as const;

const D = DESKTOP_PALETTE;

type Box = readonly [x: number, y: number, w: number, h: number];

/** Two overlapping cards: a red one behind, a blue one in front with a white cross. */
function paintRivals(g: Phaser.GameObjects.Graphics, small: boolean): void {
  const back: Box = small ? [1, 6, 11, 15] : [2, 8, 14, 20];
  const front: Box = small ? [9, 2, 13, 18] : [13, 2, 17, 24];
  const arm = small ? 3 : 4;
  box(g, back[0], back[1], back[2], back[3], D.cardRed);
  g.fillStyle(D.cardRedLight);
  g.fillRect(back[0] + 2, back[1] + 2, back[2] - 4, 1);
  g.fillStyle(P.highlight);
  g.fillRect(back[0] + 3, back[1] + Math.floor(back[3] / 2) - 1, small ? 2 : 3, small ? 2 : 3);
  // A one-pixel shadow under the front card.
  g.fillStyle(P.ink);
  g.fillRect(front[0] + 1, front[1] + front[3], front[2] - 1, 1);
  g.fillRect(front[0] + front[2], front[1] + 1, 1, front[3]);
  box(g, front[0], front[1], front[2], front[3], D.cardBlue);
  g.fillStyle(D.cardBlueLight);
  g.fillRect(front[0] + 2, front[1] + 2, front[2] - 4, 1);
  g.fillRect(front[0] + 2, front[1] + 2, 1, front[3] - 4);
  const cx = front[0] + Math.floor(front[2] / 2);
  const cy = front[1] + Math.floor(front[3] / 2);
  g.fillStyle(P.highlight);
  g.fillRect(cx - arm, cy, arm * 2 + 1, 1 + (small ? 0 : 1));
  g.fillRect(cx, cy - arm, 1 + (small ? 0 : 1), arm * 2 + 1);
}

/** A little shop: a striped awning over a wall with a door and a window. */
function paintShop(g: Phaser.GameObjects.Graphics, small: boolean): void {
  const s = small ? 24 : 32;
  const awningTop = small ? 2 : 3;
  const awningH = small ? 6 : 8;
  const stripe = small ? 3 : 4;
  const wallTop = awningTop + awningH;
  box(g, 3, wallTop, s - 6, s - wallTop - 1, D.shopWall);
  // Door and window.
  const doorW = small ? 6 : 8;
  const doorTop = wallTop + (small ? 4 : 5);
  box(g, 5, doorTop, doorW, s - 1 - doorTop, D.shopDoor);
  g.fillStyle(P.coin);
  g.fillRect(5 + doorW - 3, doorTop + (small ? 4 : 6), 1, 2);
  const winX = 5 + doorW + (small ? 2 : 3);
  const winW = s - 5 - winX;
  box(g, winX, wallTop + (small ? 3 : 4), winW, small ? 6 : 8, D.glass);
  g.fillStyle(P.highlight);
  g.fillRect(winX + 2, wallTop + (small ? 4 : 5), 2, 1);
  // Awning: ink outline, red and cream stripes, a notched edge.
  g.fillStyle(P.ink);
  g.fillRect(1, awningTop, s - 2, awningH + 1);
  for (let x = 2; x < s - 2; x += stripe) {
    g.fillStyle(Math.floor((x - 2) / stripe) % 2 === 0 ? D.awning : P.highlight);
    g.fillRect(x, awningTop + 1, Math.min(stripe, s - 2 - x), awningH - 1);
    g.fillRect(x + 1, awningTop + awningH, Math.min(stripe, s - 2 - x) - 2, 1);
  }
}

/** A grey gear with eight teeth and a dark hub. */
function paintGear(g: Phaser.GameObjects.Graphics, small: boolean): void {
  const s = small ? 24 : 32;
  const c = s / 2;
  const reach = small ? 9 : 12;
  const diag = small ? 6 : 9;
  const tooth = small ? 4 : 6;
  const body = small ? 8 : 11;
  const hub = small ? 3 : 4;
  const teeth = [[0, -reach], [0, reach], [-reach, 0], [reach, 0], [-diag, -diag], [diag, -diag], [-diag, diag], [diag, diag]] as const;
  g.fillStyle(P.ink);
  for (const [dx, dy] of teeth) g.fillRect(c + dx - tooth / 2, c + dy - tooth / 2, tooth, tooth);
  g.fillCircle(c, c, body);
  g.fillStyle(D.gear);
  for (const [dx, dy] of teeth) g.fillRect(c + dx - tooth / 2 + 1, c + dy - tooth / 2 + 1, tooth - 2, tooth - 2);
  g.fillCircle(c, c, body - 1);
  g.fillStyle(D.gearShade);
  g.fillCircle(c + 1, c + 1, hub + 2);
  g.fillStyle(P.ink);
  g.fillCircle(c, c, hub + 1);
  g.fillStyle(D.gearHole);
  g.fillCircle(c, c, hub);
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
