import Phaser from 'phaser';
import { CARDS } from '../../content/cards';
import { isChampionDefeated, profileStats } from '../../meta';
import { FURNITURE, ROOM, START_SPOT } from '../../world';
import { COLORS, FONT_FAMILY, GAME_HEIGHT } from '../layout';
import { getProfile, lastLoad, resetProfile } from '../profileStore';
import { ROOM_PALETTE } from '../room/roomArt';
import { resetRoomState } from '../room/roomState';
import { Button } from '../ui/Button';
import { addText } from '../ui/text';
import type { RoomSceneData } from './RoomScene';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';
import { playSfx } from '../audio/sound';

const FADE_MS = 200;
const LEFT = 96;
const BUTTON = { width: 380, height: 58, gap: 16, top: 300 } as const;
/** The bedroom shown beside the menu, at half the room's in-game scale. */
const PREVIEW_SCALE = 2;
const PREVIEW = { x: 720, y: 180 } as const;

type Choice = 'continue' | 'new_game' | 'controls';
/** Starting over needs two confirmations, like the Settings app (GDD §8). */
type NewGameStep = 'idle' | 'first' | 'final';

const CONTROLS: readonly (readonly [string, string])[] = [
  ['In the room', ''],
  ['WASD or arrows', 'walk'],
  ['E, Space or Enter', 'use what you face'],
  ['Esc', 'close a screen, back to the room'],
  ['On the computer', ''],
  ['1, 2, 3', 'Rivals, Shop, Settings'],
  ['In a duel', ''],
  ['Click or 1–9', 'play a card'],
  ['Space or Enter', 'end your turn'],
  ['F', 'fast animations'],
  ['Esc', 'leave (no reward, no loss)'],
];

/**
 * The title screen (Phase 6 plan): Continue with a summary of the save, or
 * New game, which asks twice before it deletes a save with progress, and a
 * card with the controls. A brand-new player sees only "Start". The game
 * opens here; a `?seed=` URL still goes straight to its duel.
 */
export class TitleScene extends Phaser.Scene {
  private leaving = false;
  private choices: Choice[] = [];
  private buttons: Button[] = [];
  private selected = 0;
  private newGameStep: NewGameStep = 'idle';
  private showingControls = false;
  private warning!: Phaser.GameObjects.Text;
  private controls!: Phaser.GameObjects.Container;

  constructor() {
    super(SCENE_KEYS.title);
  }

  init(): void {
    this.leaving = false;
    this.buttons = [];
    this.selected = 0;
    this.newGameStep = 'idle';
    this.showingControls = false;
    // A save with progress can be continued; a new player has nothing to lose, so they just start.
    this.choices = lastLoad().status === 'new' ? ['continue', 'controls'] : ['continue', 'new_game', 'controls'];
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    this.drawRoomPreview();
    addText(this, LEFT, 120, 'The Collector', { fontFamily: FONT_FAMILY, fontSize: '64px', color: COLORS.gold, fontStyle: 'bold' }).setStroke('#412b1c', 8);
    addText(this, LEFT + 4, 204, 'Duel rivals, open boosters, build your deck.', { fontFamily: FONT_FAMILY, fontSize: '18px', color: COLORS.mutedText });

    this.choices.forEach((choice, i) => {
      const y = BUTTON.top + i * (BUTTON.height + BUTTON.gap);
      const button = new Button(this, { x: LEFT, y, width: BUTTON.width, height: BUTTON.height }, '', () => {
        this.selected = i;
        this.activate(choice);
      }, 20);
      this.buttons.push(button);
    });
    if (this.choices.includes('new_game')) {
      addText(this, LEFT + BUTTON.width + 16, BUTTON.top + 8, this.summary(), { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.text, lineSpacing: 4 });
    }
    this.warning = addText(this, LEFT, BUTTON.top + this.choices.length * (BUTTON.height + BUTTON.gap) + 4, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '15px',
      color: COLORS.damage,
      lineSpacing: 4,
      wordWrap: { width: 560 },
    });
    addText(this, LEFT, GAME_HEIGHT - 48, 'Up/Down: choose   Enter or Space: select   Esc: cancel', { fontFamily: FONT_FAMILY, fontSize: '13px', color: COLORS.mutedText });
    this.controls = this.makeControlsCard();

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      this.onKey(event);
    });
    this.cameras.main.fadeIn(FADE_MS);
    this.refresh();
    if (import.meta.env.DEV) (window as unknown as { title: unknown }).title = { scene: this };
  }

  private summary(): string {
    const profile = getProfile();
    const stats = profileStats(profile, CARDS);
    const lines = [`Day ${profile.day}`, `${stats.distinctCards} of ${stats.catalogSize} cards`, `Record ${stats.wins}W ${stats.losses}L`];
    if (isChampionDefeated(profile)) lines.push('Champion defeated');
    return lines.join('\n');
  }

  private onKey(event: KeyboardEvent): void {
    if (this.leaving) return;
    switch (event.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        this.move(-1);
        return;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.move(1);
        return;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const choice = this.choices[this.selected];
        if (choice !== undefined) this.activate(choice);
        return;
      }
      case 'Escape':
        this.newGameStep = 'idle';
        this.showingControls = false;
        this.refresh();
        return;
      default:
        return;
    }
  }

  private move(step: 1 | -1): void {
    this.selected = (this.selected + step + this.choices.length) % this.choices.length;
    playSfx('tick');
    // Moving away from New game cancels its confirmation.
    if (this.choices[this.selected] !== 'new_game') this.newGameStep = 'idle';
    this.refresh();
  }

  private activate(choice: Choice): void {
    switch (choice) {
      case 'continue':
        this.enterRoom();
        return;
      case 'new_game':
        if (this.newGameStep === 'idle') this.newGameStep = 'first';
        else if (this.newGameStep === 'first') this.newGameStep = 'final';
        else {
          resetProfile();
          resetRoomState();
          this.enterRoom();
          return;
        }
        this.refresh();
        return;
      case 'controls':
        this.showingControls = !this.showingControls;
        this.refresh();
        return;
      default: {
        const unknown: never = choice;
        throw new Error(`Unknown choice ${String(unknown)}`);
      }
    }
  }

  private enterRoom(): void {
    if (this.leaving) return;
    this.leaving = true;
    playSfx('confirm');
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const data: RoomSceneData = {};
      this.scene.start(SCENE_KEYS.room, data);
    });
  }

  private refresh(): void {
    const fresh = !this.choices.includes('new_game');
    const labels: Record<Choice, string> = {
      continue: fresh ? 'Start' : 'Continue',
      new_game: { idle: 'New game', first: 'Yes, delete my progress', final: 'Start over now' }[this.newGameStep],
      controls: this.showingControls ? 'Hide controls' : 'Controls',
    };
    this.choices.forEach((choice, i) => {
      this.buttons[i]?.setText(labels[choice]).setSelected(i === this.selected);
    });
    const warnings: Record<NewGameStep, string> = {
      idle: '',
      first: 'A new game deletes your cards, deck, coins, boosters, unlocked rivals, records, display cabinet and day. Your settings stay.',
      final: 'Last chance: this cannot be undone in the game. Select "Start over now", or press Esc.',
    };
    this.warning.setText(warnings[this.newGameStep]);
    this.controls.setVisible(this.showingControls);
  }

  /** The bedroom in miniature, with the player beside the bed: the game's whole world (GDD §3). */
  private drawRoomPreview(): void {
    const { x, y } = PREVIEW;
    const width = ROOM.width * PREVIEW_SCALE;
    const height = ROOM.height * PREVIEW_SCALE;
    this.add.rectangle(x - 8, y - 8, width + 16, height + 16, ROOM_PALETTE.woodDark).setOrigin(0, 0).setStrokeStyle(4, ROOM_PALETTE.ink);
    this.add.image(x, y, TEXTURE_KEYS.roomBase).setOrigin(0, 0).setScale(PREVIEW_SCALE);
    // Sorted like the room: flat things under everything, the rest (and the player) by where they meet the floor.
    for (const piece of FURNITURE) {
      this.add
        .image(x + piece.sprite.x * PREVIEW_SCALE, y + piece.sprite.y * PREVIEW_SCALE, TEXTURE_KEYS.furniture(piece.id))
        .setOrigin(0, 0)
        .setScale(PREVIEW_SCALE)
        .setDepth(piece.collision === null ? -1 : piece.sprite.y + piece.sprite.height);
    }
    this.add
      .image(x + START_SPOT.x * PREVIEW_SCALE, y + START_SPOT.y * PREVIEW_SCALE, TEXTURE_KEYS.player(START_SPOT.facing, 0))
      .setOrigin(0.5, 1)
      .setScale(PREVIEW_SCALE)
      .setDepth(START_SPOT.y);
  }

  /** The controls card, over the room preview. */
  private makeControlsCard(): Phaser.GameObjects.Container {
    const width = ROOM.width * PREVIEW_SCALE + 16;
    const rowHeight = 24;
    const height = ROOM.height * PREVIEW_SCALE + 16;
    const card = this.add.container(PREVIEW.x - 8, PREVIEW.y - 8);
    card.add(this.add.rectangle(0, 0, width, height, COLORS.panel, 0.97).setOrigin(0, 0).setStrokeStyle(2, COLORS.activeEdge));
    CONTROLS.forEach(([keys, action], i) => {
      const rowY = (height - CONTROLS.length * rowHeight) / 2 + i * rowHeight;
      const heading = action === '';
      card.add(addText(this, 16, rowY, keys, { fontFamily: FONT_FAMILY, fontSize: heading ? '15px' : '14px', color: heading ? COLORS.gold : COLORS.text, fontStyle: 'bold' }));
      if (!heading) card.add(addText(this, 200, rowY, action, { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.mutedText }));
    });
    card.setVisible(false).setDepth(1000);
    return card;
  }
}
