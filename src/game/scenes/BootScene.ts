import Phaser from 'phaser';
import { assertNever, type CardGroup } from '../../engine';
import { CARDS } from '../../content/cards';
import { RIVALS } from '../../content/rivals';
import { CARD_HEIGHT, CARD_WIDTH, COLORS, DEFAULT_RIVAL_LOOK, GROUP_COLORS, PORTRAIT_SIZE, RIVAL_LOOKS, type PortraitFeature } from '../layout';
import { setupFromUrl } from '../battle/matchSetup';
import { makeComputerTextures } from '../computer/computerArt';
import { makeRoomTextures } from '../room/roomArt';
import { makeStatusIconTextures } from '../ui/statusIcons';
import { PLAYER_PORTRAIT, SCENE_KEYS, TEXTURE_KEYS } from './keys';

export const CARD_ART_WIDTH = 120;
export const CARD_ART_HEIGHT = 64;

const GROUPS: readonly CardGroup[] = ['neutral', 'poison', 'fortress', 'spellcasting'];

/**
 * Generates placeholder textures, then opens the title screen (or, with
 * `?seed=` in the URL, goes straight to that match). Real art will later be
 * loaded under the same texture keys.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.boot);
  }

  create(): void {
    for (const group of GROUPS) this.makeCardFrame(group);
    this.makeCardBack();
    for (const card of CARDS) this.makeCardArt(card.artKey, card.group);
    this.makePortrait(PLAYER_PORTRAIT, COLORS.player, null, 0);
    for (const rival of RIVALS) {
      const look = RIVAL_LOOKS[rival.id] ?? DEFAULT_RIVAL_LOOK;
      this.makePortrait(rival.id, look.face, look.feature, look.detail);
    }

    makeStatusIconTextures(this);
    makeRoomTextures(this);
    makeComputerTextures(this);

    // The title screen comes first, then the bedroom (GDD §3).
    const fromUrl = setupFromUrl(window.location.search);
    if (fromUrl === null) this.scene.start(SCENE_KEYS.title);
    else this.scene.start(SCENE_KEYS.battle, fromUrl);
  }

  private draw(key: string, width: number, height: number, paint: (g: Phaser.GameObjects.Graphics) => void): void {
    const g = this.add.graphics();
    paint(g);
    g.generateTexture(key, width, height);
    g.destroy();
  }

  private makeCardFrame(group: CardGroup): void {
    const colors = GROUP_COLORS[group];
    this.draw(TEXTURE_KEYS.cardFrame(group), CARD_WIDTH, CARD_HEIGHT, (g) => {
      g.fillStyle(COLORS.cardEdge);
      g.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
      g.fillStyle(colors.accent);
      g.fillRect(3, 3, CARD_WIDTH - 6, CARD_HEIGHT - 6);
      g.fillStyle(colors.face);
      g.fillRect(6, 6, CARD_WIDTH - 12, CARD_HEIGHT - 12);
    });
  }

  private makeCardBack(): void {
    this.draw(TEXTURE_KEYS.cardBack, CARD_WIDTH, CARD_HEIGHT, (g) => {
      g.fillStyle(COLORS.cardEdge);
      g.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
      g.fillStyle(COLORS.panelEdge);
      g.fillRect(6, 6, CARD_WIDTH - 12, CARD_HEIGHT - 12);
      g.fillStyle(COLORS.panel);
      for (let y = 14; y < CARD_HEIGHT - 14; y += 16) {
        for (let x = 14 + ((y / 16) % 2) * 8; x < CARD_WIDTH - 14; x += 16) g.fillRect(x, y, 6, 6);
      }
    });
  }

  /** A simple pattern derived from the art key, so each card looks different. */
  private makeCardArt(artKey: string, group: CardGroup): void {
    const colors = GROUP_COLORS[group];
    let hash = 0;
    for (const ch of artKey) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    const w = CARD_ART_WIDTH;
    const h = CARD_ART_HEIGHT;
    this.draw(TEXTURE_KEYS.cardArt(artKey), w, h, (g) => {
      g.fillStyle(colors.art);
      g.fillRect(0, 0, w, h);
      g.fillStyle(colors.accent);
      const cx = 30 + (hash % 60);
      const cy = 20 + ((hash >>> 8) % 24);
      switch (hash % 3) {
        case 0:
          g.fillCircle(cx, cy, 12 + ((hash >>> 4) % 10));
          break;
        case 1:
          g.fillTriangle(cx, cy - 18, cx - 18, cy + 16, cx + 18, cy + 16);
          break;
        default:
          g.fillRect(cx - 16, cy - 14, 32, 28);
      }
      g.fillStyle(colors.face, 0.6);
      for (let i = 0; i < 4; i++) g.fillRect(((hash >>> (i * 3)) % (w - 12)) + 2, ((hash >>> (i * 5)) % (h - 10)) + 2, 6, 4);
    });
  }

  /** A square face: the player smiles; each rival frowns and has one distinguishing feature. */
  private makePortrait(who: string, fill: number, feature: PortraitFeature | null, detail: number): void {
    const s = PORTRAIT_SIZE;
    this.draw(TEXTURE_KEYS.portrait(who), s, s, (g) => {
      g.fillStyle(COLORS.panelEdge);
      g.fillRect(0, 0, s, s);
      g.fillStyle(fill);
      g.fillRect(4, 4, s - 8, s - 8);
      g.fillStyle(COLORS.background);
      g.fillRect(22, 28, 9, 9);
      g.fillRect(49, 28, 9, 9);
      if (feature === null) {
        g.fillRect(28, 54, 24, 5);
        return;
      }
      g.fillRect(26, 56, 28, 5);
      g.fillRect(24, 52, 4, 4);
      g.fillRect(52, 52, 4, 4);
      g.fillStyle(detail);
      switch (feature) {
        case 'spikes':
          for (let x = 8; x < s - 8; x += 12) g.fillTriangle(x, 12, x + 6, 2, x + 12, 12);
          break;
        case 'glasses':
          g.fillRect(4, 4, s - 8, 10);
          g.lineStyle(3, detail);
          g.strokeRect(17, 23, 19, 19);
          g.strokeRect(44, 23, 19, 19);
          g.fillRect(36, 30, 8, 3);
          break;
        case 'moon':
          g.fillCircle(s - 18, 17, 9);
          g.fillStyle(fill);
          g.fillCircle(s - 14, 14, 8);
          break;
        case 'crown':
          g.fillRect(18, 10, 44, 6);
          g.fillTriangle(18, 10, 24, 1, 30, 10);
          g.fillTriangle(34, 10, 40, 1, 46, 10);
          g.fillTriangle(50, 10, 56, 1, 62, 10);
          break;
        default:
          assertNever(feature, 'portrait feature');
      }
    });
  }
}
