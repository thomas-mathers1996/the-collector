import type Phaser from 'phaser';
import { TEXTURE_KEYS } from '../scenes/keys';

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

export function makeComputerTextures(scene: Phaser.Scene): void {
  // Rivals: two duelling faces, one red and one blue, with a spark between them.
  draw(scene, TEXTURE_KEYS.desktopIcon('rivals'), ICON_SIZE, ICON_SIZE, (g) => {
    box(g, 0, 2, ICON_SIZE, ICON_SIZE - 2, P.window);
    g.fillStyle(P.title);
    g.fillRect(1, 3, ICON_SIZE - 2, 3);
    box(g, 3, 9, 7, 9, P.red);
    box(g, 14, 9, 7, 9, P.blue);
    g.fillStyle(P.highlight);
    g.fillRect(5, 12, 1, 2);
    g.fillRect(18, 12, 1, 2);
    g.fillStyle(P.coin);
    g.fillRect(11, 11, 2, 2);
    g.fillRect(11, 15, 2, 2);
    g.fillRect(10, 13, 4, 2);
  });
  // Shop: a booster with a gold coin in front of it.
  draw(scene, TEXTURE_KEYS.desktopIcon('shop'), ICON_SIZE, ICON_SIZE, (g) => {
    box(g, 4, 0, 13, 20, P.purple);
    g.fillStyle(P.highlight);
    g.fillRect(5, 2, 11, 1);
    g.fillRect(5, 17, 11, 1);
    g.fillStyle(P.coin);
    g.fillRect(9, 7, 3, 5);
    g.fillStyle(P.ink);
    g.fillCircle(17, 17, 6);
    g.fillStyle(P.coin);
    g.fillCircle(17, 17, 5);
    g.fillStyle(P.ink);
    g.fillRect(16, 14, 2, 6);
  });
  // Settings: a grey gear.
  draw(scene, TEXTURE_KEYS.desktopIcon('settings'), ICON_SIZE, ICON_SIZE, (g) => {
    const c = ICON_SIZE / 2;
    g.fillStyle(P.ink);
    for (const [dx, dy] of [[0, -9], [0, 9], [-9, 0], [9, 0], [-6, -6], [6, -6], [-6, 6], [6, 6]] as const) g.fillRect(c + dx - 2, c + dy - 2, 4, 4);
    g.fillCircle(c, c, 8);
    g.fillStyle(P.window);
    for (const [dx, dy] of [[0, -9], [0, 9], [-9, 0], [9, 0], [-6, -6], [6, -6], [-6, 6], [6, 6]] as const) g.fillRect(c + dx - 1, c + dy - 1, 2, 2);
    g.fillCircle(c, c, 7);
    g.fillStyle(P.ink);
    g.fillCircle(c, c, 3);
    g.fillStyle(P.desktop);
    g.fillCircle(c, c, 2);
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
