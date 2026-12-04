import type Phaser from 'phaser';
import { TEXTURE_KEYS } from '../scenes/keys';

/** Every duel status has an icon beside its number (STYLE_GUIDE.md §7). */
export type StatusIcon = 'health' | 'shield' | 'poison' | 'energy' | 'hand' | 'draw' | 'discard';

/** Icons are 9×9 pixel art, drawn at ×2 like the rest of the UI art. */
export const STATUS_ICON_SIZE = 9;
export const STATUS_ICON_SCALE = 2;

const OUTLINE = 0x302616;

/** `o` outline, `f` fill, `h` highlight, `s` shade, `.` transparent. */
const SHAPES: Record<StatusIcon, readonly string[]> = {
  health: ['.oo...oo.', 'ohfo.offo', 'ohffofffo', 'offfffffo', '.offffso.', '..offso..', '...oso...', '....o....', '.........'],
  shield: ['ooooooooo', 'ohffffffo', 'ohffffffo', 'ohfffffso', 'ohfffffso', '.ohfffso.', '.offffso.', '..offso..', '...ooo...'],
  poison: ['....o....', '...ofo...', '...ofo...', '..offfo..', '.ohffffo.', 'ohfffffso', 'ohfffffso', '.offffso.', '..ooooo..'],
  energy: ['....ooooo', '...ohffo.', '..ohffo..', '.ohfffooo', 'offfffffo', 'oooofffso', '...offo..', '..ofso...', '.ooo.....'],
  hand: ['.ooooooo.', '.ohhhhfo.', '.ofssffo.', '.ofssffo.', '.offfffo.', '.ofsssfo.', '.offfffo.', '.ofssffo.', '.ooooooo.'],
  draw: ['.ooooooo.', '.offfffo.', '.ofhhhfo.', '.ofhfhfo.', '.ofhhhfo.', '.ofhfhfo.', '.ofhhhfo.', '.offfffo.', '.ooooooo.'],
  discard: ['.ooooooo.', '.ohhhhfo.', '.ofssffo.', '.ofssffo.', '.offfffo.', '.ofsssfo.', '.offfffo.', '.ofssffo.', '.ooooooo.'],
};

const COLOURS: Record<StatusIcon, { f: number; h: number; s: number }> = {
  health: { f: 0xd9575a, h: 0xf6a2a0, s: 0x9c3a3f },
  shield: { f: 0x6f9fe8, h: 0xbcd6ff, s: 0x46679f },
  poison: { f: 0x9f6fe0, h: 0xd4b8ff, s: 0x67449e },
  energy: { f: 0xf2c14e, h: 0xfff0b0, s: 0xb8862a },
  hand: { f: 0xf2ead3, h: 0xffffff, s: 0xb8a888 },
  draw: { f: 0x5b4d80, h: 0x8c7bc0, s: 0x3a3060 },
  discard: { f: 0x9a93a8, h: 0xc4bed0, s: 0x6c6680 },
};

export const STATUS_ICONS = Object.keys(SHAPES) as StatusIcon[];

export function makeStatusIconTextures(scene: Phaser.Scene): void {
  for (const icon of STATUS_ICONS) {
    const key = TEXTURE_KEYS.statusIcon(icon);
    if (scene.textures.exists(key)) continue;
    const g = scene.add.graphics();
    SHAPES[icon].forEach((row, y) => {
      Array.from({ length: row.length }, (_, x) => row.charAt(x)).forEach((pixel, x) => {
        if (pixel === '.') return;
        g.fillStyle(pixel === 'o' ? OUTLINE : COLOURS[icon][pixel as 'f' | 'h' | 's']);
        g.fillRect(x, y, 1, 1);
      });
    });
    g.generateTexture(key, STATUS_ICON_SIZE, STATUS_ICON_SIZE);
    g.destroy();
  }
}
