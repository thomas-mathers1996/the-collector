import Phaser from 'phaser';
import { CARD_BY_ID } from '../../content/cards';
import { ownedCount, type PackCard } from '../../meta';
import { playSfx } from '../audio/sound';
import { CARD_HEIGHT, CARD_WIDTH, COLORS, FONT_FAMILY } from '../layout';
import { getProfile } from '../profileStore';
import { TEXTURE_KEYS } from '../scenes/keys';
import { CardView } from './CardView';
import { burst, hexColor, sparkleRing, twinkle } from './fx';
import { RARITY_COLOR, RARITY_LABEL } from './labels';
import { addText } from './text';

const SLOT_GAP = 36;
const FLIP_MS = 140;
const GOLD = hexColor(COLORS.gold);

/** One face-down card of the booster being revealed. Its container's origin is the card's centre, so it flips in place. */
interface Slot {
  card: PackCard;
  holder: Phaser.GameObjects.Container;
  back: Phaser.GameObjects.Image;
  revealed: boolean;
}

export interface PackRevealOptions {
  /** The centre of the row of cards, horizontally, and the top of the cards. */
  owned?: (id: string) => number;
  centerX: number;
  top: number;
  depth?: number;
  /** Called after every card turned over (and after `show`), so the screen can update its buttons. */
  onChange?: () => void;
  /** Called once, when the last card of a booster has been turned over. */
  onFinished?: (cards: readonly PackCard[]) => void;
}

/**
 * The booster reveal (GDD §7), shared by the shop, the computer's Shop app
 * and the desk: five face-down cards dealt in a row, turned over one at a
 * time (click, `revealNext` or `revealAll`) with rarity colours, a "NEW"
 * badge and owned counts. It only shows cards: the booster must already be
 * opened and saved, so leaving mid-reveal loses nothing.
 */
export class PackReveal {
  private slots: Slot[] = [];
  private layer: Phaser.GameObjects.Container | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: PackRevealOptions,
  ) {}

  /** Deals a new booster face down, replacing the last one. */
  show(cards: readonly PackCard[]): void {
    const { scene } = this;
    this.clear();
    const layer = scene.add.container(0, 0).setDepth(this.options.depth ?? 0);
    const rowWidth = cards.length * CARD_WIDTH + (cards.length - 1) * SLOT_GAP;
    const left = this.options.centerX - rowWidth / 2;
    cards.forEach((card, i) => {
      const x = left + i * (CARD_WIDTH + SLOT_GAP) + CARD_WIDTH / 2;
      const y = this.options.top + CARD_HEIGHT / 2;
      const back = scene.add.image(0, 0, TEXTURE_KEYS.cardBack).setInteractive({ useHandCursor: true });
      const holder = scene.add.container(x, y, [back]);
      layer.add(holder);
      const slot: Slot = { card, holder, back, revealed: false };
      back.on('pointerdown', () => {
        this.reveal(slot);
      });
      this.slots.push(slot);
      // Deal the cards in from above, one after another.
      holder.setAlpha(0).setY(y - 30);
      scene.tweens.add({ targets: holder, alpha: 1, y, duration: 180, delay: i * 70, ease: 'Quad.easeOut' });
    });
    this.layer = layer;
    playSfx('packTear');
    this.options.onChange?.();
  }

  /** Removes the cards from the screen. */
  clear(): void {
    this.layer?.destroy();
    this.layer = null;
    this.slots = [];
  }

  /** True while some card of the booster is still face down. */
  get revealing(): boolean {
    return this.slots.some((s) => !s.revealed);
  }

  /** True once a booster has been dealt (and not cleared). */
  get shown(): boolean {
    return this.slots.length > 0;
  }

  revealNext(): void {
    const slot = this.slots.find((s) => !s.revealed);
    if (slot !== undefined) this.reveal(slot);
  }

  revealAll(): void {
    for (const slot of this.slots) if (!slot.revealed) this.reveal(slot);
  }

  /** Turns one card over: the back narrows to nothing, then the card face widens from nothing. */
  private reveal(slot: Slot): void {
    if (slot.revealed) return;
    slot.revealed = true;
    slot.back.disableInteractive();
    playSfx('cardFlip');
    this.scene.tweens.add({
      targets: slot.back,
      scaleX: 0,
      duration: FLIP_MS,
      ease: 'Quad.easeIn',
      onComplete: () => {
        slot.back.destroy();
        this.showFace(slot);
      },
    });
    if (!this.revealing) this.options.onFinished?.(this.slots.map((s) => s.card));
    this.options.onChange?.();
  }

  private showFace(slot: Slot): void {
    const { scene } = this;
    const { card, holder } = slot;
    const definition = CARD_BY_ID.get(card.cardId);
    if (definition === undefined || !holder.active) return;
    // A rare chimes; a card the player did not own before sparkles.
    if (card.rarity === 'rare') playSfx('rare');
    else if (card.isNew) playSfx('newCard');
    const rarityColor = Phaser.Display.Color.HexStringToColor(RARITY_COLOR[card.rarity]).color;
    const glow = scene.add
      .rectangle(0, 0, CARD_WIDTH + 10, CARD_HEIGHT + 10, rarityColor, card.rarity === 'rare' ? 0.35 : 0)
      .setStrokeStyle(card.rarity === 'common' ? 2 : 4, rarityColor);
    const face = new CardView(scene, -CARD_WIDTH / 2, -CARD_HEIGHT / 2, { instanceId: -1, cardId: card.cardId }, definition);
    const rarity = addText(scene, 0, CARD_HEIGHT / 2 + 14, RARITY_LABEL[card.rarity], {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: RARITY_COLOR[card.rarity],
      fontStyle: 'bold',
    }).setOrigin(0.5, 0);
    const owned = this.options.owned?.(card.cardId) ?? ownedCount(getProfile().collection, card.cardId);
    const ownedText = addText(scene, 0, CARD_HEIGHT / 2 + 38, `${this.options.owned ? 'Pool' : 'You own'} ${owned}`, { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.mutedText }).setOrigin(0.5, 0);
    const flipping = scene.add.container(0, 0, [glow, face]).setScale(0, 1);
    holder.add([flipping, rarity, ownedText]);
    if (card.isNew) holder.add(this.newBadge());
    scene.tweens.add({ targets: flipping, scaleX: 1, duration: FLIP_MS, ease: 'Quad.easeOut' });
    if (card.rarity === 'rare') this.celebrateRare(holder, rarityColor);
    else if (card.isNew) {
      // A card the player did not own before: a small burst of gold.
      scene.time.delayedCall(FLIP_MS, () => {
        if (holder.active) burst(scene, 0, 0, { color: [GOLD, 0xffffff], count: 12, distance: CARD_WIDTH * 0.8, size: 6, parent: holder });
      });
    }
  }

  /**
   * A rare gets more: the slot pops, a ring of stars bursts around it, and
   * stars keep twinkling on its edge for as long as it is shown.
   */
  private celebrateRare(holder: Phaser.GameObjects.Container, color: number): void {
    const { scene } = this;
    scene.tweens.add({ targets: holder, scale: 1.08, duration: 160, delay: FLIP_MS, yoyo: true, ease: 'Quad.easeOut' });
    scene.time.delayedCall(FLIP_MS, () => {
      if (!holder.active) return;
      burst(scene, 0, 0, { color: [color, GOLD, 0xffffff], count: 18, distance: CARD_WIDTH, size: 6, parent: holder });
      sparkleRing(scene, 0, 0, CARD_WIDTH + 24, CARD_HEIGHT + 24, { color: GOLD, count: 12, scale: 3, parent: holder });
      twinkle(scene, 0, 0, CARD_WIDTH + 14, CARD_HEIGHT + 14, { color: 0xffffff, everyMs: 260, scale: 2, duration: 520, parent: holder });
    });
  }

  private newBadge(): Phaser.GameObjects.Container {
    const { scene } = this;
    const label = addText(scene, 0, 0, 'NEW', { fontFamily: FONT_FAMILY, fontSize: '15px', color: COLORS.cardText, fontStyle: 'bold' }).setOrigin(0.5, 0.5);
    const box = scene.add.rectangle(0, 0, label.width + 16, label.height + 6, Phaser.Display.Color.HexStringToColor(COLORS.gold).color).setStrokeStyle(2, COLORS.cardEdge);
    return scene.add.container(CARD_WIDTH / 2 - 14, -CARD_HEIGHT / 2 - 4, [box, label]).setAngle(8);
  }
}

/** The line shown when a booster is fully revealed: new cards and any rare. */
export function revealSummary(cards: readonly PackCard[]): { text: string; exciting: boolean } {
  const fresh = cards.filter((c) => c.isNew).length;
  const rare = cards.find((c) => c.rarity === 'rare');
  const parts = [fresh === 0 ? 'No new cards this time.' : fresh === 1 ? '1 new card!' : `${fresh} new cards!`];
  if (rare !== undefined) parts.push(`A rare: ${CARD_BY_ID.get(rare.cardId)?.name ?? rare.cardId}.`);
  return { text: parts.join(' '), exciting: fresh > 0 || rare !== undefined };
}
