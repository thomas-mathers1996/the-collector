import Phaser from 'phaser';
import { CARD_BY_ID } from '../../content/cards';
import { DECKS, type DeckDefinition } from '../../content/decks';
import { MAX } from '../../content/rivals';
import { defaultSetup, findDeck, randomSeed, type MatchSetup } from '../battle/matchSetup';
import { COLORS, FONT_FAMILY, GAME_WIDTH } from '../layout';
import { Button } from '../ui/Button';
import { addText } from '../ui/text';
import { SCENE_KEYS } from './keys';

export interface MenuSceneData {
  playerDeckId?: string;
  rivalDeckId?: string;
}

/**
 * Phase 1 dev menu: pick your deck and Max's deck, then start a duel. The
 * real room hub replaces this in Phase 5.
 */
export class MenuScene extends Phaser.Scene {
  private playerDeck: DeckDefinition = defaultSetup().playerDeck;
  private rivalDeck: DeckDefinition = MAX.deck;
  private playerButtons: Button[] = [];
  private rivalButtons: Button[] = [];
  private details!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE_KEYS.menu);
  }

  init(data: MenuSceneData): void {
    this.playerDeck = findDeck(data.playerDeckId ?? null, defaultSetup().playerDeck);
    this.rivalDeck = findDeck(data.rivalDeckId ?? null, MAX.deck);
    this.playerButtons = [];
    this.rivalButtons = [];
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    addText(this, GAME_WIDTH / 2, 40, 'The Collector', { fontFamily: FONT_FAMILY, fontSize: '40px', color: COLORS.gold, fontStyle: 'bold' })
      .setOrigin(0.5, 0);
    addText(this, GAME_WIDTH / 2, 92, 'Phase 1 combat prototype: pick the decks, then duel Max.', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.mutedText })
      .setOrigin(0.5, 0);

    this.heading(60, 140, 'Your deck');
    this.heading(380, 140, `${MAX.name}'s deck`);
    DECKS.forEach((deck, i) => {
      const y = 176 + i * 64;
      this.playerButtons.push(
        new Button(this, { x: 60, y, width: 290, height: 52 }, deck.name, () => {
          this.playerDeck = deck;
          this.refresh();
        }),
      );
      this.rivalButtons.push(
        new Button(this, { x: 380, y, width: 290, height: 52 }, deck.name, () => {
          this.rivalDeck = deck;
          this.refresh();
        }),
      );
    });

    this.add.rectangle(700, 140, 540, 440, COLORS.panel).setOrigin(0, 0).setStrokeStyle(2, COLORS.panelEdge);
    this.details = addText(this, 720, 156, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: COLORS.text,
      lineSpacing: 4,
      wordWrap: { width: 500 },
    });

    new Button(this, { x: 60, y: 600, width: 610, height: 64 }, 'Start duel  (Enter)', () => {
      this.startDuel();
    }, 22);
    addText(this, 700, 604, 'Up/Down: your deck   Left/Right: Max\'s deck\nAdd ?seed=123 to the URL to replay a seed.', {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: COLORS.mutedText,
      lineSpacing: 6,
    });

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      switch (event.key) {
        case 'Enter':
        case ' ':
          this.startDuel();
          break;
        case 'ArrowUp':
          this.playerDeck = this.cycle(this.playerDeck, -1);
          break;
        case 'ArrowDown':
          this.playerDeck = this.cycle(this.playerDeck, 1);
          break;
        case 'ArrowLeft':
          this.rivalDeck = this.cycle(this.rivalDeck, -1);
          break;
        case 'ArrowRight':
          this.rivalDeck = this.cycle(this.rivalDeck, 1);
          break;
        default:
          return;
      }
      this.refresh();
    });

    this.refresh();
  }

  private heading(x: number, y: number, text: string): void {
    addText(this, x, y, text, { fontFamily: FONT_FAMILY, fontSize: '18px', color: COLORS.gold, fontStyle: 'bold' });
  }

  private cycle(current: DeckDefinition, step: number): DeckDefinition {
    const index = DECKS.indexOf(current);
    return DECKS[(index + step + DECKS.length) % DECKS.length] ?? current;
  }

  private refresh(): void {
    DECKS.forEach((deck, i) => {
      this.playerButtons[i]?.setSelected(deck === this.playerDeck);
      this.rivalButtons[i]?.setSelected(deck === this.rivalDeck);
    });
    this.details.setText([...describeDeck('You', this.playerDeck), '', ...describeDeck(MAX.name, this.rivalDeck)].join('\n'));
  }

  private startDuel(): void {
    const setup: MatchSetup = { seed: randomSeed(), playerDeck: this.playerDeck, rival: MAX, rivalDeck: this.rivalDeck };
    this.scene.start(SCENE_KEYS.battle, setup);
  }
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
