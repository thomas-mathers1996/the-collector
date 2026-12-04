import type Phaser from 'phaser';
import type { Rarity } from '../../engine';
import { TEXTURE_KEYS } from '../scenes/keys';

/**
 * A rarity symbol for each card, as in trading card games: a circle for
 * common, a diamond for uncommon and a star for rare. The shape tells them
 * apart without colour; the colour matches `RARITY_COLOR` (lavender, blue,
 * gold). 9×9 pixel art drawn at ×2, like the status icons.
 */
export const RARITY_ICON_SIZE = 9;
export const RARITY_ICON_SCALE = 2;

const OUTLINE = 0x2a2238;

/** `o` outline, `f` fill, `h` highlight, `s` shade, `.` transparent. */
const SHAPES: Record<Rarity, readonly string[]> = {
  common: ['...ooo...', '.oohffoo.', '.ohffffo.', 'ohfffffso', 'offfffffo', 'offffffso', '.offfsso.', '.oosssoo.', '...ooo...'],
  uncommon: ['....o....', '...oho...', '..ohffo..', '.ohffffo.', 'ohffffffo', '.offffso.', '..offso..', '...oso...', '....o....'],
  rare: ['....o....', '...oho...', 'oooohfooo', 'ohhfffffo', '.offfffo.', '..offso..', '.offosfo.', '.ofo.oso.', '.oo...oo.'],
};

const COLOURS: Record<Rarity, { f: number; h: number; s: number }> = {
  common: { f: 0xa89cc8, h: 0xdcd4f2, s: 0x756a98 },
  uncommon: { f: 0x7fb2ff, h: 0xcae1ff, s: 0x4a78c8 },
  rare: { f: 0xf2c14e, h: 0xfff0b0, s: 0xb8862a },
};

const RARITIES = Object.keys(SHAPES) as Rarity[];

export function makeRarityIconTextures(scene: Phaser.Scene): void {
  for (const rarity of RARITIES) {
    const key = TEXTURE_KEYS.rarityIcon(rarity);
    if (scene.textures.exists(key)) continue;
    const g = scene.add.graphics();
    SHAPES[rarity].forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const pixel = row.charAt(x);
        if (pixel === '.') continue;
        g.fillStyle(pixel === 'o' ? OUTLINE : COLOURS[rarity][pixel as 'f' | 'h' | 's']);
        g.fillRect(x, y, 1, 1);
      }
    });
    g.generateTexture(key, RARITY_ICON_SIZE, RARITY_ICON_SIZE);
    g.destroy();
  }
}
