import type Phaser from 'phaser';
import { COLORS, FONT_FAMILY } from '../layout';
import { addText, fitText, setTextSize } from './text';
import { playSfx } from '../audio/sound';

const BUTTON_MIN_TEXT = 12;

/** A plain clickable button. The position is its top-left corner. */
export class Button {
  private readonly box: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;
  private enabled = true;
  private selected = false;
  private hovered = false;
  private readonly fontSize: number;
  private readonly area: { width: number; height: number };

  constructor(
    scene: Phaser.Scene,
    area: { x: number; y: number; width: number; height: number },
    text: string,
    onClick: () => void,
    fontSize = 18,
  ) {
    this.box = scene.add.rectangle(area.x, area.y, area.width, area.height, COLORS.button).setOrigin(0, 0).setStrokeStyle(2, COLORS.panelEdge);
    this.label = addText(scene, area.x + area.width / 2, area.y + area.height / 2, text, { fontFamily: FONT_FAMILY, fontSize: `${fontSize}px`, color: COLORS.text, fontStyle: 'bold', align: 'center' })
      .setOrigin(0.5, 0.5);
    this.fontSize = fontSize;
    this.area = area;
    this.fit();
    this.box.setInteractive({ useHandCursor: true });
    this.box.on('pointerover', () => {
      this.hovered = true;
      this.refresh();
    });
    this.box.on('pointerout', () => {
      this.hovered = false;
      this.refresh();
    });
    this.box.on('pointerdown', () => {
      if (!this.enabled) return;
      playSfx('click');
      onClick();
    });
  }

  setEnabled(enabled: boolean): this {
    this.enabled = enabled;
    this.refresh();
    return this;
  }

  setSelected(selected: boolean): this {
    this.selected = selected;
    this.refresh();
    return this;
  }

  setText(text: string): this {
    this.label.setText(text);
    this.fit();
    return this;
  }

  setVisible(visible: boolean): this {
    this.box.setVisible(visible);
    this.label.setVisible(visible);
    return this;
  }

  destroy(): void {
    this.box.destroy();
    this.label.destroy();
  }

  setDepth(depth: number): this {
    this.box.setDepth(depth);
    this.label.setDepth(depth + 1);
    return this;
  }

  /** A long label steps down to a smaller face rather than spill out of the button; never below body text. */
  private fit(): void {
    setTextSize(this.label, this.fontSize);
    fitText(this.label, this.area.width - 12, this.area.height - 4, BUTTON_MIN_TEXT);
  }

  private refresh(): void {
    const fill = !this.enabled ? COLORS.buttonDisabled : this.hovered ? COLORS.buttonHover : COLORS.button;
    this.box.setFillStyle(fill);
    this.box.setStrokeStyle(this.selected ? 3 : 2, this.selected ? COLORS.activeEdge : COLORS.panelEdge);
    this.label.setColor(this.enabled ? COLORS.text : COLORS.mutedText);
  }
}
