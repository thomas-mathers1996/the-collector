import type Phaser from 'phaser';
import { FONT_FAMILY } from '../layout';
import { addText } from '../ui/text';
import { OS_PALETTE } from './computerArt';
import { playSfx } from '../audio/sound';

const INK = '#302616';

/** A flat retro-OS button (grey with an ink outline) for the computer's taskbar and title bars. The position is its top-left corner. */
export class OsButton {
  private readonly box: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;
  private pressed = false;
  private hovered = false;

  constructor(scene: Phaser.Scene, area: { x: number; y: number; width: number; height: number }, text: string, onClick: () => void, fontSize = 14) {
    this.box = scene.add.rectangle(area.x, area.y, area.width, area.height, OS_PALETTE.window).setOrigin(0, 0).setStrokeStyle(2, OS_PALETTE.ink);
    this.label = addText(scene, area.x + area.width / 2, area.y + area.height / 2, text, { fontFamily: FONT_FAMILY, fontSize: `${fontSize}px`, color: INK, fontStyle: 'bold' })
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
      playSfx('click');
      onClick();
    });
  }

  /** Shown pushed in, like the taskbar button of the open window. */
  setPressed(pressed: boolean): this {
    this.pressed = pressed;
    this.refresh();
    return this;
  }

  setDepth(depth: number): this {
    this.box.setDepth(depth);
    this.label.setDepth(depth + 1);
    return this;
  }

  private refresh(): void {
    this.box.setFillStyle(this.pressed ? OS_PALETTE.bezelShade : this.hovered ? OS_PALETTE.highlight : OS_PALETTE.window);
  }
}
