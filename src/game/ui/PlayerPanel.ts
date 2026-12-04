import Phaser from 'phaser';
import { COLORS, FONT_FAMILY, PORTRAIT_SIZE } from '../layout';
import { TEXTURE_KEYS } from '../scenes/keys';
import { STATUS_ICON_SCALE, STATUS_ICON_SIZE, type StatusIcon } from './statusIcons';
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

const BAR_WIDTH = 276;
const BAR_HEIGHT = 18;
const ICON = STATUS_ICON_SIZE * STATUS_ICON_SCALE;
const PIP = 12;

interface Chip {
  icon: Phaser.GameObjects.Image;
  text: Phaser.GameObjects.Text;
}

/**
 * Portrait, name and every duel status for one player, each as an icon and
 * a number (STYLE_GUIDE.md §7): health (a bar with the number in it),
 * shield, poison, energy (with one pip per point) and the three piles.
 */
export class PlayerPanel {
  private readonly border: Phaser.GameObjects.Rectangle;
  private readonly portrait: Phaser.GameObjects.Image;
  private readonly healthFill: Phaser.GameObjects.Rectangle;
  private readonly healthText: Phaser.GameObjects.Text;
  private readonly shield: Chip;
  private readonly poison: Chip;
  private readonly energy: Chip;
  private readonly energyExtra: Phaser.GameObjects.Text;
  private readonly pips: Phaser.GameObjects.Rectangle[] = [];
  private readonly hand: Chip;
  private readonly draw: Chip;
  private readonly discard: Chip;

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
    addText(scene, x + 104, y + 8, name, {
      fontFamily: FONT_FAMILY,
      fontSize: '20px',
      color: Phaser.Display.Color.IntegerToColor(accent).rgba,
      fontStyle: 'bold',
    });
    this.icon(x + 104, y + 38, 'health');
    const barX = x + 104 + ICON + 6;
    scene.add.rectangle(barX, y + 38, BAR_WIDTH, BAR_HEIGHT, COLORS.healthBarBack).setOrigin(0, 0);
    this.healthFill = scene.add.rectangle(barX, y + 38, BAR_WIDTH, BAR_HEIGHT, COLORS.healthBar).setOrigin(0, 0);
    // A hard one-pixel shadow keeps the number readable over both the red fill (3.9:1 alone) and the dark empty part.
    this.healthText = addText(scene, barX + BAR_WIDTH / 2, y + 38 + BAR_HEIGHT / 2, '', { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.text, fontStyle: 'bold' })
      .setOrigin(0.5, 0.5)
      .setShadow(1, 1, '#1b1726', 0, false, true);
    this.shield = this.chip(x + 104, y + 68, 'shield');
    this.poison = this.chip(x + 236, y + 68, 'poison');

    this.energy = this.chip(x + 440, y + 12, 'energy', '18px');
    this.energy.text.setColor(COLORS.gold);
    this.energyExtra = addText(scene, x + 440, y + 44, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.gold, fontStyle: 'bold' }).setOrigin(0, 0.5);

    this.hand = this.chip(x + 680, y + 12, 'hand');
    this.draw = this.chip(x + 680, y + 40, 'draw');
    this.discard = this.chip(x + 680, y + 68, 'discard');
    for (const chip of [this.hand, this.draw, this.discard]) chip.text.setColor(COLORS.mutedText);
  }

  private icon(x: number, y: number, kind: StatusIcon): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, TEXTURE_KEYS.statusIcon(kind)).setOrigin(0, 0).setScale(STATUS_ICON_SCALE);
  }

  private chip(x: number, y: number, kind: StatusIcon, fontSize = '16px'): Chip {
    const icon = this.icon(x, y, kind);
    const text = addText(this.scene, x + ICON + 8, y + ICON / 2, '', { fontFamily: FONT_FAMILY, fontSize, color: COLORS.text, fontStyle: 'bold' }).setOrigin(0, 0.5);
    return { icon, text };
  }

  render(m: SideModel): void {
    const ratio = m.maxHealth > 0 ? Math.max(0, m.health) / m.maxHealth : 0;
    this.healthFill.width = Math.round(BAR_WIDTH * ratio);
    this.healthText.setText(`${m.health} / ${m.maxHealth}`);
    // Shield and poison stay in place at 0, dimmed, so the panel never shifts.
    this.shield.text.setText(`Shield ${m.shield}`).setColor(m.shield > 0 ? COLORS.shield : COLORS.mutedText);
    this.shield.icon.setAlpha(m.shield > 0 ? 1 : 0.45);
    this.poison.text.setText(`Poison ${m.poison}`).setColor(m.poison > 0 ? COLORS.poison : COLORS.mutedText);
    this.poison.icon.setAlpha(m.poison > 0 ? 1 : 0.45);
    this.energy.text.setText(`Energy ${m.energy}`);
    this.renderPips(m);
    // Powers in play have their own row (PowersRow), so only the piles are listed here.
    this.hand.text.setText(`Hand ${m.handCount}`);
    this.draw.text.setText(`Draw ${m.drawCount}`);
    this.discard.text.setText(`Discard ${m.discardCount}`);
  }

  /** One pip per point of normal energy, lit while unspent; anything above it (Momentum, the second-player bonus) shows as "+N". */
  private renderPips(m: SideModel): void {
    const { x, y } = this.area;
    while (this.pips.length < m.maxEnergy) {
      const i = this.pips.length;
      this.pips.push(this.scene.add.rectangle(x + 440 + 3 + i * (PIP + 6), y + 44, PIP, PIP, COLORS.activeEdge).setOrigin(0, 0.5).setStrokeStyle(2, 0x302616));
    }
    this.pips.forEach((pip, i) => {
      pip.setVisible(i < m.maxEnergy).setFillStyle(COLORS.activeEdge, i < m.energy ? 1 : 0.15);
    });
    const extra = Math.max(0, m.energy - m.maxEnergy);
    this.energyExtra.setX(x + 440 + 3 + m.maxEnergy * (PIP + 6)).setText(extra > 0 ? `+${extra}` : '');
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
