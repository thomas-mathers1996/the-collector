import Phaser from 'phaser';
import type { CardDefinition } from '../../engine';
import { CARD_BY_ID, CARDS } from '../../content/cards';
import { addFavorite, describeFavoriteRefusal, DISPLAY_SLOTS, ownedCount, removeFavorite } from '../../meta';
import { CARD_HEIGHT, CARD_WIDTH, COLORS, FONT_FAMILY, GAME_WIDTH } from '../layout';
import { getProfile, setProfile } from '../profileStore';
import { ROOM_PALETTE } from '../room/roomArt';
import { Button } from '../ui/Button';
import { CardView } from '../ui/CardView';
import { GROUP_LABEL, RARITY_COLOR } from '../ui/labels';
import { addText } from '../ui/text';
import { SCENE_KEYS } from './keys';
import { playSfx } from '../audio/sound';

const FADE_MS = 160;
/** Two glass shelves of three cards (DISPLAY_SLOTS = 6). */
const PER_SHELF = 3;
const SHELF_GAP = 24;
const CABINET = { x: 48, y: 84, padX: 28, padTop: 26, shelfHeight: 18 } as const;
const CABINET_WIDTH = 2 * CABINET.padX + PER_SHELF * CARD_WIDTH + (PER_SHELF - 1) * SHELF_GAP;
const COMPARTMENT = CABINET.padTop + CARD_HEIGHT + CABINET.shelfHeight;
const PICKER = { x: 640, y: 128, columns: 2, rowWidth: 288, rowHeight: 34, gap: 6 } as const;

interface Row {
  card: CardDefinition;
  box: Phaser.GameObjects.Rectangle;
  group: Phaser.GameObjects.Text;
  mark: Phaser.GameObjects.Text;
}

/**
 * The display cabinet (GDD §3 "Display cabinet"): up to six favourite owned
 * cards on lit glass shelves, for pride of ownership. Click an owned card on
 * the right to put it on a shelf, and a shelved card (or its row) to take it
 * off; every change is saved at once. Esc returns to the room by the cabinet,
 * whose sprite shows the same cards.
 */
export class CabinetScene extends Phaser.Scene {
  private leaving = false;
  private rows: Row[] = [];
  private shelfLayer: Phaser.GameObjects.Container | null = null;
  private count!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE_KEYS.cabinet);
  }

  init(): void {
    this.leaving = false;
    this.rows = [];
    this.shelfLayer = null;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    const title = addText(this, CABINET.x, 22, 'Display cabinet', { fontFamily: FONT_FAMILY, fontSize: '30px', color: COLORS.gold, fontStyle: 'bold' });
    this.count = addText(this, title.x + title.width + 20, 34, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.text });
    new Button(this, { x: GAME_WIDTH - 48 - 120, y: 18, width: 120, height: 34 }, 'Back (Esc)', () => {
      this.leave();
    }, 15);
    this.drawCabinet();

    addText(this, PICKER.x, 84, 'Your cards: click one to put it on display, or to take it off.', {
      fontFamily: FONT_FAMILY,
      fontSize: '15px',
      color: COLORS.mutedText,
    });
    const owned = CARDS.filter((c) => ownedCount(getProfile().collection, c.id) > 0);
    owned.forEach((card, i) => this.rows.push(this.addRow(card, i)));
    if (owned.length === 0) addText(this, PICKER.x, PICKER.y, 'You have no cards yet.', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.text });
    this.message = addText(this, PICKER.x, 620, '', { fontFamily: FONT_FAMILY, fontSize: '15px', color: COLORS.warning, wordWrap: { width: GAME_WIDTH - PICKER.x - 48 } });
    addText(this, PICKER.x, 660, 'Click a card on a shelf to take it off.   Esc: back to the room', { fontFamily: FONT_FAMILY, fontSize: '13px', color: COLORS.mutedText });

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape') this.leave();
    });
    this.cameras.main.fadeIn(FADE_MS);
    this.refresh();
  }

  /** The cabinet: a dark wooden case, warm light from the top of each compartment, glass shelves. */
  private drawCabinet(): void {
    const height = 2 * COMPARTMENT + 12;
    this.add.rectangle(CABINET.x - 10, CABINET.y - 10, CABINET_WIDTH + 20, height + 20, ROOM_PALETTE.woodDark).setOrigin(0, 0).setStrokeStyle(4, ROOM_PALETTE.ink);
    this.add.rectangle(CABINET.x, CABINET.y, CABINET_WIDTH, height, 0x2a2238).setOrigin(0, 0);
    const g = this.add.graphics();
    for (let shelf = 0; shelf < DISPLAY_SLOTS / PER_SHELF; shelf++) {
      const top = CABINET.y + shelf * COMPARTMENT;
      // A lamp along the top of the compartment, fading downwards.
      for (let band = 0; band < 6; band++) {
        g.fillStyle(ROOM_PALETTE.fortress, 0.1 - band * 0.015);
        g.fillRect(CABINET.x, top + band * 24, CABINET_WIDTH, 24);
      }
      g.fillStyle(ROOM_PALETTE.highlight, 0.9);
      g.fillRect(CABINET.x + 12, top + 4, CABINET_WIDTH - 24, 3);
      // The glass shelf the cards stand on.
      const shelfY = top + CABINET.padTop + CARD_HEIGHT + 4;
      g.fillStyle(ROOM_PALETTE.sky, 0.55);
      g.fillRect(CABINET.x + 6, shelfY, CABINET_WIDTH - 12, 8);
      g.fillStyle(ROOM_PALETTE.highlight, 0.8);
      g.fillRect(CABINET.x + 6, shelfY, CABINET_WIDTH - 12, 2);
    }
    // A reflection down the glass door.
    g.fillStyle(ROOM_PALETTE.highlight, 0.06);
    g.fillRect(CABINET.x + 18, CABINET.y, 28, height);
  }

  private slotPosition(index: number): { x: number; y: number } {
    const shelf = Math.floor(index / PER_SHELF);
    const column = index % PER_SHELF;
    return { x: CABINET.x + CABINET.padX + column * (CARD_WIDTH + SHELF_GAP), y: CABINET.y + shelf * COMPARTMENT + CABINET.padTop };
  }

  private addRow(card: CardDefinition, index: number): Row {
    const column = index % PICKER.columns;
    const row = Math.floor(index / PICKER.columns);
    const x = PICKER.x + column * (PICKER.rowWidth + 10);
    const y = PICKER.y + row * (PICKER.rowHeight + PICKER.gap);
    const box = this.add.rectangle(x, y, PICKER.rowWidth, PICKER.rowHeight, COLORS.button).setOrigin(0, 0).setStrokeStyle(2, COLORS.panelEdge);
    const stripe = Phaser.Display.Color.HexStringToColor(RARITY_COLOR[card.rarity]).color;
    this.add.rectangle(x + 2, y + 2, 6, PICKER.rowHeight - 4, stripe).setOrigin(0, 0);
    addText(this, x + 16, y + PICKER.rowHeight / 2, card.name, { fontFamily: FONT_FAMILY, fontSize: '15px', color: COLORS.text, fontStyle: 'bold' }).setOrigin(0, 0.5);
    const group = addText(this, x + 190, y + PICKER.rowHeight / 2, GROUP_LABEL[card.group], { fontFamily: FONT_FAMILY, fontSize: '12px', color: COLORS.mutedText }).setOrigin(0, 0.5);
    const mark = addText(this, x + PICKER.rowWidth - 10, y + PICKER.rowHeight / 2, '', { fontFamily: FONT_FAMILY, fontSize: '15px', color: COLORS.gold, fontStyle: 'bold' })
      .setOrigin(1, 0.5);
    box.setInteractive({ useHandCursor: true });
    box.on('pointerover', () => box.setFillStyle(COLORS.buttonHover));
    box.on('pointerout', () => box.setFillStyle(COLORS.button));
    box.on('pointerdown', () => {
      this.toggle(card.id);
    });
    return { card, box, group, mark };
  }

  /** Puts a card on the next free shelf, or takes it off if it is already shown. */
  private toggle(cardId: string): void {
    const profile = getProfile();
    if (profile.favorites.includes(cardId)) {
      setProfile(removeFavorite(profile, cardId));
      playSfx('cardDraw');
      this.message.setText('');
    } else {
      const result = addFavorite(profile, cardId);
      if (!result.ok) {
        playSfx('deny');
        this.message.setText(describeFavoriteRefusal(result.reason));
        return;
      }
      setProfile(result.profile);
      playSfx('cardPlay');
      this.message.setText('');
    }
    this.refresh();
  }

  private refresh(): void {
    const favorites = getProfile().favorites;
    this.count.setText(`${favorites.length} of ${DISPLAY_SLOTS} on display`);
    for (const row of this.rows) {
      const shown = favorites.includes(row.card.id);
      row.box.setStrokeStyle(shown ? 3 : 2, shown ? COLORS.activeEdge : COLORS.panelEdge);
      // The mark takes the group label's place, so the two never overlap.
      row.mark.setText(shown ? 'On display' : '');
      row.group.setVisible(!shown);
    }

    this.shelfLayer?.destroy();
    const layer = this.add.container(0, 0);
    for (let i = 0; i < DISPLAY_SLOTS; i++) {
      const { x, y } = this.slotPosition(i);
      const cardId = favorites[i];
      const card = cardId === undefined ? undefined : CARD_BY_ID.get(cardId);
      if (card === undefined) {
        layer.add(this.add.rectangle(x, y, CARD_WIDTH, CARD_HEIGHT, ROOM_PALETTE.highlight, 0.03).setOrigin(0, 0).setStrokeStyle(2, COLORS.panelEdge, 0.6));
        layer.add(addText(this, x + CARD_WIDTH / 2, y + CARD_HEIGHT / 2, 'Empty', { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.mutedText }).setOrigin(0.5, 0.5));
        continue;
      }
      const view = new CardView(this, x, y, { instanceId: i, cardId: card.id }, card);
      view.home = { x, y };
      view.enableInput(() => {
        this.toggle(card.id);
      }, 6);
      layer.add(view);
    }
    this.shelfLayer = layer;
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENE_KEYS.room, {});
    });
  }
}
