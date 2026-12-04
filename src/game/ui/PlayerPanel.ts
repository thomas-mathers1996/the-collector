import Phaser from 'phaser';
import { COLORS, FONT_FAMILY, PORTRAIT_SIZE, type PortraitMood } from '../layout';
import { TEXTURE_KEYS } from '../scenes/keys';
import { burst, hexColor, rise } from './fx';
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
/** The pale strip that shows health just lost before it drains away. */
const HEALTH_LAG_COLOR = 0xf3dfb4;
/** At or below this share of health (and above 0) the portrait looks worried. */
const WORRIED_AT = 0.25;
const SHIELD = hexColor(COLORS.shield);
const POISON = hexColor(COLORS.poison);
const HEAL = hexColor(COLORS.heal);
const DAMAGE = hexColor(COLORS.damage);
const GOLD = hexColor(COLORS.gold);
/** While poisoned, a few bubbles rise from the portrait this often. */
const POISON_BUBBLE_MS = 1100;

/** Size classes for floating numbers: status changes, damage, and a heavy hit. */
export type FloatSize = 'status' | 'damage' | 'big';
const FLOAT_FONT: Record<FloatSize, string> = { status: '22px', damage: '30px', big: '40px' };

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
  private readonly healthLag: Phaser.GameObjects.Rectangle;
  private readonly healthGlow: Phaser.GameObjects.Rectangle;
  private readonly flashRect: Phaser.GameObjects.Rectangle;
  private readonly shieldAura: Phaser.GameObjects.Rectangle;
  private shownHealthWidth = BAR_WIDTH;
  private healthTween: Phaser.Tweens.Tween | null = null;
  private poisoned = false;
  private baseMood: PortraitMood = 'neutral';
  private lockedMood: PortraitMood | null = null;
  private moodTimer: Phaser.Time.TimerEvent | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly area: { x: number; y: number; width: number; height: number },
    name: string,
    /** Whose portrait: the player's or a rival's id (TEXTURE_KEYS.portrait). */
    private readonly who: string,
    accent: number,
    /** The duel's animation speed multiplier (fast animations), read when an effect starts. */
    private readonly speed: () => number = () => 1,
  ) {
    const { x, y, width, height } = area;
    this.border = scene.add.rectangle(x, y, width, height, COLORS.panel).setOrigin(0, 0).setStrokeStyle(3, COLORS.panelEdge);
    const px = x + 10 + PORTRAIT_SIZE / 2;
    const py = y + 10 + PORTRAIT_SIZE / 2;
    // While shielded, a pulsing frame in the shield colour surrounds the portrait.
    this.shieldAura = scene.add.rectangle(px, py, PORTRAIT_SIZE + 8, PORTRAIT_SIZE + 8).setStrokeStyle(4, SHIELD).setVisible(false);
    scene.tweens.add({ targets: this.shieldAura, alpha: { from: 1, to: 0.45 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.portrait = scene.add.image(px, py, TEXTURE_KEYS.portrait(who));
    this.flashRect = scene.add.rectangle(px, py, PORTRAIT_SIZE, PORTRAIT_SIZE, 0xffffff).setAlpha(0);
    addText(scene, x + 104, y + 8, name, {
      fontFamily: FONT_FAMILY,
      fontSize: '20px',
      color: Phaser.Display.Color.IntegerToColor(accent).rgba,
      fontStyle: 'bold',
    });
    this.icon(x + 104, y + 38, 'health');
    const barX = x + 104 + ICON + 6;
    scene.add.rectangle(barX, y + 38, BAR_WIDTH, BAR_HEIGHT, COLORS.healthBarBack).setOrigin(0, 0);
    this.healthLag = scene.add.rectangle(barX, y + 38, BAR_WIDTH, BAR_HEIGHT, HEALTH_LAG_COLOR).setOrigin(0, 0);
    this.healthFill = scene.add.rectangle(barX, y + 38, BAR_WIDTH, BAR_HEIGHT, COLORS.healthBar).setOrigin(0, 0);
    this.healthGlow = scene.add.rectangle(barX, y + 38, BAR_WIDTH, BAR_HEIGHT, HEAL).setOrigin(0, 0).setAlpha(0);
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

    scene.time.addEvent({
      delay: POISON_BUBBLE_MS,
      loop: true,
      callback: () => {
        if (this.poisoned) this.bubbles(2, 30);
      },
    });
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
    this.renderHealthBar(Math.round(BAR_WIDTH * ratio));
    this.healthText.setText(`${m.health} / ${m.maxHealth}`);
    this.shieldAura.setVisible(m.shield > 0);
    this.poisoned = m.poison > 0;
    const base: PortraitMood = m.health > 0 && ratio <= WORRIED_AT ? 'worried' : 'neutral';
    if (base !== this.baseMood) {
      this.baseMood = base;
      if (this.moodTimer === null && this.lockedMood === null) this.portrait.setTexture(TEXTURE_KEYS.portrait(this.who, base));
    }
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

  /**
   * The health bar: a loss drops the red fill at once and leaves a pale
   * strip that drains after a moment; a gain fills the bar up smoothly.
   */
  private renderHealthBar(width: number): void {
    if (width === this.shownHealthWidth) return;
    const speed = this.speed();
    this.healthTween?.stop();
    if (width < this.shownHealthWidth) {
      this.healthLag.width = Math.max(this.healthLag.width, this.shownHealthWidth);
      this.healthFill.width = width;
      this.healthTween = this.scene.tweens.add({ targets: this.healthLag, width, delay: 320 * speed, duration: 380 * speed, ease: 'Quad.easeIn' });
    } else {
      this.healthLag.width = width;
      this.healthTween = this.scene.tweens.add({ targets: this.healthFill, width, duration: 320 * speed, ease: 'Quad.easeOut' });
    }
    this.shownHealthWidth = width;
  }

  shake(strength = 6): void {
    const { x } = this.portraitCentre;
    this.scene.tweens.killTweensOf(this.portrait);
    this.portrait.setX(x);
    this.scene.tweens.add({ targets: this.portrait, x: x + strength, duration: 45 * this.speed(), yoyo: true, repeat: 3, onComplete: () => this.portrait.setX(x) });
  }

  /**
   * A number that pops out of the portrait, floats up and fades, such as
   * "-11". Damage numbers are larger than status changes, a heavy hit larger still.
   */
  float(text: string, color: string, offset = 0, size: FloatSize = 'status'): void {
    const { x, y } = this.portraitCentre;
    const speed = this.speed();
    const label = addText(this.scene, x + offset * 56, y - 6, text, { fontFamily: FONT_FAMILY, fontSize: FLOAT_FONT[size], color, fontStyle: 'bold', stroke: '#1b1726', strokeThickness: size === 'status' ? 4 : 6 })
      .setOrigin(0.5, 0.5)
      .setDepth(200)
      .setScale(size === 'status' ? 1.2 : 1.7);
    // Wide labels ("+3 poison") stay on screen even while they pop.
    label.setX(Math.max(label.x, label.displayWidth / 2 + 4));
    this.scene.tweens.add({ targets: label, scale: 1, duration: 160 * speed, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: label, y: y - 50, alpha: 0, delay: (size === 'status' ? 120 : 320) * speed, duration: 900 * speed, ease: 'Cubic.easeIn', onComplete: () => { label.destroy(); } });
  }

  // ---- Reactions to duel events (milestone 6.5) ----------------------------

  /** Health lost: a white flash, a shake, red pixels and a wince. */
  hit(big: boolean): void {
    this.flash(0xffffff, 0.9);
    this.shake(big ? 10 : 6);
    const { x, y } = this.portraitCentre;
    burst(this.scene, x, y, { color: [DAMAGE, 0xffffff, HEALTH_LAG_COLOR], count: big ? 16 : 9, distance: big ? 70 : 48, depth: 190, speed: this.speed() });
    this.react('hurt', 650);
  }

  /** A hit the shield took: a blue flash and chips flying off the shield frame. */
  blocked(): void {
    this.flash(SHIELD, 0.7);
    const { x, y } = this.portraitCentre;
    burst(this.scene, x, y, { color: [SHIELD, 0xffffff], count: 8, distance: 56, depth: 190, speed: this.speed() });
  }

  /** Shield gained: a frame that grows out of the portrait and fades. */
  shieldUp(): void {
    const { x, y } = this.portraitCentre;
    const ring = this.scene.add.rectangle(x, y, PORTRAIT_SIZE, PORTRAIT_SIZE).setStrokeStyle(4, SHIELD).setDepth(190);
    this.scene.tweens.add({ targets: ring, scale: 1.45, alpha: 0, duration: 420 * this.speed(), ease: 'Quad.easeOut', onComplete: () => { ring.destroy(); } });
  }

  /** The shield wore off: its frame breaks into pieces. */
  shieldBroken(): void {
    const { x, y } = this.portraitCentre;
    burst(this.scene, x, y, { color: SHIELD, count: 14, distance: 64, size: 6, depth: 190, speed: this.speed() });
  }

  /** Poison applied: bubbles in the poison colour. */
  poisonedBy(): void {
    this.flash(POISON, 0.45);
    this.bubbles(6, 50);
  }

  /** Poison ticked: a purple flash, bubbles and a wince. */
  poisonTick(): void {
    this.flash(POISON, 0.8);
    this.shake(5);
    this.bubbles(8, 60);
    this.react('hurt', 550);
  }

  /** Healed: green sparkles rise, the bar glows, and a smile. */
  healed(): void {
    const { x, y } = this.portraitCentre;
    rise(this.scene, x, y + 20, { color: [HEAL, 0xffffff], count: 6, spread: 60, height: 56, size: 4, sparkle: true, depth: 190, speed: this.speed() });
    this.healthGlow.setAlpha(0.8);
    this.scene.tweens.add({ targets: this.healthGlow, alpha: 0, duration: 500 * this.speed() });
    this.react('happy', 700);
  }

  /** Extra energy: a gold spark from the energy icon. */
  energized(): void {
    const icon = this.energy.icon;
    burst(this.scene, icon.x + ICON / 2, icon.y + ICON / 2, { color: GOLD, count: 8, distance: 30, depth: 190, speed: this.speed() });
  }

  /** Shows a mood for a moment, then goes back to the face that fits the health left. */
  react(mood: PortraitMood, ms: number): void {
    if (this.lockedMood !== null) return;
    this.moodTimer?.remove();
    this.portrait.setTexture(TEXTURE_KEYS.portrait(this.who, mood));
    this.moodTimer = this.scene.time.delayedCall(ms * this.speed(), () => {
      this.moodTimer = null;
      if (this.lockedMood === null) this.portrait.setTexture(TEXTURE_KEYS.portrait(this.who, this.baseMood));
    });
  }

  /** Keeps a mood for good (the results screen). */
  lockMood(mood: PortraitMood): void {
    this.moodTimer?.remove();
    this.moodTimer = null;
    this.lockedMood = mood;
    this.portrait.setTexture(TEXTURE_KEYS.portrait(this.who, mood));
  }

  private flash(color: number, alpha: number): void {
    this.scene.tweens.killTweensOf(this.flashRect);
    this.flashRect.setFillStyle(color).setAlpha(alpha);
    this.scene.tweens.add({ targets: this.flashRect, alpha: 0, duration: 260 * this.speed(), ease: 'Quad.easeIn' });
  }

  private bubbles(count: number, height: number): void {
    const { x, y } = this.portraitCentre;
    rise(this.scene, x, y + 24, { color: [POISON, 0xd9c2ff], count, spread: 56, height, size: 6, depth: 190, speed: this.speed() });
  }
}
