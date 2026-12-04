import Phaser from 'phaser';
import { CARDS } from '../../content/cards';
import { profileStats } from '../../meta';
import { facingTarget, furniture, FURNITURE, move, ROOM, spotFor, type Facing, type InteractableId, type Point } from '../../world';
import { COLORS, FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH } from '../layout';
import { getProfile, lastLoad } from '../profileStore';
import { ROOM_PALETTE } from '../room/roomArt';
import { firstVisit, rememberSpot, savedSpot } from '../room/roomState';
import { addText } from '../ui/text';
import type { BinderSceneData } from './BinderScene';
import type { ComputerSceneData } from './ComputerScene';
import type { MenuSceneData } from './MenuScene';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';

export interface RoomSceneData {
  /** Stand in front of this furniture, facing it. Without it the player is where they last left the room. */
  spot?: InteractableId;
}

/** Room pixels are drawn at ×4 (STYLE_GUIDE.md §4), centred between the status line and the prompt. */
export const ROOM_SCALE = 4;
export const ROOM_ORIGIN = { x: (GAME_WIDTH - ROOM.width * ROOM_SCALE) / 2, y: 72 } as const;
/** Walking speed in room pixels per second (about 3.7 tiles a second). */
const WALK_SPEED = 60;
/** How long each walk frame shows. */
const STEP_MS = 140;
const WALK_CYCLE = [1, 0, 2, 0] as const;
const FADE_MS = 160;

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
  private promptBox!: Phaser.GameObjects.Rectangle;
  private promptText!: Phaser.GameObjects.Text;
  /** A short message shown in the prompt box instead of the prompt, for a few seconds. */
  private message = '';
  private messageColor: string = COLORS.gold;
  private messageTimer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super(SCENE_KEYS.room);
  }

  init(data: RoomSceneData): void {
    const spot = data.spot === undefined ? savedSpot() : spotFor(data.spot);
    this.feet = { x: spot.x, y: spot.y };
    this.facing = spot.facing;
    this.held = [];
    this.walkMs = 0;
    this.leaving = false;
    this.messageTimer = null;
    this.message = '';
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    const scaled = { width: ROOM.width * ROOM_SCALE, height: ROOM.height * ROOM_SCALE };
    // A thick wooden frame around the cutaway room (STYLE_GUIDE.md §4).
    this.add
      .rectangle(ROOM_ORIGIN.x - 12, ROOM_ORIGIN.y - 12, scaled.width + 24, scaled.height + 24, ROOM_PALETTE.woodDark)
      .setOrigin(0, 0)
      .setStrokeStyle(4, ROOM_PALETTE.ink)
      .setDepth(-3);
    this.add.image(ROOM_ORIGIN.x, ROOM_ORIGIN.y, TEXTURE_KEYS.roomBase).setOrigin(0, 0).setScale(ROOM_SCALE).setDepth(-2);
    for (const piece of FURNITURE) {
      const image = this.add
        .image(ROOM_ORIGIN.x + piece.sprite.x * ROOM_SCALE, ROOM_ORIGIN.y + piece.sprite.y * ROOM_SCALE, TEXTURE_KEYS.furniture(piece.id))
        .setOrigin(0, 0)
        .setScale(ROOM_SCALE);
      // Flat things lie under everything; the rest sort by where they meet the floor.
      image.setDepth(piece.collision === null ? -1 : piece.sprite.y + piece.sprite.height);
    }
    this.shadow = this.add.image(0, 0, TEXTURE_KEYS.shadow).setScale(ROOM_SCALE).setDepth(-0.5);
    this.player = this.add.image(0, 0, TEXTURE_KEYS.player(this.facing, 0)).setOrigin(0.5, 1).setScale(ROOM_SCALE);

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
    if (firstVisit()) this.greet();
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
      this.feet = move(this.feet, direction, (WALK_SPEED * Math.min(delta, 50)) / 1000);
      this.walkMs += delta;
    }
    this.render();
  }

  /** Where the player stands, in room pixels; for the dev console and tests. */
  position(): { feet: Point; facing: Facing } {
    return { feet: { ...this.feet }, facing: this.facing };
  }

  private addStatusLine(): void {
    const stats = profileStats(getProfile(), CARDS);
    const day = getProfile().day;
    addText(
      this,
      ROOM_ORIGIN.x - 12,
      24,
      `Day ${day}   ·   Coins ${stats.coins}   ·   Boosters ${stats.unopenedPacks}   ·   Cards ${stats.distinctCards} of ${stats.catalogSize}`,
      { fontFamily: FONT_FAMILY, fontSize: '18px', color: COLORS.text, fontStyle: 'bold' },
    );
    addText(this, GAME_WIDTH - ROOM_ORIGIN.x + 12, 24, 'Move: WASD or arrows   Use: E or Space\nDev menu: ` (backtick)', {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: COLORS.mutedText,
      align: 'right',
      lineSpacing: 4,
    }).setOrigin(1, 0);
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
      const target = facingTarget(this.feet, this.facing);
      if (target !== null) this.use(target);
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

  /** GDD §3: each piece of furniture has one job. The cabinet and bed get theirs in milestone 5.5. */
  private use(target: InteractableId): void {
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
        this.say('The display cabinet is empty for now. Choosing favourite cards comes soon.');
        return;
      case 'bed':
        this.say("It's not bedtime yet. (Sleeping comes soon.)");
        return;
      default: {
        const unknown: never = target;
        throw new Error(`Unknown furniture ${String(unknown)}`);
      }
    }
  }

  /** Once a session: what happened to the save (the menu used to say this), or the boosters waiting on the desk. */
  private greet(): void {
    const load = lastLoad();
    const packs = getProfile().unopenedPacks;
    const waiting = packs === 0 ? '' : ` You have ${packs === 1 ? 'a booster' : `${packs} boosters`} to open at your desk.`;
    if (load.status === 'unreadable') this.say('Your save could not be read, so you start fresh. A copy of it was kept.', COLORS.damage, 7000);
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
    this.player.setTexture(TEXTURE_KEYS.player(this.facing, frame)).setPosition(x, y).setDepth(this.feet.y);
    this.shadow.setPosition(x, y);

    const target = this.leaving ? null : facingTarget(this.feet, this.facing);
    const prompt = target === null ? null : this.promptFor(target);
    const text = this.message !== '' ? this.message : prompt === null ? '' : `E   ${prompt}`;
    this.promptText.setText(text).setColor(this.message !== '' ? this.messageColor : COLORS.text).setFontSize(this.message !== '' ? 16 : 20);
    this.promptBox.setVisible(text !== '').setSize(Math.max(520, this.promptText.width + 48), 40);
  }
}
