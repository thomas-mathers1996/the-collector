import Phaser from 'phaser';
import type { CardDefinition, CardGroup } from '../../engine';
import { CARDS } from '../../content/cards';
import { countInDeck, distinctOwned, ownedCount, totalCopies } from '../../meta';
import { CARD_HEIGHT, CARD_LAYOUT, CARD_WIDTH, COLORS, FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH } from '../layout';
import { getProfile } from '../profileStore';
import { Button } from '../ui/Button';
import { CardView } from '../ui/CardView';
import { CARD_GROUPS, GROUP_LABEL, RARITY_COLOR, RARITY_LABEL, TYPE_LABEL } from '../ui/labels';
import { addText } from '../ui/text';
import type { MenuSceneData } from './MenuScene';
import { SCENE_KEYS } from './keys';

export interface BinderSceneData {
  /** The menu's selections, handed back on Esc so nothing is lost. */
  menu?: MenuSceneData;
  /** Opened from the bedroom: leaving goes back there instead of to the menu. */
  fromRoom?: boolean;
}

type Filter = CardGroup | 'all';
const FILTERS: readonly Filter[] = ['all', ...CARD_GROUPS];

const GRID = { columns: 8, gapX: 12, gapY: 10, top: 108 } as const;
const GRID_LEFT = (GAME_WIDTH - (GRID.columns * CARD_WIDTH + (GRID.columns - 1) * GRID.gapX)) / 2;
const INSPECT_SCALE = 2;

/**
 * The binder (GDD §3 "Bookshelf or binder", §5): every card in the game,
 * with how many the player owns. Unowned cards are shown greyed out. Click a
 * card to see it at full size with its rarity. Reached from the bookshelf in
 * the room (and the dev menu).
 */
export class BinderScene extends Phaser.Scene {
  private menuData: MenuSceneData = {};
  private fromRoom = false;
  private filter: Filter = 'all';
  private filterButtons: Button[] = [];
  private views: CardView[] = [];
  private inspected: { cards: readonly CardDefinition[]; index: number; layer: Phaser.GameObjects.Container } | null = null;

  constructor() {
    super(SCENE_KEYS.binder);
  }

  init(data: BinderSceneData): void {
    this.menuData = data.menu ?? {};
    this.fromRoom = data.fromRoom ?? false;
    this.filter = 'all';
    this.filterButtons = [];
    this.views = [];
    this.inspected = null;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    const { collection } = getProfile();
    addText(this, GRID_LEFT, 18, 'Binder', { fontFamily: FONT_FAMILY, fontSize: '30px', color: COLORS.gold, fontStyle: 'bold' });
    addText(this, GRID_LEFT + 140, 30, `Collected ${distinctOwned(collection, CARDS)} of ${CARDS.length} cards · ${totalCopies(collection)} copies in all`, {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: COLORS.text,
    });

    FILTERS.forEach((filter, i) => {
      const label = filter === 'all' ? 'All' : GROUP_LABEL[filter];
      this.filterButtons.push(
        new Button(this, { x: GRID_LEFT + i * 136, y: 62, width: 128, height: 34 }, label, () => {
          this.setFilter(filter);
        }, 15),
      );
    });
    addText(this, GRID_LEFT + FILTERS.length * 136 + 8, 64, `Click a card to inspect it. Keys 1–5 filter.\nEsc: back to the ${this.fromRoom ? 'room' : 'menu'}.`, {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: COLORS.mutedText,
      lineSpacing: 4,
    });
    new Button(this, { x: GAME_WIDTH - GRID_LEFT - 120, y: 18, width: 120, height: 34 }, 'Back (Esc)', () => {
      this.back();
    }, 15);

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      this.onKey(event.key);
    });
    this.setFilter('all');
  }

  private onKey(key: string): void {
    if (this.inspected !== null) {
      if (key === 'Escape' || key === 'Enter' || key === ' ') this.closeInspect();
      else if (key === 'ArrowLeft') this.stepInspect(-1);
      else if (key === 'ArrowRight') this.stepInspect(1);
      return;
    }
    if (key === 'Escape') {
      this.back();
      return;
    }
    const picked = FILTERS[Number.parseInt(key, 10) - 1];
    if (picked !== undefined) this.setFilter(picked);
  }

  private visibleCards(): CardDefinition[] {
    return this.filter === 'all' ? [...CARDS] : CARDS.filter((c) => c.group === this.filter);
  }

  private setFilter(filter: Filter): void {
    this.filter = filter;
    FILTERS.forEach((f, i) => this.filterButtons[i]?.setSelected(f === filter));
    for (const view of this.views) view.destroy();
    const cards = this.visibleCards();
    this.views = cards.map((card, i) => this.makeCard(card, i, cards));
  }

  private makeCard(card: CardDefinition, index: number, cards: readonly CardDefinition[]): CardView {
    const column = index % GRID.columns;
    const row = Math.floor(index / GRID.columns);
    const x = GRID_LEFT + column * (CARD_WIDTH + GRID.gapX);
    const y = GRID.top + row * (CARD_HEIGHT + GRID.gapY);
    const view = new CardView(this, x, y, { instanceId: index, cardId: card.id }, card);
    view.home = { x, y };
    const owned = ownedCount(getProfile().collection, card.id);
    view.add(this.badge(owned > 0 ? `×${owned}` : 'Not owned', owned > 0 ? COLORS.gold : COLORS.mutedText));
    // Unowned cards stay visible but faded (GDD §5: "visible in the collection catalogue").
    if (owned === 0) view.setAlpha(0.45);
    view.enableInput(() => {
      this.inspect(cards, index);
    }, 6);
    return view;
  }

  /** A small count chip in the top-right corner of a card's art (the type tag sits on its lower edge). */
  private badge(text: string, color: string): Phaser.GameObjects.Container {
    const label = addText(this, 0, 0, text, { fontFamily: FONT_FAMILY, fontSize: '13px', color, fontStyle: 'bold' }).setOrigin(1, 0);
    const box = this.add
      .rectangle(4, -2, label.width + 10, label.height + 4, COLORS.panel)
      .setOrigin(1, 0)
      .setStrokeStyle(1, COLORS.panelEdge);
    return this.add.container(CARD_WIDTH - 14, CARD_LAYOUT.art.y + 4, [box, label]);
  }

  // ---- Full-size view --------------------------------------------------------

  private inspect(cards: readonly CardDefinition[], index: number): void {
    this.closeInspect();
    const card = cards[index];
    if (card === undefined) return;
    const layer = this.add.container(0, 0).setDepth(500);
    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.overlay, 0.85).setOrigin(0, 0).setInteractive();
    dim.on('pointerdown', () => {
      this.closeInspect();
    });
    layer.add(dim);

    const cardX = 150;
    const cardY = (GAME_HEIGHT - CARD_HEIGHT * INSPECT_SCALE) / 2;
    const big = new CardView(this, cardX, cardY, { instanceId: -1, cardId: card.id }, card).setScale(INSPECT_SCALE);
    layer.add(big);

    const profile = getProfile();
    const owned = ownedCount(profile.collection, card.id);
    const inDeck = countInDeck(profile.activeDeck, card.id);
    const left = cardX + CARD_WIDTH * INSPECT_SCALE + 60;
    const width = GAME_WIDTH - left - 80;
    const text = (y: number, value: string, size: number, color: string, bold = false): Phaser.GameObjects.Text =>
      addText(this, left, y, value, { fontFamily: FONT_FAMILY, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width }, lineSpacing: 6 });
    const name = text(cardY, card.name, 32, COLORS.gold, true);
    const rarity = text(cardY + 52, RARITY_LABEL[card.rarity], 20, RARITY_COLOR[card.rarity], true);
    const facts = text(cardY + 84, `${GROUP_LABEL[card.group]} · ${TYPE_LABEL[card.type]} · costs ${card.cost} energy`, 18, COLORS.text);
    const rules = text(cardY + 130, card.text, 20, COLORS.text);
    const ownership = owned > 0 ? `You own ${owned}. In your deck: ${inDeck}.` : "You don't own this card yet.";
    const mine = text(rules.y + rules.height + 30, ownership, 18, owned > 0 ? COLORS.heal : COLORS.mutedText);
    const hint = text(cardY + CARD_HEIGHT * INSPECT_SCALE - 20, `Card ${index + 1} of ${cards.length}.  Left/Right: previous/next.  Esc or click: close.`, 14, COLORS.mutedText);
    layer.add([name, rarity, facts, rules, mine, hint]);
    this.inspected = { cards, index, layer };
  }

  private stepInspect(step: number): void {
    if (this.inspected === null) return;
    const { cards, index } = this.inspected;
    this.inspect(cards, (index + step + cards.length) % cards.length);
  }

  private closeInspect(): void {
    this.inspected?.layer.destroy();
    this.inspected = null;
  }

  private back(): void {
    if (this.fromRoom) this.scene.start(SCENE_KEYS.room, {});
    else this.scene.start(SCENE_KEYS.menu, this.menuData);
  }
}
