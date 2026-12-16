import Phaser from 'phaser';
import type { CardDefinition, CardId } from '../../engine';
import { CARDS } from '../../content/cards';
import {
  addToDeck,
  countInDeck,
  deckCounts,
  deckStats,
  describeAddRefusal,
  describePlayerDeckProblem,
  ownedCount,
  removeFromDeck,
  saveActiveDeck,
  validatePlayerDeck,
} from '../../meta';
import { CARD_HEIGHT, CARD_WIDTH, COLORS, FONT_FAMILY, GAME_WIDTH, GROUP_COLORS } from '../layout';
import { cupProfile, editCupDeck } from '../../meta';
import { cupState, saveCup, CUP_ERROR } from '../cup/store';
import { getProfile, setProfile } from '../profileStore';
import { Button } from '../ui/Button';
import { CardView } from '../ui/CardView';
import { RARITY_COLOR, RARITY_LABEL, TYPE_LABEL } from '../ui/labels';
import { addText, fitText } from '../ui/text';
import type { MenuSceneData } from './MenuScene';
import { SCENE_KEYS } from './keys';
import { playSfx } from '../audio/sound';

export interface DeckbuilderSceneData {
  cup?: boolean;
  /** The menu's selections, handed back on leaving so nothing is lost. */
  menu?: MenuSceneData;
  /** Opened from the bedroom: leaving goes back there instead of to the menu. */
  fromRoom?: boolean;
}

const COLLECTION = { x: 30, y: 104, width: 400, rowHeight: 20, step: 22 } as const;
const DECK = { x: 850, y: 104, width: 400, rowHeight: 24, step: 26 } as const;
const PREVIEW = { scale: 2, y: 96 } as const;
const CURVE = { x: 470, y: 520, width: 360, height: 100 } as const;

/**
 * The deckbuilder (GDD §5): build the one active deck from owned cards.
 * Click a collection row to add a copy and a deck row to remove one; hover
 * any row to see the card at full size. Edits stay in a working copy until
 * saved. An unfinished deck may be saved, but the problems list says what
 * stops it going into a duel. Reached from the desk in the room (and the dev menu).
 */
export class DeckbuilderScene extends Phaser.Scene {
  private cup = false;
  private profile() { return this.cup ? cupProfile(cupState()) : getProfile(); }
  private menuData: MenuSceneData = {};
  private fromRoom = false;
  private deck: CardId[] = [];
  private saved: readonly CardId[] = [];
  private confirmLeave = false;
  private collectionRows: Phaser.GameObjects.Container[] = [];
  private deckRows: Phaser.GameObjects.Container[] = [];
  private curve: Phaser.GameObjects.GameObject[] = [];
  private preview: CardView | null = null;
  private previewHint!: Phaser.GameObjects.Text;
  private sizeText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private statsText!: Phaser.GameObjects.Text;
  private problemsText!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE_KEYS.deckbuilder);
  }

  init(data: DeckbuilderSceneData): void {
    this.menuData = data.menu ?? {};
    this.fromRoom = data.fromRoom ?? false;
    this.cup = data.cup === true;
    this.saved = this.profile().activeDeck;
    this.deck = [...this.saved];
    this.confirmLeave = false;
    this.collectionRows = [];
    this.deckRows = [];
    this.curve = [];
    this.preview = null;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    const title = addText(this, COLLECTION.x, 18, this.cup ? 'Cup deck' : 'Deckbuilder', { fontFamily: FONT_FAMILY, fontSize: '30px', color: COLORS.gold, fontStyle: 'bold' });
    const besideTitle = title.x + title.width + 24;
    this.sizeText = addText(this, besideTitle, 22, '', { fontFamily: FONT_FAMILY, fontSize: '20px', color: COLORS.text, fontStyle: 'bold' });
    this.statusText = addText(this, besideTitle, 50, '', { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.mutedText });

    const buttons: [string, () => void][] = [
      ['Save (S)', () => { this.save(); }],
      ['Revert (R)', () => { this.revert(); }],
      ['Back (Esc)', () => { this.leave(); }],
    ];
    buttons.forEach(([label, onClick], i) => {
      new Button(this, { x: GAME_WIDTH - 30 - (buttons.length - i) * 130 + 10, y: 18, width: 120, height: 36 }, label, onClick, 15);
    });

    const heading = (x: number, text: string): void => {
      addText(this, x, 78, text, { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.gold, fontStyle: 'bold' });
    };
    heading(COLLECTION.x, 'Your cards: click to add');
    heading(DECK.x, 'Deck: click to remove');

    this.previewHint = addText(this, GAME_WIDTH / 2, PREVIEW.y + (CARD_HEIGHT * PREVIEW.scale) / 2, 'Hover a card\nto see it here.', {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: COLORS.mutedText,
      align: 'center',
    }).setOrigin(0.5, 0.5);
    this.statsText = addText(this, CURVE.x, CURVE.y + CURVE.height + 46, '', { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.text, lineSpacing: 4 });
    this.problemsText = addText(this, DECK.x, 0, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: COLORS.warning,
      lineSpacing: 4,
      wordWrap: { width: DECK.width },
    });

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape') this.leave();
      else if (event.key === 's' || event.key === 'S') this.save();
      else if (event.key === 'r' || event.key === 'R') this.revert();
    });
    this.refresh();
  }

  // ---- Editing ---------------------------------------------------------------

  private addCard(card: CardDefinition): void {
    const { collection } = this.profile();
    const result = addToDeck(this.deck, card.id, collection, CARDS);
    if (result.ok) {
      this.deck = result.deck;
      playSfx('cardPlay');
      this.setStatus(`Added ${card.name}.`, COLORS.mutedText);
    } else {
      playSfx('deny');
      this.setStatus(`${card.name}: ${describeAddRefusal(result.reason)}`, COLORS.warning);
    }
    this.refresh();
  }

  private removeCard(card: CardDefinition): void {
    const result = removeFromDeck(this.deck, card.id);
    if (result.ok) {
      this.deck = result.deck;
      playSfx('cardDraw');
      this.setStatus(`Removed ${card.name}.`, COLORS.mutedText);
    }
    this.refresh();
  }

  private save(): void {
    const result = saveActiveDeck(this.profile(), this.deck);
    if (!result.ok) {
      playSfx('deny');
      this.setStatus(`Not saved: ${result.problems.map((p) => describePlayerDeckProblem(p, CARDS)).join(' ')}`, COLORS.damage);
      return;
    }
    if (this.cup) {
      if (!saveCup(editCupDeck(cupState(), this.deck))) {
        this.setStatus(CUP_ERROR, COLORS.damage);
        return;
      }
    } else setProfile(result.profile);
    this.saved = result.profile.activeDeck;
    playSfx('confirm');
    const ready = validatePlayerDeck(this.deck, result.profile.collection, CARDS).length === 0;
    this.setStatus(ready ? 'Saved. The deck is ready for a duel.' : 'Saved, but the deck is not ready for a duel yet.', ready ? COLORS.heal : COLORS.warning);
    this.refresh();
  }

  private revert(): void {
    this.deck = [...this.saved];
    this.setStatus('Changes undone.', COLORS.mutedText);
    this.refresh();
  }

  private leave(): void {
    if (this.unsaved() && !this.confirmLeave) {
      this.confirmLeave = true;
      this.setStatus('Unsaved changes. Press Esc again to leave without saving, or S to save.', COLORS.warning);
      return;
    }
    if (this.cup) this.scene.start(SCENE_KEYS.cup, {});
    else if (this.fromRoom) this.scene.start(SCENE_KEYS.room, {});
    else this.scene.start(SCENE_KEYS.menu, this.menuData);
  }

  private unsaved(): boolean {
    return this.deck.join(',') !== this.saved.join(',');
  }

  private setStatus(text: string, color: string): void {
    this.statusText.setText(text).setColor(color);
    if (text.startsWith('Unsaved')) return;
    this.confirmLeave = false;
  }

  // ---- Drawing ---------------------------------------------------------------

  private refresh(): void {
    const { collection } = this.profile();
    const problems = validatePlayerDeck(this.deck, collection, CARDS);
    const size = this.deck.length;
    const ready = problems.length === 0;
    this.sizeText
      .setText(`${size} cards${this.unsaved() ? '  (unsaved)' : ''}  ·  ${ready ? 'ready' : 'not ready'}`)
      .setColor(ready ? COLORS.heal : COLORS.warning);

    for (const row of this.collectionRows) row.destroy();
    this.collectionRows = CARDS.map((card, i) => this.collectionRow(card, i));

    for (const row of this.deckRows) row.destroy();
    const byId = new Map(CARDS.map((c) => [c.id, c]));
    const inDeck = [...deckCounts(this.deck)]
      .map(([id, count]) => ({ card: byId.get(id), count }))
      .filter((entry): entry is { card: CardDefinition; count: number } => entry.card !== undefined)
      .sort((a, b) => a.card.cost - b.card.cost || a.card.name.localeCompare(b.card.name));
    this.deckRows = inDeck.map(({ card, count }, i) => this.deckRow(card, count, i));

    const deckBottom = DECK.y + Math.max(inDeck.length, 1) * DECK.step + 12;
    this.problemsText.setY(deckBottom);
    this.problemsText.setText(
      ready ? '' : ['What stops this deck going into a duel:', ...problems.map((p) => `• ${describePlayerDeckProblem(p, CARDS)}`)].join('\n'),
    );
    fitText(this.problemsText, DECK.width, 700 - deckBottom, 11);

    this.drawCurve();
  }

  /** One collection row: group stripe, cost, name, rarity and "in deck / owned". Unowned rows are faded and can't be added. */
  private collectionRow(card: CardDefinition, index: number): Phaser.GameObjects.Container {
    const owned = ownedCount(this.profile().collection, card.id);
    const used = countInDeck(this.deck, card.id);
    const row = this.row(COLLECTION.x, COLLECTION.y + index * COLLECTION.step, COLLECTION.width, COLLECTION.rowHeight, card, () => {
      this.addCard(card);
    });
    const counts = owned === 0 ? 'not owned' : `${used} / ${owned}`;
    row.add(this.rowText(COLLECTION.width - 8, COLLECTION.rowHeight / 2, counts, owned > 0 && used === owned ? COLORS.mutedText : COLORS.text).setOrigin(1, 0.5));
    row.add(this.rowText(COLLECTION.width - 96, COLLECTION.rowHeight / 2, RARITY_LABEL[card.rarity][0] ?? '', RARITY_COLOR[card.rarity]).setOrigin(0.5, 0.5));
    if (owned === 0) row.setAlpha(0.4);
    return row;
  }

  private deckRow(card: CardDefinition, count: number, index: number): Phaser.GameObjects.Container {
    const row = this.row(DECK.x, DECK.y + index * DECK.step, DECK.width, DECK.rowHeight, card, () => {
      this.removeCard(card);
    });
    row.add(this.rowText(DECK.width - 8, DECK.rowHeight / 2, `×${count}`, COLORS.gold).setOrigin(1, 0.5));
    row.add(this.rowText(DECK.width - 60, DECK.rowHeight / 2, TYPE_LABEL[card.type], COLORS.mutedText).setOrigin(1, 0.5));
    return row;
  }

  /** The shared part of a list row: background, group stripe, cost and name, with hover preview and click. */
  private row(x: number, y: number, width: number, height: number, card: CardDefinition, onClick: () => void): Phaser.GameObjects.Container {
    const background = this.add.rectangle(0, 0, width, height, COLORS.panel).setOrigin(0, 0).setStrokeStyle(1, COLORS.panelEdge);
    const stripe = this.add.rectangle(0, 0, 6, height, GROUP_COLORS[card.group].art).setOrigin(0, 0);
    const cost = this.rowText(20, height / 2, String(card.cost), COLORS.gold).setOrigin(0.5, 0.5);
    const name = this.rowText(36, height / 2, card.name, COLORS.text).setOrigin(0, 0.5);
    background.setInteractive({ useHandCursor: true });
    background.on('pointerover', () => {
      background.setFillStyle(COLORS.buttonHover);
      this.showPreview(card);
    });
    background.on('pointerout', () => {
      background.setFillStyle(COLORS.panel);
    });
    background.on('pointerdown', onClick);
    return this.add.container(x, y, [background, stripe, cost, name]);
  }

  private rowText(x: number, y: number, text: string, color: string): Phaser.GameObjects.Text {
    return addText(this, x, y, text, { fontFamily: FONT_FAMILY, fontSize: '14px', color, fontStyle: 'bold' });
  }

  private showPreview(card: CardDefinition): void {
    if (this.preview?.definition.id === card.id) return;
    this.preview?.destroy();
    this.previewHint.setVisible(false);
    const x = GAME_WIDTH / 2 - (CARD_WIDTH * PREVIEW.scale) / 2;
    this.preview = new CardView(this, x, PREVIEW.y, { instanceId: -1, cardId: card.id }, card).setScale(PREVIEW.scale);
  }

  /** Energy curve (GDD §5): one bar per cost, plus type counts and the average cost. */
  private drawCurve(): void {
    for (const part of this.curve) part.destroy();
    this.curve = [];
    const stats = deckStats(this.deck, CARDS);
    const tallest = Math.max(1, ...stats.curve);
    const slot = CURVE.width / stats.curve.length;
    const barWidth = Math.min(60, slot - 20);
    this.curve.push(addText(this, CURVE.x, CURVE.y - 24, 'Energy curve', { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.gold, fontStyle: 'bold' }));
    stats.curve.forEach((count, cost) => {
      const centre = CURVE.x + slot * cost + slot / 2;
      const height = Math.round((count / tallest) * CURVE.height);
      const base = CURVE.y + CURVE.height;
      this.curve.push(
        this.add.rectangle(centre, base, barWidth, Math.max(2, height), count > 0 ? COLORS.activeEdge : COLORS.panelEdge).setOrigin(0.5, 1),
        addText(this, centre, base - height - 4, String(count), { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.text }).setOrigin(0.5, 1),
        addText(this, centre, base + 6, `${cost} energy`, { fontFamily: FONT_FAMILY, fontSize: '13px', color: COLORS.mutedText }).setOrigin(0.5, 0),
      );
    });
    this.statsText.setText(
      `${stats.types.attack} attacks · ${stats.types.skill} skills · ${stats.types.power} powers\nAverage cost ${stats.averageCost.toFixed(1)}`,
    );
  }
}
