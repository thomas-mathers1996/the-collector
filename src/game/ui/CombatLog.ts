import type Phaser from 'phaser';
import { COLORS, FONT_FAMILY } from '../layout';
import { addText } from './text';

const LINE_GAP = 4;

/**
 * A panel of recent log lines, newest at the bottom. Each line is its own
 * text object so it can have its own colour; lines that no longer fit scroll
 * off the top and are destroyed.
 */
export class CombatLog {
  private readonly lines: Phaser.GameObjects.Text[] = [];
  private readonly top: number;
  private readonly bottom: number;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly area: { x: number; y: number; width: number; height: number },
  ) {
    scene.add.rectangle(area.x, area.y, area.width, area.height, COLORS.panel).setOrigin(0, 0).setStrokeStyle(2, COLORS.panelEdge);
    addText(scene, area.x + 12, area.y + 10, 'Combat log', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.gold, fontStyle: 'bold' });
    this.top = area.y + 38;
    this.bottom = area.y + area.height - 10;
  }

  add(text: string, color: string = COLORS.text): void {
    const line = addText(this.scene, this.area.x + 12, 0, text, {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color,
      wordWrap: { width: this.area.width - 24 },
    });
    this.lines.push(line);
    this.layout();
  }

  private layout(): void {
    let height = this.lines.reduce((sum, l) => sum + l.height + LINE_GAP, 0);
    while (height > this.bottom - this.top && this.lines.length > 1) {
      const oldest = this.lines.shift();
      if (oldest === undefined) break;
      height -= oldest.height + LINE_GAP;
      oldest.destroy();
    }
    let y = this.top;
    for (const line of this.lines) {
      line.setY(y);
      y += line.height + LINE_GAP;
    }
  }
}
