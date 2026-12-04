import Phaser from 'phaser';
import { CARDS } from '../../content/cards';
import { activeDeckProblems, describePlayerDeckProblem, distinctOwned, openPack, totalCopies, type Collection, type PackCard } from '../../meta';
import { BOOSTER_SIZE, UI_SCALE } from '../computer/computerArt';
import { COLORS, FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH } from '../layout';
import { getProfile, setProfile } from '../profileStore';
import { ROOM_PALETTE } from '../room/roomArt';
import { Button } from '../ui/Button';
import { PackReveal, revealSummary } from '../ui/PackReveal';
import { addText } from '../ui/text';
import type { DeckbuilderSceneData } from './DeckbuilderScene';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';

const FADE_MS = 160;
const SURFACE = { x: 32, y: 20, width: GAME_WIDTH - 64, height: GAME_HEIGHT - 40 } as const;
const TILE_TOP = 92;
const TILE_HEIGHT = 140;
const BOOSTER_TILE = { x: 64, width: 560 } as const;
const DECK_TILE = { x: 656, width: 560 } as const;
const REVEAL_TOP = 300;
/** At most this many boosters are drawn in the pile; the count says the rest. */
const PILE_MAX = 4;

/**
 * The desk (GDD §3): the boosters the player owns wait here to be opened,
 * with the same reveal as the shop, and the deck box opens the deckbuilder.
 * A booster's cards are saved before the reveal, so leaving mid-reveal loses
 * nothing. Esc (or the deckbuilder's Esc) returns to the room by the desk.
 */
export class DeskScene extends Phaser.Scene {
  private leaving = false;
  /** The collection shown in the header: the one before the open booster until its last card is revealed. */
  private shownCollection: Collection = {};
  private header!: Phaser.GameObjects.Text;
  private pile!: Phaser.GameObjects.Container;
  private pileText!: Phaser.GameObjects.Text;
  private deckText!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;
  private openButton!: Button;
  private revealAllButton!: Button;
  private reveal!: PackReveal;

  constructor() {
    super(SCENE_KEYS.desk);
  }

  init(): void {
    this.leaving = false;
    this.shownCollection = getProfile().collection;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    this.drawSurface();
    addText(this, BOOSTER_TILE.x, 36, 'Your desk', { fontFamily: FONT_FAMILY, fontSize: '28px', color: COLORS.gold, fontStyle: 'bold' }).setStroke('#412b1c', 4);
    // Text straight on the wood uses the chunky face with an outline; the thin body face would blur under it.
    this.header = addText(this, DECK_TILE.x + DECK_TILE.width, 40, '', { fontFamily: FONT_FAMILY, fontSize: '18px', color: COLORS.text, fontStyle: 'bold' })
      .setOrigin(1, 0)
      .setStroke('#412b1c', 4);

    // The booster pile, on the left.
    this.tile(BOOSTER_TILE.x, BOOSTER_TILE.width);
    this.pile = this.add.container(BOOSTER_TILE.x + 20, TILE_TOP + 22);
    this.pileText = addText(this, BOOSTER_TILE.x + 180, TILE_TOP + 18, '', { fontFamily: FONT_FAMILY, fontSize: '20px', color: COLORS.text, fontStyle: 'bold' });
    this.openButton = new Button(this, { x: BOOSTER_TILE.x + 180, y: TILE_TOP + 66, width: 250, height: 52 }, '', () => {
      this.openOrTurn();
    }, 18);
    this.revealAllButton = new Button(this, { x: BOOSTER_TILE.x + 440, y: TILE_TOP + 66, width: 104, height: 52 }, 'All (A)', () => {
      this.reveal.revealAll();
    }, 16);

    // The deck box, on the right.
    this.tile(DECK_TILE.x, DECK_TILE.width);
    this.drawDeckBox(DECK_TILE.x + 24, TILE_TOP + 24);
    this.deckText = addText(this, DECK_TILE.x + 140, TILE_TOP + 16, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '15px',
      color: COLORS.text,
      lineSpacing: 4,
      wordWrap: { width: DECK_TILE.width - 160 },
    });
    new Button(this, { x: DECK_TILE.x + 140, y: TILE_TOP + 66, width: 250, height: 52 }, 'Edit my deck (D)', () => {
      this.editDeck();
    }, 18);

    this.message = addText(this, BOOSTER_TILE.x, TILE_TOP + TILE_HEIGHT + 20, '', { fontFamily: FONT_FAMILY, fontSize: '17px', color: COLORS.text, fontStyle: 'bold' })
      .setStroke('#412b1c', 4);
    // A felt mat for the revealed cards, so their labels stay readable on the wood.
    this.add
      .rectangle(BOOSTER_TILE.x, REVEAL_TOP - 20, DECK_TILE.x + DECK_TILE.width - BOOSTER_TILE.x, 300, COLORS.panel, 0.75)
      .setOrigin(0, 0)
      .setStrokeStyle(2, ROOM_PALETTE.ink);
    this.reveal = new PackReveal(this, {
      centerX: GAME_WIDTH / 2,
      top: REVEAL_TOP,
      depth: 10,
      onChange: () => {
        this.refresh();
      },
      onFinished: (cards) => {
        this.finishReveal(cards);
      },
    });
    // The key help sits on a dark strip, since small text needs a plain background (STYLE_GUIDE.md §6.6).
    const helpY = SURFACE.y + SURFACE.height - 38;
    this.add.rectangle(BOOSTER_TILE.x, helpY, DECK_TILE.x + DECK_TILE.width - BOOSTER_TILE.x, 26, COLORS.panel, 0.9).setOrigin(0, 0).setStrokeStyle(2, ROOM_PALETTE.ink);
    addText(this, BOOSTER_TILE.x + 12, helpY + 13, 'O: open a booster   Space: turn over the next card   A: reveal all   D: edit my deck   Esc: back to the room', {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: COLORS.text,
    }).setOrigin(0, 0.5);

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      this.onKey(event);
    });
    if (getProfile().unopenedPacks === 0) this.setMessage('No boosters waiting. Buy them in the Shop on your computer.', COLORS.text);
    this.cameras.main.fadeIn(FADE_MS);
    this.refresh();
  }

  private onKey(event: KeyboardEvent): void {
    if (this.leaving) return;
    switch (event.key) {
      case 'o':
      case 'O':
      case ' ':
      case 'Enter':
        event.preventDefault();
        this.openOrTurn();
        return;
      case 'a':
      case 'A':
        this.reveal.revealAll();
        return;
      case 'd':
      case 'D':
        this.editDeck();
        return;
      case 'Escape':
        this.leave(SCENE_KEYS.room, {});
        return;
      default:
        return;
    }
  }

  /** Turns over the next card while a booster is face down; otherwise opens the next booster. */
  private openOrTurn(): void {
    if (this.reveal.revealing) {
      this.reveal.revealNext();
      return;
    }
    const before = getProfile();
    const result = openPack(before);
    if (!result.ok) {
      this.setMessage('No boosters waiting. Buy them in the Shop on your computer.', COLORS.warning);
      return;
    }
    setProfile(result.profile);
    this.shownCollection = before.collection;
    this.setMessage('Click a card or press Space to turn it over.', COLORS.text);
    this.reveal.show(result.cards);
  }

  private finishReveal(cards: readonly PackCard[]): void {
    this.shownCollection = getProfile().collection;
    const summary = revealSummary(cards);
    const next = getProfile().unopenedPacks > 0 ? ' Press O for the next one.' : cards.some((c) => c.isNew) ? ' Press D to put them in your deck.' : '';
    this.setMessage(`${summary.text}${next}`, summary.exciting ? COLORS.gold : COLORS.text);
  }

  private editDeck(): void {
    const data: DeckbuilderSceneData = { fromRoom: true };
    this.leave(SCENE_KEYS.deckbuilder, data);
  }

  private leave(key: string, data: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(key, data);
    });
  }

  private setMessage(text: string, color: string): void {
    this.message.setText(text).setColor(color);
  }

  private refresh(): void {
    const profile = getProfile();
    const packs = profile.unopenedPacks;
    this.header.setText(
      `Coins ${profile.coins}   ·   Cards ${distinctOwned(this.shownCollection, CARDS)} of ${CARDS.length} (${totalCopies(this.shownCollection)} copies)`,
    );

    this.pile.removeAll(true);
    for (let i = 0; i < Math.min(packs, PILE_MAX); i++) {
      this.pile.add(this.add.image(i * 10, i * -4, TEXTURE_KEYS.booster).setOrigin(0, 0).setScale(UI_SCALE).setAngle(i % 2 === 0 ? -4 : 3));
    }
    this.pileText.setText(packs === 0 ? 'No boosters waiting' : packs === 1 ? '1 booster to open' : `${packs} boosters to open`);
    const revealing = this.reveal.revealing;
    this.openButton.setText(revealing ? 'Turn over (Space)' : 'Open booster (O)').setEnabled(revealing || packs > 0);
    this.revealAllButton.setEnabled(revealing);

    const problems = activeDeckProblems(profile).map((p) => describePlayerDeckProblem(p, CARDS));
    if (problems.length === 0) this.deckText.setText(`My deck: ready, ${profile.activeDeck.length} cards.`).setColor(COLORS.heal);
    else this.deckText.setText(`My deck is not ready: ${problems.join(' ')}`).setColor(COLORS.warning);
  }

  /** The desk seen from above: wooden planks with a darker edge. */
  private drawSurface(): void {
    const { x, y, width, height } = SURFACE;
    this.add.rectangle(x, y, width, height, ROOM_PALETTE.wood).setOrigin(0, 0).setStrokeStyle(6, ROOM_PALETTE.woodDark);
    const g = this.add.graphics();
    g.fillStyle(ROOM_PALETTE.woodDark, 0.5);
    for (let row = y + 56; row < y + height; row += 56) g.fillRect(x + 3, row, width - 6, 4);
    g.fillStyle(ROOM_PALETTE.highlight, 0.08);
    for (let row = y + 8; row < y + height; row += 56) g.fillRect(x + 3, row, width - 6, 6);
  }

  private tile(x: number, width: number): void {
    this.add.rectangle(x, TILE_TOP, width, TILE_HEIGHT, COLORS.panel, 0.92).setOrigin(0, 0).setStrokeStyle(2, ROOM_PALETTE.ink);
  }

  /** A placeholder deck box: a lidded box in the player's hoodie blue. */
  private drawDeckBox(x: number, y: number): void {
    const g = this.add.graphics();
    const w = 44 * UI_SCALE;
    const h = BOOSTER_SIZE.height * UI_SCALE;
    g.fillStyle(ROOM_PALETTE.ink);
    g.fillRect(x, y, w, h);
    g.fillStyle(ROOM_PALETTE.hoodie);
    g.fillRect(x + UI_SCALE, y + UI_SCALE, w - 2 * UI_SCALE, h - 2 * UI_SCALE);
    g.fillStyle(ROOM_PALETTE.hoodieDark);
    g.fillRect(x + UI_SCALE, y + UI_SCALE, w - 2 * UI_SCALE, 12 * UI_SCALE);
    g.fillStyle(ROOM_PALETTE.coin);
    g.fillRect(x + w / 2 - 6 * UI_SCALE, y + 40, 12 * UI_SCALE, 4 * UI_SCALE);
  }
}
