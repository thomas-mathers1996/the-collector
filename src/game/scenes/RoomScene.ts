import Phaser from 'phaser';
import { CARD_BY_ID, CARDS } from '../../content/cards';
import { DISPLAY_SLOTS, profileStats, sleep } from '../../meta';
import { DEFAULT_ROOM, facingTarget, furniture, FURNITURE, move, ROOM, spotFor, type Facing, type InteractableId, type Point } from '../../world';
import { COLORS, FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH, GROUP_COLORS } from '../layout';
import { getProfile, lastLoad, saveBlocked, setProfile } from '../profileStore';
import { drawGridOverlay } from '../room/gridOverlay';
import { CABINET_CARDS, drawRoomFrame, ROOM_PALETTE } from '../room/roomArt';
import { firstVisit, rememberSpot, savedSpot } from '../room/roomState';
import { RoomTouches } from '../room/roomTouches';
import { addText, setTextSize } from '../ui/text';
import type { BinderSceneData } from './BinderScene';
import type { ComputerSceneData } from './ComputerScene';
import type { MenuSceneData } from './MenuScene';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';
import { playSfx } from '../audio/sound';

export interface RoomSceneData {
  /** Stand in front of this furniture, facing it. Without it the player is where they last left the room. */
  spot?: InteractableId;
}

/** Room pixels are drawn at ×3 (STYLE_GUIDE.md §4), centred between the status line and the prompt. */
export const ROOM_SCALE = 3;
export const ROOM_ORIGIN = { x: (GAME_WIDTH - ROOM.width * ROOM_SCALE) / 2, y: 72 } as const;
/** Walking speed in room pixels per second (5 tiles a second: the same speed on screen as 60 at ×4). */
const WALK_SPEED = 80;
/** How long each walk frame shows. */
const STEP_MS = 140;
const WALK_CYCLE = [1, 0, 2, 0] as const;
const FADE_MS = 160;
/** Sleeping: fade to dark, show the new day, fade back (GDD §3 "Bed"). */
const SLEEP = { fadeMs: 700, holdMs: 1100 } as const;
/** Favourite cards on the room cabinet's shelves: two per shelf, as tiny cards (room pixels). */
const MINI_CARD = CABINET_CARDS;

const DIRECTION_KEYS: Readonly<Record<string, Facing>> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};
const USE_KEYS: ReadonlySet<string> = new Set(['KeyE', 'Space', 'Enter', 'NumpadEnter']);

/**
 * The bedroom (GDD §3): the player walks around with WASD or the arrow keys
 * and uses furniture with E or Space. The room's layout, collision and
 * facing rules live in `src/world`; this scene draws them and handles input.
 * Other screens hand the player back here, where they last stood.
 */
export class RoomScene extends Phaser.Scene {
  private feet: Point = { x: 0, y: 0 };
  private facing: Facing = 'down';
  /** Direction keys held down, oldest first: the newest one wins. */
  private held: Facing[] = [];
  private walkMs = 0;
  private leaving = false;
  private player!: Phaser.GameObjects.Image;
  private shadow!: Phaser.GameObjects.Image;
  /** The placement grid, footprints and use spots (G, dev builds only). */
  private gridOverlay: Phaser.GameObjects.Graphics | null = null;
  private promptBox!: Phaser.GameObjects.Rectangle;
  private promptText!: Phaser.GameObjects.Text;
  private statusLine!: Phaser.GameObjects.Text;
  /** A short message shown in the prompt box instead of the prompt, for a few seconds. */
  private message = '';
  private messageColor: string = COLORS.gold;
  private messageTimer: Phaser.Time.TimerEvent | null = null;
  private lastFrame = 0;
  private lastFeet: Point = { x: 0, y: 0 };
  private touches!: RoomTouches;

  constructor() {
    super(SCENE_KEYS.room);
  }

  /**
   * Always start this scene with data, `{}` at least: Phaser keeps the data
   * of the previous start when none is given, so a bare start after a duel
   * would put the player back at the computer.
   */
  init(data: RoomSceneData): void {
    const spot = data.spot === undefined ? savedSpot() : spotFor(data.spot);
    this.feet = { x: spot.x, y: spot.y };
    this.lastFeet = { x: spot.x, y: spot.y };
    this.lastFrame = 0;
    this.facing = spot.facing;
    this.held = [];
    this.walkMs = 0;
    this.leaving = false;
    this.messageTimer = null;
    this.message = '';
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    // A thick orange frame around the cutaway room (STYLE_GUIDE.md §4).
    drawRoomFrame(this, ROOM_ORIGIN, ROOM_SCALE, -3);
    this.add.image(ROOM_ORIGIN.x, ROOM_ORIGIN.y, TEXTURE_KEYS.roomBase).setOrigin(0, 0).setScale(ROOM_SCALE).setDepth(-2);
    for (const piece of FURNITURE) {
      const image = this.add
        .image(ROOM_ORIGIN.x + piece.sprite.x * ROOM_SCALE, ROOM_ORIGIN.y + piece.sprite.y * ROOM_SCALE, TEXTURE_KEYS.furniture(piece.id))
        .setOrigin(0, 0)
        .setScale(ROOM_SCALE);
      // Flat things lie under everything; the rest sort by where they meet the floor.
      image.setDepth(piece.collision === null ? -1 : piece.sprite.y + piece.sprite.height);
    }
    this.drawFavorites();
    if (import.meta.env.DEV) this.gridOverlay = drawGridOverlay(this, ROOM_ORIGIN, ROOM_SCALE, DEFAULT_ROOM);
    this.shadow = this.add.image(0, 0, TEXTURE_KEYS.shadow).setScale(ROOM_SCALE).setDepth(-0.5);
    this.player = this.add.image(0, 0, TEXTURE_KEYS.player(this.facing, 0)).setOrigin(0.5, 1).setScale(ROOM_SCALE);
    this.touches = new RoomTouches(this, ROOM_ORIGIN, ROOM_SCALE, getProfile().unopenedPacks > 0);

    this.addStatusLine();
    this.promptBox = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 32, 520, 40, COLORS.panel, 0.95).setStrokeStyle(2, COLORS.activeEdge).setDepth(1000);
    this.promptText = addText(this, GAME_WIDTH / 2, GAME_HEIGHT - 32, '', { fontFamily: FONT_FAMILY, fontSize: '20px', color: COLORS.text, fontStyle: 'bold' })
      .setOrigin(0.5, 0.5)
      .setDepth(1001);

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      this.onKeyDown(event);
    });
    this.input.keyboard?.on('keyup', (event: KeyboardEvent) => {
      this.release(DIRECTION_KEYS[event.code]);
    });
    // A key released while the window is in the background never sends keyup.
    const forget = (): void => {
      this.held = [];
    };
    this.game.events.on(Phaser.Core.Events.BLUR, forget);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.BLUR, forget));

    this.cameras.main.fadeIn(FADE_MS);
    // Coming back from another screen closes it with a sound; the first visit of a session greets instead.
    if (firstVisit()) this.greet();
    else playSfx('close');
    this.render();
    if (import.meta.env.DEV) (window as unknown as { room: unknown }).room = { scene: this };
  }

  override update(_time: number, delta: number): void {
    if (this.leaving) return;
    const direction = this.held[this.held.length - 1];
    if (direction === undefined) {
      this.walkMs = 0;
    } else {
      this.facing = direction;
      this.feet = move(this.feet, direction, (WALK_SPEED * Math.min(delta, 50)) / 1000, DEFAULT_ROOM.solid);
      this.walkMs += delta;
    }
    this.render();
  }

  /** Where the player stands, in room pixels; for the dev console and tests. */
  position(): { feet: Point; facing: Facing } {
    return { feet: { ...this.feet }, facing: this.facing };
  }

  private statusText(): string {
    const stats = profileStats(getProfile(), CARDS);
    return `Day ${getProfile().day}   ·   Coins ${stats.coins}   ·   Boosters ${stats.unopenedPacks}   ·   Cards ${stats.distinctCards} of ${stats.catalogSize}`;
  }

  private addStatusLine(): void {
    this.statusLine = addText(this, ROOM_ORIGIN.x - 12, 24, this.statusText(), { fontFamily: FONT_FAMILY, fontSize: '18px', color: COLORS.text, fontStyle: 'bold' });
    // The controls sit in the margin right of the room, clear of the status line.
    addText(this, GAME_WIDTH - ROOM_ORIGIN.x + 24, ROOM_ORIGIN.y, 'Move\nWASD or arrows\n\nUse\nE or Space\n\nDev menu\n` (backtick)', {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: COLORS.mutedText,
      lineSpacing: 4,
    });
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (this.leaving) return;
    const direction = DIRECTION_KEYS[event.code];
    if (direction !== undefined) {
      event.preventDefault();
      this.release(direction);
      this.held.push(direction);
      return;
    }
    if (USE_KEYS.has(event.code)) {
      event.preventDefault();
      if (event.repeat) return;
      const target = facingTarget(this.feet, this.facing, FURNITURE);
      if (target !== null) this.use(target);
      return;
    }
    if (event.code === 'KeyG' && import.meta.env.DEV) {
      this.gridOverlay?.setVisible(!this.gridOverlay.visible);
      return;
    }
    if (event.code === 'Backquote') {
      const data: MenuSceneData = {};
      this.leave(SCENE_KEYS.menu, data);
    }
  }

  private release(direction: Facing | undefined): void {
    if (direction !== undefined) this.held = this.held.filter((d) => d !== direction);
  }

  /** GDD §3: each piece of furniture has one job. */
  private use(target: InteractableId): void {
    if (target !== 'bed') playSfx('use');
    switch (target) {
      case 'computer': {
        const data: ComputerSceneData = {};
        this.leave(SCENE_KEYS.computer, data);
        return;
      }
      case 'desk':
        this.leave(SCENE_KEYS.desk, {});
        return;
      case 'bookshelf': {
        const data: BinderSceneData = { fromRoom: true };
        this.leave(SCENE_KEYS.binder, data);
        return;
      }
      case 'cabinet':
        this.leave(SCENE_KEYS.cabinet, {});
        return;
      case 'bed':
        this.sleep();
        return;
      default: {
        const unknown: never = target;
        throw new Error(`Unknown furniture ${String(unknown)}`);
      }
    }
  }

  /** The favourites (GDD §3) as tiny cards in their group colours on the cabinet's shelves, in the cabinet screen's order. */
  private drawFavorites(): void {
    const cabinet = furniture('cabinet');
    const g = this.add.graphics().setDepth(cabinet.sprite.y + cabinet.sprite.height + 0.1);
    const pixel = (x: number, y: number, width: number, height: number, color: number): void => {
      g.fillStyle(color);
      g.fillRect(ROOM_ORIGIN.x + x * ROOM_SCALE, ROOM_ORIGIN.y + y * ROOM_SCALE, width * ROOM_SCALE, height * ROOM_SCALE);
    };
    getProfile()
      .favorites.slice(0, DISPLAY_SLOTS)
      .forEach((cardId, i) => {
        const card = CARD_BY_ID.get(cardId);
        if (card === undefined) return;
        const colors = GROUP_COLORS[card.group];
        const x = cabinet.sprite.x + MINI_CARD.left + (i % MINI_CARD.perShelf) * MINI_CARD.step;
        const y = cabinet.sprite.y + MINI_CARD.top + Math.floor(i / MINI_CARD.perShelf) * MINI_CARD.shelfStep;
        pixel(x, y, MINI_CARD.width, MINI_CARD.height, ROOM_PALETTE.ink);
        pixel(x + 1, y + 1, MINI_CARD.width - 2, MINI_CARD.height - 2, colors.face);
        pixel(x + 1, y + 2, MINI_CARD.width - 2, 2, colors.art);
      });
  }

  /** GDD §3 "Bed": fade out, start the next day, show it, fade back in with the player beside the bed. */
  private sleep(): void {
    this.leaving = true;
    this.held = [];
    this.message = '';
    const next = sleep(getProfile());
    playSfx('sleep');
    const veil = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.overlay, 0).setOrigin(0, 0).setDepth(2000);
    const label = addText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, `Day ${next.day}`, { fontFamily: FONT_FAMILY, fontSize: '56px', color: COLORS.gold, fontStyle: 'bold' })
      .setOrigin(0.5, 0.5)
      .setDepth(2001)
      .setAlpha(0);
    this.render();
    this.tweens.add({
      targets: veil,
      alpha: 1,
      duration: SLEEP.fadeMs,
      onComplete: () => {
        setProfile(next);
        this.statusLine.setText(this.statusText());
        const bed = spotFor('bed');
        this.feet = { x: bed.x, y: bed.y };
        this.facing = 'down';
        this.render();
        playSfx('wake');
        this.tweens.add({ targets: label, alpha: 1, duration: 250 });
        this.tweens.add({
          targets: [veil, label],
          alpha: 0,
          delay: SLEEP.holdMs,
          duration: SLEEP.fadeMs,
          onComplete: () => {
            veil.destroy();
            label.destroy();
            this.leaving = false;
          },
        });
      },
    });
  }

  /** Once a session: what happened to the save (the menu used to say this), or the boosters waiting on the desk. */
  private greet(): void {
    const load = lastLoad();
    const packs = getProfile().unopenedPacks;
    const waiting = packs === 0 ? '' : ` You have ${packs === 1 ? 'a booster' : `${packs} boosters`} to open at your desk.`;
    if (saveBlocked()) this.say('Your browser is not letting the game save. Progress will be lost when you close it.', COLORS.damage, 9000);
    else if (load.status === 'unreadable') this.say('Your save could not be read, so you start fresh. A copy of it was kept.', COLORS.damage, 7000);
    else if (load.status === 'repaired') this.say('Your save had things this version does not know; they were removed or reset.', COLORS.warning, 7000);
    else if (load.status === 'upgraded') this.say(`Your save was updated for this version.${waiting}`, COLORS.gold, 7000);
    else if (waiting !== '') this.say(waiting.trim(), COLORS.gold, 5000);
  }

  /** The prompt for the piece the player faces; the desk also says how many boosters wait there. */
  private promptFor(target: InteractableId): string | null {
    const prompt = furniture(target).use?.prompt ?? null;
    const packs = getProfile().unopenedPacks;
    if (target !== 'desk' || prompt === null || packs === 0) return prompt;
    return `${prompt} (${packs === 1 ? '1 booster' : `${packs} boosters`} to open)`;
  }

  private say(text: string, color: string = COLORS.gold, ms = 2800): void {
    this.message = text;
    this.messageColor = color;
    this.messageTimer?.remove();
    this.messageTimer = this.time.delayedCall(ms, () => {
      this.message = '';
    });
  }

  /** Remembers where the player stands, fades out and opens another screen. */
  private leave(key: string, data: object): void {
    this.leaving = true;
    this.held = [];
    rememberSpot({ x: this.feet.x, y: this.feet.y, facing: this.facing });
    playSfx('open');
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(key, data);
    });
  }

  private render(): void {
    // Whole room pixels only, so the sprite stays on the pixel grid.
    const x = ROOM_ORIGIN.x + Math.round(this.feet.x) * ROOM_SCALE;
    const y = ROOM_ORIGIN.y + Math.round(this.feet.y) * ROOM_SCALE;
    const moving = this.held.length > 0;
    const frame = moving ? WALK_CYCLE[Math.floor(this.walkMs / STEP_MS) % WALK_CYCLE.length] ?? 0 : 0;
    // A soft footstep each time a foot comes down, only while the player really moves (not against a wall).
    const moved = this.feet.x !== this.lastFeet.x || this.feet.y !== this.lastFeet.y;
    if (moved && frame !== 0 && frame !== this.lastFrame) {
      playSfx('step');
      this.touches.footstep(this.feet);
    }
    this.lastFrame = frame;
    this.lastFeet = { x: this.feet.x, y: this.feet.y };
    this.player.setTexture(TEXTURE_KEYS.player(this.facing, frame)).setPosition(x, y).setDepth(this.feet.y);
    this.shadow.setPosition(x, y);

    const target = this.leaving ? null : facingTarget(this.feet, this.facing, FURNITURE);
    this.touches.point(target);
    const prompt = target === null ? null : this.promptFor(target);
    const text = this.message !== '' ? this.message : prompt === null ? '' : `E   ${prompt}`;
    this.promptText.setText(text).setColor(this.message !== '' ? this.messageColor : COLORS.text);
    setTextSize(this.promptText, this.message !== '' ? 16 : 20);
    this.promptBox.setVisible(text !== '').setSize(Math.max(520, this.promptText.width + 48), 40);
  }
}
