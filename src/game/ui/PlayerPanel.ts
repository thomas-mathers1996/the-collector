import Phaser from 'phaser';
import { COLORS, FONT_FAMILY, PORTRAIT_SIZE } from '../layout';
import { addText } from './text';

/** The numbers a panel shows. The battle scene keeps one per player and updates it event by event. */
export interface SideModel {
  health: number;
  maxHealth: number;
  shield: number;
  energy: number;
  maxEnergy: number;
  poison: number;
  handCount: number;
  drawCount: number;
  discardCount: number;
  powersCount: number;
}

const BAR_WIDTH = 300;
const BAR_HEIGHT = 18;

/** Portrait, name, health bar, shield, poison, energy and pile counts for one player. */
export class PlayerPanel {
  private readonly border: Phaser.GameObjects.Rectangle;
  private readonly portrait: Phaser.GameObjects.Image;
  private readonly healthFill: Phaser.GameObjects.Rectangle;
  private readonly healthText: Phaser.GameObjects.Text;
  private readonly statusText: Phaser.GameObjects.Text;
  private readonly energyText: Phaser.GameObjects.Text;
  private readonly pilesText: Phaser.GameObjects.Text;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly area: { x: number; y: number; width: number; height: number },
    name: string,
    portraitKey: string,
    accent: number,
  ) {
    const { x, y, width, height } = area;
    this.border = scene.add.rectangle(x, y, width, height, COLORS.panel).setOrigin(0, 0).setStrokeStyle(3, COLORS.panelEdge);
    this.portrait = scene.add.image(x + 10 + PORTRAIT_SIZE / 2, y + 10 + PORTRAIT_SIZE / 2, portraitKey);
    addText(scene, x + 104, y + 10, name, {
      fontFamily: FONT_FAMILY,
      fontSize: '20px',
      color: Phaser.Display.Color.IntegerToColor(accent).rgba,
      fontStyle: 'bold',
    });
    scene.add.rectangle(x + 104, y + 42, BAR_WIDTH, BAR_HEIGHT, COLORS.healthBarBack).setOrigin(0, 0);
    this.healthFill = scene.add.rectangle(x + 104, y + 42, BAR_WIDTH, BAR_HEIGHT, COLORS.healthBar).setOrigin(0, 0);
    this.healthText = addText(scene, x + 104 + BAR_WIDTH / 2, y + 42 + BAR_HEIGHT / 2, '', { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.text, fontStyle: 'bold' })
      .setOrigin(0.5, 0.5);
    this.statusText = addText(scene, x + 104, y + 70, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.text });
    this.energyText = addText(scene, x + 440, y + 14, '', { fontFamily: FONT_FAMILY, fontSize: '18px', color: COLORS.gold });
    this.pilesText = addText(scene, x + 680, y + 14, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '15px',
      color: COLORS.mutedText,
      lineSpacing: 6,
    });
  }

  render(m: SideModel): void {
    const ratio = m.maxHealth > 0 ? Math.max(0, m.health) / m.maxHealth : 0;
    this.healthFill.width = Math.round(BAR_WIDTH * ratio);
    this.healthText.setText(`${m.health} / ${m.maxHealth}`);
    const parts = [`Shield ${m.shield}`];
    if (m.poison > 0) parts.push(`Poison ${m.poison}`);
    this.statusText.setText(parts.join('    '));
    this.statusText.setColor(m.shield > 0 ? COLORS.shield : COLORS.text);
    // One pip per point of normal energy; anything above it (Momentum, the second-player bonus) shows as "+N".
    const extra = Math.max(0, m.energy - m.maxEnergy);
    const pips = '●'.repeat(Math.min(m.energy, m.maxEnergy)) + '○'.repeat(Math.max(0, m.maxEnergy - m.energy)) + (extra > 0 ? ` +${extra}` : '');
    this.energyText.setText(`Energy ${m.energy}\n${pips}`);
    // Powers in play have their own row (PowersRow), so only the piles are listed here.
    this.pilesText.setText(`Hand ${m.handCount}\nDraw ${m.drawCount}   Discard ${m.discardCount}`);
  }

  setActive(active: boolean): void {
    this.border.setStrokeStyle(3, active ? COLORS.activeEdge : COLORS.panelEdge);
  }

  /** Centre of the portrait, where damage and status numbers float up from. */
  get portraitCentre(): { x: number; y: number } {
    return { x: this.portrait.x, y: this.portrait.y };
  }

  /** Where cards fly to and from for draws and discards. */
  get pilePoint(): { x: number; y: number } {
    return { x: this.area.x + 740, y: this.area.y + 40 };
  }

  shake(): void {
    const { x } = this.portraitCentre;
    this.scene.tweens.add({ targets: this.portrait, x: x + 6, duration: 45, yoyo: true, repeat: 3, onComplete: () => this.portrait.setX(x) });
  }

  /** A number that floats up from the portrait and fades, such as "-11". */
  float(text: string, color: string, offset = 0): void {
    const { x, y } = this.portraitCentre;
    const label = addText(this.scene, x + offset * 56, y - 6, text, { fontFamily: FONT_FAMILY, fontSize: '22px', color, fontStyle: 'bold', stroke: '#1b1726', strokeThickness: 4 })
      .setOrigin(0.5, 0.5)
      .setDepth(200);
    this.scene.tweens.add({ targets: label, y: y - 46, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => { label.destroy(); } });
  }
}
