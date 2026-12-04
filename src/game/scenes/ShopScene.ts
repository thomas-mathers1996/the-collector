import Phaser from 'phaser';
import { CARDS } from '../../content/cards';
import { buyPack, distinctOwned, ECONOMY, openPack, totalCopies, type Collection, type PackCard } from '../../meta';
import { COLORS, FONT_FAMILY, GAME_WIDTH } from '../layout';
import { getProfile, setProfile } from '../profileStore';
import { Button } from '../ui/Button';
import { PackReveal, revealSummary } from '../ui/PackReveal';
import { addText } from '../ui/text';
import type { MenuSceneData } from './MenuScene';
import { SCENE_KEYS } from './keys';
import { playSfx } from '../audio/sound';

export interface ShopSceneData {
  /** The menu's selections, handed back on Esc so nothing is lost. */
  menu?: MenuSceneData;
  /** Opened from the bedroom: leaving goes back there instead of to the menu. */
  fromRoom?: boolean;
}

const LEFT = 60;
const SLOTS_TOP = 250;

/**
 * The shop and booster opening (GDD §3 "Shop", §7). Buying asks for a second
 * click to confirm. Opening a booster saves its cards at once, so leaving
 * mid-reveal loses nothing; the reveal itself only shows them, one card at a
 * time, with rarity colours and a "NEW" badge (`PackReveal`). Reached from
 * the dev menu; in the room the computer's Shop app does the same job.
 */
export class ShopScene extends Phaser.Scene {
  private menuData: MenuSceneData = {};
  private fromRoom = false;
  private confirmingBuy = false;
  private reveal!: PackReveal;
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
      this.reveal.revealAll();
    }, 18);
    this.reveal = new PackReveal(this, {
      centerX: GAME_WIDTH / 2,
      top: SLOTS_TOP,
      onChange: () => {
        this.cancelBuy();
        this.refresh();
      },
      onFinished: (cards) => {
        this.finishReveal(cards);
      },
    });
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
        this.reveal.revealAll();
        return;
      case ' ':
      case 'Enter':
        if (this.confirmingBuy) this.buy();
        else if (this.reveal.revealing) this.reveal.revealNext();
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
      playSfx('deny');
    } else {
      setProfile(result.profile);
      playSfx('purchase');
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
    if (this.reveal.revealing) {
      this.reveal.revealNext();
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
    this.reveal.show(result.cards);
    this.setMessage('Click a card or press Space to turn it over.', COLORS.text);
    this.refresh();
  }

  private finishReveal(cards: readonly PackCard[]): void {
    this.shownCollection = getProfile().collection;
    const summary = revealSummary(cards);
    const next = getProfile().unopenedPacks > 0 ? 'Press O to open the next one.' : 'Add new cards to your deck in the deckbuilder.';
    this.setMessage(`${summary.text} ${next}`, summary.exciting ? COLORS.gold : COLORS.text);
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

    const revealing = this.reveal.revealing;
    const opened = this.reveal.shown;
    const openLabel = profile.unopenedPacks === 0 ? 'No boosters to open' : opened ? `Open next (O): ${profile.unopenedPacks} left` : `Open booster (O): ${profile.unopenedPacks}`;
    this.openButton.setText(revealing ? 'Turn over next (Space)' : openLabel);
    this.openButton.setEnabled(revealing || profile.unopenedPacks > 0);
    this.revealAllButton.setEnabled(revealing);

    const coinsNote = affordable ? '' : `You need ${ECONOMY.packPrice - profile.coins} more coins for a booster. `;
    this.hint.setText(
      `${coinsNote}Win ${ECONOMY.winReward} coins per duel (+${ECONOMY.firstWinBonus} the first time you beat a rival), ${ECONOMY.lossReward} for a loss. Practice matches pay nothing.\nB: buy   O: open   Space: turn over the next card   A: reveal all   Esc: back to the ${this.fromRoom ? 'room' : 'menu'}. Opened cards are saved straight away.`,
    );
  }

  private setMessage(text: string, color: string): void {
    this.message.setText(text).setColor(color);
  }

  private back(): void {
    if (this.fromRoom) this.scene.start(SCENE_KEYS.room, {});
    else this.scene.start(SCENE_KEYS.menu, this.menuData);
  }
}

