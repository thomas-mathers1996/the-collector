import type Phaser from 'phaser';
import { COLORS, FONT_FAMILY } from '../layout';
import { addText } from './text';

/** A plain clickable button. The position is its top-left corner. */
export class Button {
  private readonly box: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;
  private enabled = true;
  private selected = false;
  private hovered = false;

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
      if (this.enabled) onClick();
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
    return this;
  }

  setDepth(depth: number): this {
    this.box.setDepth(depth);
    this.label.setDepth(depth + 1);
    return this;
  }

  private refresh(): void {
    const fill = !this.enabled ? COLORS.buttonDisabled : this.hovered ? COLORS.buttonHover : COLORS.button;
    this.box.setFillStyle(fill);
    this.box.setStrokeStyle(this.selected ? 3 : 2, this.selected ? COLORS.activeEdge : COLORS.panelEdge);
    this.label.setColor(this.enabled ? COLORS.text : COLORS.mutedText);
  }
}
