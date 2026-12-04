import Phaser from 'phaser';
import type { CardDefinition, CardInstance } from '../../engine';
import { CARD_HEIGHT, CARD_LAYOUT, CARD_LIGHT_TEXT, CARD_WIDTH, COLORS, FONT_FAMILY } from '../layout';
import { addText, capsHeight, fitText, placeCapsTop } from './text';
import { TYPE_LABEL } from './labels';
import { TEXTURE_KEYS } from '../scenes/keys';
import { RARITY_ICON_SCALE } from './rarityIcons';

const { banner, art: ART, tag: TAG, rules: RULES, rarity: RARITY } = CARD_LAYOUT;
/** Room for the name on the banner, right of the cost circle. */
const NAME = { left: 30, right: banner.x + banner.width - 4 } as const;
const RULES_PADDING = 3;
/** A hard one-pixel shadow under light text, so its thin strokes stand out from the dark panels. */
const SHADOW = { offsetX: 1, offsetY: 1, color: '#000000', blur: 0, fill: true } as const;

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
    const art = scene.add.image(ART.x, ART.y, TEXTURE_KEYS.cardArt(definition.artKey)).setOrigin(0, 0);
    const ribbon = scene.add.image(0, 0, TEXTURE_KEYS.typeRibbon(definition.group)).setOrigin(0, 0);
    const cost = scene.add.circle(16, 17, 13, COLORS.cardEdge).setStrokeStyle(2, COLORS.activeEdge);
    const costText = addText(scene, 16, 17, String(definition.cost), { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.gold, fontStyle: 'bold' })
      .setOrigin(0.5, 0.5);
    // Light, bold and centred on the dark banner (readability pass, after the Slay the Spire reference).
    const nameWidth = NAME.right - NAME.left;
    const name = addText(scene, (NAME.left + NAME.right) / 2, banner.y + banner.height / 2, definition.name, {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: CARD_LIGHT_TEXT,
      fontStyle: 'bold',
      shadow: SHADOW,
    }).setOrigin(0.5, 0.5);
    // A long name (Catalytic Burst) drops the bold rather than the size, so it stays on one line.
    if (name.width > nameWidth) name.setFontStyle('');
    fitText(name, nameWidth, banner.height, 9);
    // The type ribbon's word, bold body text with its capitals centred on the ribbon (not its line box),
    // on whole pixels so the one-pixel strokes stay sharp.
    const type = addText(scene, 0, 0, TYPE_LABEL[definition.type], {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: CARD_LIGHT_TEXT,
      fontStyle: 'bold',
      shadow: SHADOW,
    });
    if (type.width > TAG.width - 6) type.setFontStyle('');
    type.setX(Math.round((CARD_WIDTH - type.width) / 2));
    // The shadow adds a row under the capitals; the lit top row is part of the ribbon.
    placeCapsTop(type, TAG.y + 1 + Math.floor((TAG.height - 1 - (capsHeight(type) + 1)) / 2));
    const rarity = scene.add.image(RARITY.x, RARITY.y, TEXTURE_KEYS.rarityIcon(definition.rarity)).setOrigin(0, 0).setScale(RARITY_ICON_SCALE);
    const rulesWidth = RULES.width - RULES_PADDING * 2;
    const rulesHeight = RULES.height - RULES_PADDING * 2;
    const text = addText(scene, RULES.x + RULES.width / 2, RULES.y + RULES.height / 2, definition.text, {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: CARD_LIGHT_TEXT,
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: rulesWidth },
      lineSpacing: 0,
      shadow: SHADOW,
    }).setOrigin(0.5, 0.5);
    // Long rules text (Echo Pulse, Flicker) drops the bold first, then closes up its lines, and only then the size.
    if (text.height > rulesHeight) text.setFontStyle('');
    if (text.height > rulesHeight) text.setLineSpacing(-3);
    fitText(text, rulesWidth, rulesHeight, 9);

    this.add([this.frame, art, ribbon, cost, costText, name, type, rarity, text]);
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
