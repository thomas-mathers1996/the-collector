import type Phaser from 'phaser';
import { CARDS } from '../../content/cards';
import { buyPack, distinctOwned, ECONOMY, openPack, totalCopies, type Collection, type PackCard } from '../../meta';
import { COLORS, FONT_FAMILY } from '../layout';
import { getProfile, setProfile } from '../profileStore';
import { Button } from '../ui/Button';
import { PackReveal, revealSummary } from '../ui/PackReveal';
import { addText } from '../ui/text';
import { TEXTURE_KEYS } from '../scenes/keys';
import type { AppArea, ComputerApp } from './apps';
import { BOOSTER_SIZE, UI_SCALE } from './computerArt';
import { playSfx } from '../audio/sound';

const PAD = 16;
const TILE = { width: 360, height: 120 } as const;

/**
 * The computer's Shop app (GDD §3 "Shop", §7): buy a booster for coins and
 * open it straight away. Buying asks for a second click; the booster is
 * bought and opened in one step and saved before the reveal, so leaving
 * mid-reveal loses nothing. Boosters already owned are opened at the desk.
 */
export class ShopApp implements ComputerApp {
  private confirmingBuy = false;
  /** The collection shown in the header: the one before the open booster until its last card is revealed. */
  private shownCollection: Collection;
  private readonly header: Phaser.GameObjects.Text;
  private readonly message: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly buyButton: Button;
  private readonly revealAllButton: Button;
  private readonly reveal: PackReveal;

  constructor(
    scene: Phaser.Scene,
    area: AppArea,
    depth: number,
    private readonly onProfileChanged: () => void,
  ) {
    this.shownCollection = getProfile().collection;
    const left = area.x + PAD;
    this.header = addText(scene, left, area.y + 14, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.text }).setDepth(depth);

    const tileTop = area.y + 44;
    scene.add.rectangle(left, tileTop, TILE.width, TILE.height, COLORS.button).setOrigin(0, 0).setStrokeStyle(2, COLORS.panelEdge).setDepth(depth);
    scene.add
      .image(left + 16, tileTop + (TILE.height - BOOSTER_SIZE.height * UI_SCALE) / 2, TEXTURE_KEYS.booster)
      .setOrigin(0, 0)
      .setScale(UI_SCALE)
      .setDepth(depth);
    const textLeft = left + 16 + BOOSTER_SIZE.width * UI_SCALE + 20;
    addText(scene, textLeft, tileTop + 18, 'Booster pack', { fontFamily: FONT_FAMILY, fontSize: '20px', color: COLORS.text, fontStyle: 'bold' }).setDepth(depth);
    addText(scene, textLeft, tileTop + 50, `${ECONOMY.packPrice} coins`, { fontFamily: FONT_FAMILY, fontSize: '18px', color: COLORS.gold, fontStyle: 'bold' }).setDepth(depth);
    addText(scene, textLeft, tileTop + 80, `${ECONOMY.commonSlots + 2} cards`, { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.mutedText }).setDepth(depth);

    const rightLeft = left + TILE.width + 20;
    addText(
      scene,
      rightLeft,
      tileTop,
      `${ECONOMY.commonSlots} common, 1 uncommon, and 1 more that is rare ${Math.round(ECONOMY.rareChance * 100)}% of the time (otherwise uncommon). Duplicates can happen.`,
      { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.mutedText, wordWrap: { width: area.x + area.width - PAD - rightLeft } },
    ).setDepth(depth);
    this.buyButton = new Button(scene, { x: rightLeft, y: tileTop + 60, width: 320, height: 56 }, '', () => {
      this.buy();
    }, 18).setDepth(depth);
    this.revealAllButton = new Button(scene, { x: rightLeft + 336, y: tileTop + 60, width: 224, height: 56 }, 'Reveal all (A)', () => {
      this.reveal.revealAll();
    }, 18).setDepth(depth);

    this.message = addText(scene, left, tileTop + TILE.height + 14, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.text }).setDepth(depth);
    this.reveal = new PackReveal(scene, {
      centerX: area.x + area.width / 2,
      top: tileTop + TILE.height + 48,
      depth: depth + 5,
      onChange: () => {
        this.refresh();
      },
      onFinished: (cards) => {
        this.finishReveal(cards);
      },
    });
    this.hint = addText(scene, left, area.y + area.height - 44, '', { fontFamily: FONT_FAMILY, fontSize: '13px', color: COLORS.mutedText, lineSpacing: 4 }).setDepth(depth);
    this.refresh();
  }

  onKey(key: string): boolean {
    switch (key) {
      case 'Escape':
        if (!this.confirmingBuy) return false;
        this.cancelBuy();
        return true;
      case 'b':
      case 'B':
        this.buy();
        return true;
      case 'a':
      case 'A':
        this.reveal.revealAll();
        return true;
      case ' ':
      case 'Enter':
        if (this.confirmingBuy) this.buy();
        else this.reveal.revealNext();
        return true;
      default:
        return false;
    }
  }

  /** The first click asks for confirmation; the second spends the coins and opens the booster at once. */
  private buy(): void {
    if (this.reveal.revealing) {
      this.reveal.revealNext();
      return;
    }
    const profile = getProfile();
    if (profile.coins < ECONOMY.packPrice) {
      this.confirmingBuy = false;
      this.setMessage(`A booster costs ${ECONOMY.packPrice} coins and you have ${profile.coins}. Win duels to earn more.`, COLORS.warning);
      this.refresh();
      return;
    }
    if (!this.confirmingBuy) {
      this.confirmingBuy = true;
      this.setMessage(`Spend ${ECONOMY.packPrice} of your ${profile.coins} coins on a booster? Click again (or press B) to buy it, Esc to cancel.`, COLORS.gold);
      this.refresh();
      return;
    }
    this.confirmingBuy = false;
    const bought = buyPack(profile);
    const opened = bought.ok ? openPack(bought.profile) : null;
    if (opened === null || !opened.ok) {
      this.setMessage(`A booster costs ${ECONOMY.packPrice} coins and you have ${profile.coins}.`, COLORS.warning);
      playSfx('deny');
      this.refresh();
      return;
    }
    setProfile(opened.profile);
    playSfx('purchase');
    this.onProfileChanged();
    this.shownCollection = profile.collection;
    this.setMessage(`Bought a booster for ${ECONOMY.packPrice} coins. Click a card or press Space to turn it over.`, COLORS.heal);
    this.reveal.show(opened.cards);
  }

  private cancelBuy(): void {
    this.confirmingBuy = false;
    this.setMessage('', COLORS.text);
    this.refresh();
  }

  private finishReveal(cards: readonly PackCard[]): void {
    this.shownCollection = getProfile().collection;
    const summary = revealSummary(cards);
    const tip = cards.some((c) => c.isNew) ? ' Add them to your deck at your desk.' : '';
    this.setMessage(`${summary.text}${tip}`, summary.exciting ? COLORS.gold : COLORS.text);
  }

  private setMessage(text: string, color: string): void {
    this.message.setText(text).setColor(color);
  }

  private refresh(): void {
    const profile = getProfile();
    const collection = this.shownCollection;
    const waiting = profile.unopenedPacks > 0 ? `   ·   ${profile.unopenedPacks} unopened on your desk` : '';
    this.header.setText(`Coins ${profile.coins}${waiting}   ·   Collected ${distinctOwned(collection, CARDS)} of ${CARDS.length} cards, ${totalCopies(collection)} copies`);
    const affordable = profile.coins >= ECONOMY.packPrice;
    const revealing = this.reveal.revealing;
    this.buyButton.setText(
      revealing ? 'Turn over next (Space)' : this.confirmingBuy ? `Confirm: pay ${ECONOMY.packPrice}?` : `Buy and open: ${ECONOMY.packPrice} (B)`,
    );
    this.buyButton.setSelected(this.confirmingBuy).setEnabled(affordable || revealing);
    this.revealAllButton.setEnabled(revealing);
    const coinsNote = affordable ? '' : `You need ${ECONOMY.packPrice - profile.coins} more coins for a booster. `;
    this.hint.setText(
      `${coinsNote}A win pays ${ECONOMY.winReward} coins (+${ECONOMY.firstWinBonus} the first time you beat a rival), a loss ${ECONOMY.lossReward}.\nB: buy and open   Space: turn over the next card   A: reveal all   Esc: close the window`,
    );
  }
}
