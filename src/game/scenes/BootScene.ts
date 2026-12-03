import Phaser from 'phaser';
import { COLORS } from '../layout';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';

const CARD_WIDTH = 96;
const CARD_HEIGHT = 136;
const PORTRAIT_SIZE = 96;

/**
 * Generates placeholder textures, then starts the battle scene. Real art will
 * later be loaded here and looked up by the same keys.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.boot);
  }

  create(): void {
    this.makeCard(TEXTURE_KEYS.cardFront, COLORS.cardFace);
    this.makeCard(TEXTURE_KEYS.cardBack, COLORS.panelEdge);
    this.makePortrait(TEXTURE_KEYS.portraitPlayer, COLORS.player);
    this.makePortrait(TEXTURE_KEYS.portraitRival, COLORS.rival);

    this.scene.start(SCENE_KEYS.battle);
  }

  private makeCard(key: string, fill: number): void {
    const g = this.add.graphics();
    g.fillStyle(COLORS.cardEdge);
    g.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    g.fillStyle(fill);
    g.fillRect(4, 4, CARD_WIDTH - 8, CARD_HEIGHT - 8);
    g.generateTexture(key, CARD_WIDTH, CARD_HEIGHT);
    g.destroy();
  }

  private makePortrait(key: string, fill: number): void {
    const g = this.add.graphics();
    g.fillStyle(COLORS.panelEdge);
    g.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
    g.fillStyle(fill);
    g.fillRect(4, 4, PORTRAIT_SIZE - 8, PORTRAIT_SIZE - 8);
    // A simple face so the two sides are easy to tell apart at a glance.
    g.fillStyle(COLORS.background);
    g.fillRect(28, 36, 10, 10);
    g.fillRect(58, 36, 10, 10);
    g.fillRect(32, 64, 32, 6);
    g.generateTexture(key, PORTRAIT_SIZE, PORTRAIT_SIZE);
    g.destroy();
  }
}
