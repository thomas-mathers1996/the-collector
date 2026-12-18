import Phaser from 'phaser';
import { RULES } from '../../engine';
import { FONT_FAMILY } from '../layout';
import { TEXTURE_KEYS } from '../scenes/keys';
import { burst, rise } from '../ui/fx';
import { addText } from '../ui/text';
import type { Board } from '../lab/simultaneous';
import type { Projection } from './stackFeedback';

const BAR = 176;
const LAG = 0xf3dfb4;
const SHIELD = 0x7fb2ff;
const POISON = 0xb68cff;
const HEAL = 0x8ceac6;
const cream = '#fff0ce';
const gold = '#ffcf77';

export interface PanelSide {
  x: number;
  y: number;
  foe: boolean;
  name: string;
  portrait: string;
  board: Board;
  /** Names of the Powers in play. */
  powers?: string[];
  hurt?: boolean;
  /** Starting and maximum health (Brief 004 Adapt Long uses 60). */
  maxHp?: number;
}

/** One numeric value with its status icon, e.g. the shield chip. */
class Chip {
  readonly text: Phaser.GameObjects.Text;
  readonly icon: Phaser.GameObjects.Image;
  private shown: number;
  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    kind: 'shield' | 'poison',
    value: number,
  ) {
    this.icon = scene.add.image(x, y, TEXTURE_KEYS.statusIcon(kind)).setScale(2);
    this.text = addText(scene, x + 14, y, String(value), {
      color: cream,
      fontSize: '16px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
    this.shown = value;
    this.dim();
  }
  private dim() {
    const alpha = this.shown ? 1 : 0.45;
    this.icon.setAlpha(alpha);
    this.text.setAlpha(alpha);
  }
  /** Change the number, with a small pop when it grows. */
  set(value: number, pop = true) {
    if (value === this.shown) return;
    const grew = value > this.shown;
    this.shown = value;
    this.text.setText(String(value));
    this.dim();
    if (pop && grew) {
      this.scene.tweens.add({
        targets: [this.icon],
        scale: { from: 3, to: 2 },
        duration: 220,
        ease: 'Back.Out',
      });
    }
  }
}

/**
 * A compact player panel for the practice screens: portrait, current/max
 * health with a bar, shield and poison. During resolution it previews the
 * projected loss as a pale, pulsing part of the bar; at impact it plays the
 * shield, the strike and then poison as a second beat.
 */
export class StackPanel {
  private readonly portrait: Phaser.GameObjects.Image;
  private readonly hpText: Phaser.GameObjects.Text;
  private readonly forecast: Phaser.GameObjects.Text;
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly lag: Phaser.GameObjects.Rectangle;
  private readonly loss: Phaser.GameObjects.Rectangle;
  private readonly shieldChip: Chip;
  private readonly poisonChip: Chip;
  private readonly left: number;
  private hp: number;
  private readonly max: number;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly side: PanelSide,
  ) {
    const { x, y, foe, board } = side;
    this.max = side.maxHp ?? RULES.startingHealth;
    const tone = foe ? '#ffa39e' : '#8ceac6';
    scene.add.rectangle(x, y + 4, 202, 148, 0x100f1a);
    scene.add
      .rectangle(x, y, 202, 148, foe ? 0x402837 : 0x203b40)
      .setStrokeStyle(2, foe ? 0xb26979 : 0x549687);
    this.hp = board.hp;
    this.portrait = scene.add.image(x - 55, y - 22, this.face(side.hurt ? 'hurt' : this.mood(board.hp)));
    addText(scene, x + 40, y - 49, side.name, {
      color: tone,
      fontSize: '17px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.hpText = addText(scene, x + 40, y - 17, '', {
      color: gold,
      fontSize: '18px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.forecast = addText(scene, x + 40, y + 4, '', {
      color: '#ffa39e',
      fontSize: '12px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.left = x - BAR / 2;
    scene.add.rectangle(x, y + 23, BAR, 8, 0x171621);
    const width = this.width(board.hp);
    this.lag = scene.add.rectangle(this.left, y + 23, width, 8, LAG).setOrigin(0, 0.5);
    this.fill = scene.add.rectangle(this.left, y + 23, width, 8, foe ? 0xf38787 : 0x6ce6ba).setOrigin(0, 0.5);
    // Projected loss: the same colour, see-through, so it never reads as health already gone.
    this.loss = scene.add
      .rectangle(this.left + width, y + 23, 0, 8, foe ? 0xf38787 : 0x6ce6ba, 0.35)
      .setOrigin(1, 0.5)
      .setStrokeStyle(1, 0xffffff, 0.7)
      .setVisible(false);
    this.shieldChip = new Chip(scene, x - 64, y + 44, 'shield', board.shield);
    this.poisonChip = new Chip(scene, x + 6, y + 44, 'poison', board.poison);
    const powers = (side.powers ?? []).join(' • ');
    if (powers)
      addText(scene, x, y + 62, powers, {
        color: tone,
        fontSize: '16px',
        fontStyle: 'bold',
      })
        .setOrigin(0.5)
        .setScale((side.powers ?? []).length > 1 ? 0.8 : 1);
    this.showHp(board.hp);
  }

  private width(hp: number) {
    return Math.round((BAR * Math.max(0, hp)) / this.max);
  }
  private mood(hp: number) {
    return hp < this.max * 0.3 ? 'worried' : 'neutral';
  }
  private face(mood: 'neutral' | 'hurt' | 'worried') {
    const id = this.side.portrait;
    const key = TEXTURE_KEYS.portrait(id, mood);
    return this.scene.textures.exists(key) ? key : TEXTURE_KEYS.portrait(id);
  }
  private showHp(hp: number) {
    this.hpText.setText(String(hp) + ' / ' + String(this.max));
  }

  /** During resolution: the shield and poison so far, and the health at stake. */
  preview(p: Projection, poison: number) {
    this.shieldChip.set(p.shield);
    this.poisonChip.set(poison);
    const loss = this.hp - p.hp;
    this.forecast.setText(
      loss > 0 ? '→ ' + String(p.hp) + ' at impact' : p.healed ? '+' + String(p.healed) + ' heal' : '',
    );
    this.loss.setVisible(loss > 0);
    if (loss > 0) {
      this.loss
        .setPosition(this.left + this.width(this.hp), this.loss.y)
        .setSize(this.width(this.hp) - this.width(p.hp), 8);
      this.fill.width = this.width(p.hp);
      if (!this.scene.tweens.isTweening(this.loss))
        this.scene.tweens.add({
          targets: this.loss,
          alpha: { from: 1, to: 0.45 },
          duration: 520,
          yoyo: true,
          repeat: -1,
        });
    } else this.fill.width = this.width(this.hp);
  }

  /** A number that pops out of the portrait and floats away; bigger for bigger hits. */
  private float(
    text: string,
    color: string,
    size: number,
    dx = 0,
    from: { x: number; y: number } = this.portrait,
  ) {
    const { x, y } = from;
    const t = addText(this.scene, x + dx, y - 4, text, {
      fontFamily: FONT_FAMILY,
      fontSize: String(size) + 'px',
      color,
      fontStyle: 'bold',
      stroke: '#1b1726',
      strokeThickness: size > 22 ? 6 : 4,
    })
      .setOrigin(0.5)
      .setDepth(200)
      .setScale(1.5);
    this.scene.tweens.add({
      targets: t,
      scale: 1,
      duration: 160,
      ease: 'Back.Out',
    });
    this.scene.tweens.add({
      targets: t,
      y: y - 58,
      alpha: 0,
      delay: 420,
      duration: 900,
      ease: 'Cubic.In',
    });
  }

  private drop(hp: number) {
    const width = this.width(hp);
    this.lag.width = Math.max(this.lag.width, this.fill.width);
    this.fill.width = width;
    this.hp = hp;
    this.showHp(hp);
    this.scene.tweens.add({
      targets: this.lag,
      width,
      delay: 320,
      duration: 420,
      ease: 'Quad.In',
    });
  }

  private jolt(amount: number) {
    const { x } = this.portrait;
    const strength = Math.min(12, 3 + amount);
    this.scene.tweens.add({
      targets: this.portrait,
      x: x + strength,
      duration: 45,
      yoyo: true,
      repeat: 3,
      onComplete: () => this.portrait.setX(x),
    });
  }

  /**
   * The shared impact, from the resolver's numbers: shield first, then the
   * strike (with healing), then poison as its own beat `poisonDelay` ms later.
   */
  impact(p: Projection, before: Board, final: Board, poisonDelay: number) {
    this.scene.tweens.killTweensOf(this.loss);
    this.loss.setVisible(false);
    this.forecast.setText('');
    this.hp = before.hp;
    this.fill.width = this.lag.width = this.width(before.hp);
    const { x, y } = this.portrait;
    if (p.breaks) {
      this.shieldChip.set(0, false);
      burst(this.scene, x, y, {
        color: SHIELD,
        count: 18,
        distance: 70,
        size: 6,
        depth: 190,
      });
      this.float('Shield broken', '#9fc8ff', 16, 40, this.shieldChip.icon);
    } else if (p.blocked) {
      this.shieldChip.set(p.shieldLeft, false);
      burst(this.scene, x, y, {
        color: [SHIELD, 0xffffff],
        count: 6 + p.blocked,
        distance: 56,
        depth: 190,
      });
      this.float('-' + String(p.blocked) + ' shield', '#9fc8ff', 16, 40, this.shieldChip.icon);
    }
    const struck = Math.max(0, before.hp + p.healed - p.hit);
    if (p.healed) {
      rise(this.scene, x, y + 20, {
        color: [HEAL, 0xffffff],
        count: 6,
        spread: 60,
        height: 56,
        size: 4,
        sparkle: true,
        depth: 190,
      });
      this.float('+' + String(p.healed), '#8ceac6', 22, -34);
    }
    if (p.hit) {
      this.portrait.setTexture(this.face('hurt'));
      this.jolt(p.hit);
      burst(this.scene, x, y, {
        color: [0xff6b6b, 0xffffff, LAG],
        count: Math.min(24, 6 + p.hit),
        distance: 40 + p.hit * 3,
        depth: 190,
      });
      this.float('-' + String(p.hit), '#ff6b6b', p.hit >= 8 ? 40 : p.hit >= 4 ? 30 : 22);
    }
    this.drop(struck);
    if (p.tick)
      this.scene.time.delayedCall(poisonDelay, () => {
        this.poisonChip.set(final.poison, false);
        this.portrait.setTexture(this.face('hurt'));
        this.jolt(p.tick);
        rise(this.scene, x, y + 20, {
          color: [POISON, 0xffffff],
          count: 8,
          spread: 60,
          height: 60,
          size: 4,
          depth: 190,
        });
        this.float('-' + String(p.tick) + ' poison', '#c9a6ff', p.tick >= 4 ? 30 : 22, 0);
        this.drop(final.hp);
      });
    else this.poisonChip.set(final.poison, false);
    this.scene.time.delayedCall(poisonDelay + 700, () => {
      this.portrait.setTexture(this.face(this.mood(final.hp)));
    });
  }
}
