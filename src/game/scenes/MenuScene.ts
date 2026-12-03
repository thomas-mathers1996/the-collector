import Phaser from 'phaser';
import { CARD_BY_ID } from '../../content/cards';
import { DECKS, type DeckDefinition } from '../../content/decks';
import { MAX, RIVALS, type RivalDefinition } from '../../content/rivals';
import { defaultSetup, findDeck, randomSeed, type MatchSetup } from '../battle/matchSetup';
import { COLORS, FONT_FAMILY, GAME_WIDTH, PORTRAIT_SIZE } from '../layout';
import { Button } from '../ui/Button';
import { addText, fitText } from '../ui/text';
import type { BinderSceneData } from './BinderScene';
import type { DeckbuilderSceneData } from './DeckbuilderScene';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';

export interface MenuSceneData {
  playerDeckId?: string;
  rivalId?: string;
  rivalDeckId?: string;
}

const DIFFICULTY_LABEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', champion: 'Champion' } as const;

const LEFT = 60;
const COLUMN_WIDTH = 290;
const COLUMN_GAP = 30;
const PANEL = { x: 700, y: 128, width: 540, height: 462 };
const DECK_TOP = 252;
const DECK_STEP = 42;

/**
 * Dev menu: pick a rival, your deck and the rival's deck, then start a duel.
 * Every rival is open in Phase 2; unlocks and the room hub come later (GDD §9).
 */
export class MenuScene extends Phaser.Scene {
  private playerDeck: DeckDefinition = defaultSetup().playerDeck;
  private rival: RivalDefinition = MAX;
  private rivalDeck: DeckDefinition = MAX.deck;
  private rivalButtons: Button[] = [];
  private playerDeckButtons: Button[] = [];
  private rivalDeckButtons: Button[] = [];
  private rivalDeckHeading!: Phaser.GameObjects.Text;
  private portrait!: Phaser.GameObjects.Image;
  private intro!: Phaser.GameObjects.Text;
  private details!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE_KEYS.menu);
  }

  init(data: MenuSceneData): void {
    this.playerDeck = findDeck(data.playerDeckId ?? null, defaultSetup().playerDeck);
    this.rival = RIVALS.find((r) => r.id === data.rivalId) ?? MAX;
    this.rivalDeck = findDeck(data.rivalDeckId ?? null, this.rival.deck);
    this.rivalButtons = [];
    this.playerDeckButtons = [];
    this.rivalDeckButtons = [];
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    addText(this, GAME_WIDTH / 2, 30, 'The Collector', { fontFamily: FONT_FAMILY, fontSize: '40px', color: COLORS.gold, fontStyle: 'bold' })
      .setOrigin(0.5, 0);
    addText(this, GAME_WIDTH / 2, 80, 'Phase 2 prototype: pick a rival and both decks, then duel.', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.mutedText })
      .setOrigin(0.5, 0);

    this.heading(LEFT, 128, 'Rival');
    const rivalWidth = (2 * COLUMN_WIDTH + COLUMN_GAP - (RIVALS.length - 1) * 10) / RIVALS.length;
    RIVALS.forEach((rival, i) => {
      this.rivalButtons.push(
        new Button(this, { x: LEFT + i * (rivalWidth + 10), y: 156, width: rivalWidth, height: 52 }, `${rival.name}\n${DIFFICULTY_LABEL[rival.difficulty]}`, () => {
          this.pickRival(rival);
        }, 15),
      );
    });

    const rightColumn = LEFT + COLUMN_WIDTH + COLUMN_GAP;
    this.heading(LEFT, 222, 'Your deck');
    this.rivalDeckHeading = this.heading(rightColumn, 222, '');
    DECKS.forEach((deck, i) => {
      const y = DECK_TOP + i * DECK_STEP;
      this.playerDeckButtons.push(
        new Button(this, { x: LEFT, y, width: COLUMN_WIDTH, height: 36 }, deck.name, () => {
          this.playerDeck = deck;
          this.refresh();
        }, 16),
      );
      this.rivalDeckButtons.push(
        new Button(this, { x: rightColumn, y, width: COLUMN_WIDTH, height: 36 }, deck.name, () => {
          this.rivalDeck = deck;
          this.refresh();
        }, 16),
      );
    });

    this.add.rectangle(PANEL.x, PANEL.y, PANEL.width, PANEL.height, COLORS.panel).setOrigin(0, 0).setStrokeStyle(2, COLORS.panelEdge);
    this.portrait = this.add.image(PANEL.x + 20 + PORTRAIT_SIZE / 2, PANEL.y + 16 + PORTRAIT_SIZE / 2, TEXTURE_KEYS.portrait(this.rival.id));
    this.intro = addText(this, PANEL.x + 120, PANEL.y + 16, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '15px',
      color: COLORS.text,
      lineSpacing: 4,
      wordWrap: { width: PANEL.width - 140 },
    });
    this.details = addText(this, PANEL.x + 20, PANEL.y + 112, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: COLORS.text,
      lineSpacing: 4,
      wordWrap: { width: PANEL.width - 40 },
    });

    new Button(this, { x: LEFT, y: 612, width: 300, height: 60 }, 'Start duel  (Enter)', () => {
      this.startDuel();
    }, 22);
    new Button(this, { x: LEFT + 310, y: 612, width: 145, height: 60 }, 'Deck  (D)', () => {
      this.openDeckbuilder();
    }, 18);
    new Button(this, { x: LEFT + 465, y: 612, width: 145, height: 60 }, 'Binder  (B)', () => {
      this.openBinder();
    }, 18);
    addText(this, PANEL.x, 606, '1-4: rival   Up/Down: your deck   Left/Right: rival\'s deck\nD: deckbuilder   B: binder   ?seed=123 in the URL replays a seed.', {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: COLORS.mutedText,
      lineSpacing: 6,
    });

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const number = Number.parseInt(event.key, 10);
      const picked = RIVALS[number - 1];
      if (picked !== undefined) {
        this.pickRival(picked);
        return;
      }
      switch (event.key) {
        case 'Enter':
        case ' ':
          this.startDuel();
          return;
        case 'b':
        case 'B':
          this.openBinder();
          return;
        case 'd':
        case 'D':
          this.openDeckbuilder();
          return;
        case 'ArrowUp':
          this.playerDeck = cycle(this.playerDeck, -1);
          break;
        case 'ArrowDown':
          this.playerDeck = cycle(this.playerDeck, 1);
          break;
        case 'ArrowLeft':
          this.rivalDeck = cycle(this.rivalDeck, -1);
          break;
        case 'ArrowRight':
          this.rivalDeck = cycle(this.rivalDeck, 1);
          break;
        default:
          return;
      }
      this.refresh();
    });

    this.refresh();
  }

  private heading(x: number, y: number, text: string): Phaser.GameObjects.Text {
    return addText(this, x, y, text, { fontFamily: FONT_FAMILY, fontSize: '18px', color: COLORS.gold, fontStyle: 'bold' });
  }

  /** Picking a rival also gives them their own deck; the deck column can still override it. */
  private pickRival(rival: RivalDefinition): void {
    this.rival = rival;
    this.rivalDeck = rival.deck;
    this.refresh();
  }

  private refresh(): void {
    RIVALS.forEach((rival, i) => this.rivalButtons[i]?.setSelected(rival === this.rival));
    DECKS.forEach((deck, i) => {
      this.playerDeckButtons[i]?.setSelected(deck === this.playerDeck);
      this.rivalDeckButtons[i]?.setSelected(deck === this.rivalDeck);
    });
    this.rivalDeckHeading.setText(`${this.rival.name}'s deck`);
    this.portrait.setTexture(TEXTURE_KEYS.portrait(this.rival.id));
    this.intro.setText(`${this.rival.name}  (${DIFFICULTY_LABEL[this.rival.difficulty]})\n${this.rival.intro}`);
    this.details.setFontSize(14);
    this.details.setText([...describeDeck('You', this.playerDeck), '', ...describeDeck(this.rival.name, this.rivalDeck)].join('\n'));
    // Two eight-card lists can run long, so the text shrinks to stay inside the panel.
    fitText(this.details, PANEL.width - 40, PANEL.y + PANEL.height - 12 - this.details.y, 10);
  }

  /** The menu's choices, so the binder and deckbuilder can hand them back. */
  private choices(): MenuSceneData {
    return { playerDeckId: this.playerDeck.id, rivalId: this.rival.id, rivalDeckId: this.rivalDeck.id };
  }

  private openBinder(): void {
    const data: BinderSceneData = { menu: this.choices() };
    this.scene.start(SCENE_KEYS.binder, data);
  }

  private openDeckbuilder(): void {
    const data: DeckbuilderSceneData = { menu: this.choices() };
    this.scene.start(SCENE_KEYS.deckbuilder, data);
  }

  private startDuel(): void {
    const setup: MatchSetup = { seed: randomSeed(), playerDeck: this.playerDeck, rival: this.rival, rivalDeck: this.rivalDeck };
    this.scene.start(SCENE_KEYS.battle, setup);
  }
}

function cycle(current: DeckDefinition, step: number): DeckDefinition {
  const index = DECKS.indexOf(current);
  return DECKS[(index + step + DECKS.length) % DECKS.length] ?? current;
}

function describeDeck(owner: string, deck: DeckDefinition): string[] {
  const counts = new Map<string, number>();
  for (const id of deck.cards) counts.set(id, (counts.get(id) ?? 0) + 1);
  const lines = [`${owner}: ${deck.name}. ${deck.description}`];
  for (const [id, count] of counts) {
    const card = CARD_BY_ID.get(id);
    lines.push(`  ${count}x ${card?.name ?? id} (${card?.cost ?? '?'}): ${card?.text ?? ''}`);
  }
  return lines;
}
