import Phaser from 'phaser';
import type { CardDefinition, CardInstance } from '../../engine';
import { CARD_HEIGHT, CARD_WIDTH, COLORS, FONT_FAMILY } from '../layout';
import { addText, fitText } from './text';
import { CARD_GROUP_LABEL, TYPE_LABEL } from './labels';
import { TEXTURE_KEYS } from '../scenes/keys';

/** Room for the name between the cost badge and the card's right edge. */
const NAME_WIDTH = CARD_WIDTH - 36;

/**
 * One card on screen: frame, cost, name, art (looked up by art key), type and
 * rules text. The container's origin is the card's top-left corner.
 */
export class CardView extends Phaser.GameObjects.Container {
  readonly instance: CardInstance;
  readonly definition: CardDefinition;
  private readonly frame: Phaser.GameObjects.Image;
  /** Where the hand layout wants this card; hover lifts it from here. */
  home = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene, x: number, y: number, instance: CardInstance, definition: CardDefinition) {
    super(scene, x, y);
    this.instance = instance;
    this.definition = definition;

    this.frame = scene.add.image(0, 0, TEXTURE_KEYS.cardFrame(definition.group)).setOrigin(0, 0);
    const art = scene.add.image(10, 34, TEXTURE_KEYS.cardArt(definition.artKey)).setOrigin(0, 0);
    const cost = scene.add.circle(16, 16, 13, COLORS.cardEdge);
    const costText = addText(scene, 16, 16, String(definition.cost), { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.gold, fontStyle: 'bold' })
      .setOrigin(0.5, 0.5);
    const name = addText(scene, 32, 16, definition.name, { fontFamily: FONT_FAMILY, fontSize: '13px', color: COLORS.cardText, fontStyle: 'bold' }).setOrigin(0, 0.5);
    // A long name (Catalytic Burst) drops the bold rather than the size, so it stays on one line above the art.
    if (name.width > NAME_WIDTH) name.setFontStyle('');
    const type = addText(scene, 10, 102, `${TYPE_LABEL[definition.type]} · ${CARD_GROUP_LABEL[definition.group]}`, {
      fontFamily: FONT_FAMILY,
      fontSize: '11px',
      color: COLORS.cardText,
    });
    const text = addText(scene, 10, 120, definition.text, {
      fontFamily: FONT_FAMILY,
      fontSize: '12px',
      color: COLORS.cardText,
      wordWrap: { width: CARD_WIDTH - 20 },
      lineSpacing: 0,
    });
    // Long rules text (Flicker, Echo Pulse) gets a smaller font so it stays on the card.
    fitText(text, CARD_WIDTH - 20, CARD_HEIGHT - 120 - 6, 9);

    this.add([this.frame, art, cost, costText, name, type, text]);
    this.setSize(CARD_WIDTH, CARD_HEIGHT);
    scene.add.existing(this);
  }

  /** Makes the card clickable. Hover lifts it so the player can see what they are about to play. */
  enableInput(onClick: () => void, hoverLift: number): void {
    this.frame.setInteractive({ useHandCursor: true });
    this.frame.on('pointerover', () => {
      this.setDepth(50);
      this.scene.tweens.add({ targets: this, y: this.home.y - hoverLift, duration: 90 });
    });
    this.frame.on('pointerout', () => {
      this.setDepth(10);
      this.scene.tweens.add({ targets: this, y: this.home.y, duration: 90 });
    });
    this.frame.on('pointerdown', onClick);
  }

  disableInput(): void {
    this.frame.disableInteractive();
    this.frame.removeAllListeners();
  }

  setPlayable(playable: boolean): void {
    this.setAlpha(playable ? 1 : 0.55);
  }

  /** A short shake for a refused play. */
  shake(): void {
    this.scene.tweens.add({ targets: this, x: this.home.x + 6, duration: 40, yoyo: true, repeat: 2 });
  }
}
