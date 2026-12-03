import Phaser from 'phaser';
import { COLORS, FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH } from '../layout';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';

/**
 * Milestone 1.1: an empty battle layout with placeholder graphics. It shows
 * where each piece of the duel will go; nothing here reads engine state yet.
 */
export class BattleScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.battle);
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);

    this.drawSide({
      y: 24,
      name: 'Max',
      portrait: TEXTURE_KEYS.portraitRival,
      accent: COLORS.rival,
    });
    this.drawSide({
      y: 456,
      name: 'You',
      portrait: TEXTURE_KEYS.portraitPlayer,
      accent: COLORS.player,
    });

    this.drawPanel(976, 24, 280, 672);
    this.label(992, 40, 'Combat log');
    this.label(992, 72, 'Waiting for the engine (milestone 1.2).', COLORS.mutedText).setWordWrapWidth(248);

    this.drawHand();

    this.label(24, GAME_HEIGHT - 24, 'Phase 1 · milestone 1.1 · placeholder battle scene', COLORS.mutedText).setOrigin(
      0,
      1,
    );
  }

  private drawSide(side: { y: number; name: string; portrait: string; accent: number }): void {
    const { y, name, portrait, accent } = side;
    this.drawPanel(24, y, 928, 120);
    this.add.image(36, y + 12, portrait).setOrigin(0, 0);
    this.label(148, y + 16, name).setColor(Phaser.Display.Color.IntegerToColor(accent).rgba);
    this.label(148, y + 48, 'Health 40 / 40    Shield 0    Energy 3 / 3    Poison 0');
    this.label(148, y + 80, 'Draw 15    Discard 0    Powers: none', COLORS.mutedText);
  }

  private drawHand(): void {
    const cardCount = 5;
    const cardWidth = 96;
    const gap = 16;
    const totalWidth = cardCount * cardWidth + (cardCount - 1) * gap;
    const startX = Math.round((GAME_WIDTH - 304 - totalWidth) / 2);
    for (let i = 0; i < cardCount; i++) {
      this.add.image(startX + i * (cardWidth + gap), 296, TEXTURE_KEYS.cardFront).setOrigin(0, 0);
    }
    this.label(startX, 264, 'Your hand');
  }

  private drawPanel(x: number, y: number, width: number, height: number): void {
    this.add.rectangle(x, y, width, height, COLORS.panel).setOrigin(0, 0).setStrokeStyle(2, COLORS.panelEdge);
  }

  private label(x: number, y: number, text: string, color: string = COLORS.text): Phaser.GameObjects.Text {
    return this.add.text(x, y, text, { fontFamily: FONT_FAMILY, fontSize: '18px', color });
  }
}
