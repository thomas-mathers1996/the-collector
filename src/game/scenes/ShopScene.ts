import Phaser from 'phaser';
import { CARD_BY_ID, CARDS } from '../../content/cards';
import { buyPack, distinctOwned, ECONOMY, openPack, ownedCount, totalCopies, type Collection, type PackCard } from '../../meta';
import { CARD_HEIGHT, CARD_WIDTH, COLORS, FONT_FAMILY, GAME_WIDTH } from '../layout';
import { getProfile, setProfile } from '../profileStore';
import { Button } from '../ui/Button';
import { CardView } from '../ui/CardView';
import { RARITY_COLOR, RARITY_LABEL } from '../ui/labels';
import { addText } from '../ui/text';
import type { MenuSceneData } from './MenuScene';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';

export interface ShopSceneData {
  /** The menu's selections, handed back on Esc so nothing is lost. */
  menu?: MenuSceneData;
  /** Opened from the bedroom: leaving goes back there instead of to the menu. */
  fromRoom?: boolean;
}

const LEFT = 60;
const SLOT_GAP = 36;
const SLOTS_TOP = 250;
const FLIP_MS = 140;

/** One face-down card of the booster being revealed. Its container's origin is the card's centre, so it flips in place. */
interface Slot {
  card: PackCard;
  holder: Phaser.GameObjects.Container;
  back: Phaser.GameObjects.Image;
  revealed: boolean;
}

/**
 * The shop and booster opening (GDD §3 "Shop", §7). Buying asks for a second
 * click to confirm. Opening a booster saves its cards at once, so leaving
 * mid-reveal loses nothing; the reveal itself only shows them, one card at a
 * time, with rarity colours and a "NEW" badge. Reached from the menu until
 * the room arrives in Phase 5.
 */
export class ShopScene extends Phaser.Scene {
  private menuData: MenuSceneData = {};
  private fromRoom = false;
  private confirmingBuy = false;
  private slots: Slot[] = [];
  private revealLayer: Phaser.GameObjects.Container | null = null;
  /** The collection shown in the header: the one before the open booster until its last card is revealed. */
  private shownCollection: Collection = {};
  private header!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private buyButton!: Button;
  private openButton!: Button;
  private revealAllButton!: Button;

  constructor() {
    super(SCENE_KEYS.shop);
  }

  init(data: ShopSceneData): void {
    this.menuData = data.menu ?? {};
    this.fromRoom = data.fromRoom ?? false;
    this.confirmingBuy = false;
    this.slots = [];
    this.revealLayer = null;
    this.shownCollection = getProfile().collection;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    addText(this, LEFT, 18, 'Shop', { fontFamily: FONT_FAMILY, fontSize: '30px', color: COLORS.gold, fontStyle: 'bold' });
    this.header = addText(this, LEFT + 110, 30, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.text });
    new Button(this, { x: GAME_WIDTH - LEFT - 120, y: 18, width: 120, height: 34 }, 'Back (Esc)', () => {
      this.back();
    }, 15);

    addText(
      this,
      LEFT,
      74,
      `A booster holds ${ECONOMY.commonSlots + 2} cards: ${ECONOMY.commonSlots} common, 1 uncommon, and 1 more that is rare ${Math.round(ECONOMY.rareChance * 100)}% of the time (otherwise uncommon). Duplicates can happen.`,
      { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.mutedText, wordWrap: { width: GAME_WIDTH - 2 * LEFT } },
    );

    this.buyButton = new Button(this, { x: LEFT, y: 112, width: 300, height: 52 }, '', () => {
      this.buy();
    }, 18);
    this.openButton = new Button(this, { x: LEFT + 316, y: 112, width: 260, height: 52 }, '', () => {
      this.openNext();
    }, 18);
    this.revealAllButton = new Button(this, { x: LEFT + 592, y: 112, width: 200, height: 52 }, 'Reveal all (A)', () => {
      this.revealAll();
    }, 18);
    this.message = addText(this, LEFT, 176, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.text });
    this.hint = addText(this, LEFT, 660, '', { fontFamily: FONT_FAMILY, fontSize: '13px', color: COLORS.mutedText, lineSpacing: 4 });

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      this.onKey(event.key);
    });
    this.refresh();
  }

  private onKey(key: string): void {
    switch (key) {
      case 'Escape':
        if (this.confirmingBuy) this.cancelBuy();
        else this.back();
        return;
      case 'b':
      case 'B':
        this.buy();
        return;
      case 'o':
      case 'O':
        this.openNext();
        return;
      case 'a':
      case 'A':
        this.revealAll();
        return;
      case ' ':
      case 'Enter':
        if (this.confirmingBuy) this.buy();
        else if (this.unrevealed() !== undefined) this.revealNext();
        else this.openNext();
        return;
      default:
        return;
    }
  }

  // ---- Buying -----------------------------------------------------------------

  /** The first click asks for confirmation; the second one spends the coins. */
  private buy(): void {
    const profile = getProfile();
    if (profile.coins < ECONOMY.packPrice) {
      this.cancelBuy();
      this.setMessage(`A booster costs ${ECONOMY.packPrice} coins and you have ${profile.coins}. Win duels to earn more.`, COLORS.warning);
      return;
    }
    if (!this.confirmingBuy) {
      this.confirmingBuy = true;
      this.setMessage(`Spend ${ECONOMY.packPrice} of your ${profile.coins} coins on a booster? Click again (or press B) to buy, Esc to cancel.`, COLORS.gold);
      this.refresh();
      return;
    }
    this.confirmingBuy = false;
    const result = buyPack(profile);
    if (!result.ok) {
      this.setMessage(`A booster costs ${ECONOMY.packPrice} coins and you have ${profile.coins}.`, COLORS.warning);
    } else {
      setProfile(result.profile);
      this.setMessage(`Bought a booster for ${ECONOMY.packPrice} coins. Press O to open it.`, COLORS.heal);
    }
    this.refresh();
  }

  private cancelBuy(): void {
    if (!this.confirmingBuy) return;
    this.confirmingBuy = false;
    this.setMessage('', COLORS.text);
    this.refresh();
  }

  // ---- Opening and the reveal -------------------------------------------------

  /** Opens the next booster once the current one is fully revealed. The cards are saved before the first one is turned over. */
  private openNext(): void {
    this.cancelBuy();
    if (this.unrevealed() !== undefined) {
      this.revealNext();
      return;
    }
    const before = getProfile();
    const result = openPack(before);
    if (!result.ok) {
      this.setMessage('You have no boosters to open. Buy one first.', COLORS.warning);
      return;
    }
    setProfile(result.profile);
    this.shownCollection = before.collection;
    this.showFaceDown(result.cards);
    this.setMessage('Click a card or press Space to turn it over.', COLORS.text);
    this.refresh();
  }

  private showFaceDown(cards: readonly PackCard[]): void {
    this.revealLayer?.destroy();
    this.slots = [];
    const layer = this.add.container(0, 0);
    const rowWidth = cards.length * CARD_WIDTH + (cards.length - 1) * SLOT_GAP;
    const left = (GAME_WIDTH - rowWidth) / 2;
    cards.forEach((card, i) => {
      const x = left + i * (CARD_WIDTH + SLOT_GAP) + CARD_WIDTH / 2;
      const y = SLOTS_TOP + CARD_HEIGHT / 2;
      const back = this.add.image(0, 0, TEXTURE_KEYS.cardBack).setInteractive({ useHandCursor: true });
      const holder = this.add.container(x, y, [back]);
      layer.add(holder);
      const slot: Slot = { card, holder, back, revealed: false };
      back.on('pointerdown', () => {
        this.reveal(slot);
      });
      this.slots.push(slot);
      // Deal the cards in from above, one after another.
      holder.setAlpha(0).setY(y - 30);
      this.tweens.add({ targets: holder, alpha: 1, y, duration: 180, delay: i * 70, ease: 'Quad.easeOut' });
    });
    this.revealLayer = layer;
  }

  private unrevealed(): Slot | undefined {
    return this.slots.find((s) => !s.revealed);
  }

  private revealNext(): void {
    const slot = this.unrevealed();
    if (slot !== undefined) this.reveal(slot);
  }

  private revealAll(): void {
    this.cancelBuy();
    for (const slot of this.slots) if (!slot.revealed) this.reveal(slot);
  }

  /** Turns one card over: the back narrows to nothing, then the card face widens from nothing. */
  private reveal(slot: Slot): void {
    if (slot.revealed) return;
    slot.revealed = true;
    this.cancelBuy();
    slot.back.disableInteractive();
    this.tweens.add({
      targets: slot.back,
      scaleX: 0,
      duration: FLIP_MS,
      ease: 'Quad.easeIn',
      onComplete: () => {
        slot.back.destroy();
        this.showFace(slot);
      },
    });
    if (this.unrevealed() === undefined) this.finishReveal();
    else this.refresh();
  }

  private showFace(slot: Slot): void {
    const { card, holder } = slot;
    const definition = CARD_BY_ID.get(card.cardId);
    if (definition === undefined) return;
    const rarityColor = Phaser.Display.Color.HexStringToColor(RARITY_COLOR[card.rarity]).color;
    const glow = this.add
      .rectangle(0, 0, CARD_WIDTH + 10, CARD_HEIGHT + 10, rarityColor, card.rarity === 'rare' ? 0.35 : 0)
      .setStrokeStyle(card.rarity === 'common' ? 2 : 4, rarityColor);
    const face = new CardView(this, -CARD_WIDTH / 2, -CARD_HEIGHT / 2, { instanceId: -1, cardId: card.cardId }, definition);
    const rarity = addText(this, 0, CARD_HEIGHT / 2 + 14, RARITY_LABEL[card.rarity], {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: RARITY_COLOR[card.rarity],
      fontStyle: 'bold',
    }).setOrigin(0.5, 0);
    const owned = ownedCount(getProfile().collection, card.cardId);
    const ownedText = addText(this, 0, CARD_HEIGHT / 2 + 38, `You own ${owned}`, { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.mutedText }).setOrigin(0.5, 0);
    const flipping = this.add.container(0, 0, [glow, face]).setScale(0, 1);
    holder.add([flipping, rarity, ownedText]);
    if (card.isNew) holder.add(this.newBadge());
    this.tweens.add({ targets: flipping, scaleX: 1, duration: FLIP_MS, ease: 'Quad.easeOut' });
    // A rare card gets a little extra: the whole slot pops.
    if (card.rarity === 'rare') this.tweens.add({ targets: holder, scale: 1.08, duration: 160, delay: FLIP_MS, yoyo: true, ease: 'Quad.easeOut' });
  }

  private newBadge(): Phaser.GameObjects.Container {
    const label = addText(this, 0, 0, 'NEW', { fontFamily: FONT_FAMILY, fontSize: '15px', color: COLORS.cardText, fontStyle: 'bold' }).setOrigin(0.5, 0.5);
    const box = this.add.rectangle(0, 0, label.width + 16, label.height + 6, Phaser.Display.Color.HexStringToColor(COLORS.gold).color).setStrokeStyle(2, COLORS.cardEdge);
    return this.add.container(CARD_WIDTH / 2 - 14, -CARD_HEIGHT / 2 - 4, [box, label]).setAngle(8);
  }

  private finishReveal(): void {
    this.shownCollection = getProfile().collection;
    const fresh = this.slots.filter((s) => s.card.isNew).length;
    const rare = this.slots.find((s) => s.card.rarity === 'rare');
    const parts = [fresh === 0 ? 'No new cards this time.' : fresh === 1 ? '1 new card!' : `${fresh} new cards!`];
    if (rare !== undefined) parts.push(`A rare: ${CARD_BY_ID.get(rare.card.cardId)?.name ?? rare.card.cardId}.`);
    parts.push(getProfile().unopenedPacks > 0 ? 'Press O to open the next one.' : 'Add new cards to your deck in the deckbuilder (D from the menu).');
    this.setMessage(parts.join(' '), fresh > 0 || rare !== undefined ? COLORS.gold : COLORS.text);
    this.refresh();
  }

  // ---- Screen -------------------------------------------------------------------

  private refresh(): void {
    const profile = getProfile();
    const collection = this.shownCollection;
    this.header.setText(
      `Coins: ${profile.coins}   ·   Unopened boosters: ${profile.unopenedPacks}   ·   Collected ${distinctOwned(collection, CARDS)} of ${CARDS.length} cards, ${totalCopies(collection)} copies`,
    );

    const affordable = profile.coins >= ECONOMY.packPrice;
    this.buyButton.setText(this.confirmingBuy ? `Confirm: pay ${ECONOMY.packPrice}?` : `Buy booster: ${ECONOMY.packPrice} coins (B)`);
    this.buyButton.setSelected(this.confirmingBuy).setEnabled(affordable);

    const revealing = this.unrevealed() !== undefined;
    const opened = this.slots.length > 0;
    const openLabel = profile.unopenedPacks === 0 ? 'No boosters to open' : opened ? `Open next (O): ${profile.unopenedPacks} left` : `Open booster (O): ${profile.unopenedPacks}`;
    this.openButton.setText(revealing ? 'Turn over next (Space)' : openLabel);
    this.openButton.setEnabled(revealing || profile.unopenedPacks > 0);
    this.revealAllButton.setEnabled(revealing);

    const coinsNote = affordable ? '' : `You need ${ECONOMY.packPrice - profile.coins} more coins for a booster. `;
    this.hint.setText(
      `${coinsNote}Win ${ECONOMY.winReward} coins per duel (+${ECONOMY.firstWinBonus} the first time you beat a rival), ${ECONOMY.lossReward} for a loss. Practice matches pay nothing.\nB: buy   O: open   Space: turn over the next card   A: reveal all   Esc: back to the menu. Opened cards are saved straight away.`,
    );
  }

  private setMessage(text: string, color: string): void {
    this.message.setText(text).setColor(color);
  }

  private back(): void {
    if (this.fromRoom) this.scene.start(SCENE_KEYS.room);
    else this.scene.start(SCENE_KEYS.menu, this.menuData);
  }
}

