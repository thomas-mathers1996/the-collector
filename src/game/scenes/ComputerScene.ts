import Phaser from 'phaser';
import type { RivalDefinition } from '../../content/rivals';
import { myDeck, newMatch, type MatchSetup } from '../battle/matchSetup';
import type { ComputerApp } from '../computer/apps';
import { ICON_SIZE, OS_PALETTE, UI_SCALE, type DesktopApp } from '../computer/computerArt';
import { Button } from '../ui/Button';
import { OsButton } from '../computer/osButton';
import { RivalsApp } from '../computer/RivalsApp';
import { SettingsApp } from '../computer/SettingsApp';
import { ShopApp } from '../computer/ShopApp';
import { COLORS, FONT_FAMILY } from '../layout';
import { getProfile, resetProfile } from '../profileStore';
import { rememberRival, resetRoomState, savedRival } from '../room/roomState';
import { addText } from '../ui/text';
import type { RoomSceneData } from './RoomScene';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';
import { playSfx } from '../audio/sound';
import { fadeIn, fadeToScene } from '../ui/transitions';

export interface ComputerSceneData {
  /** The app whose window is open; none shows the bare desktop. */
  app?: DesktopApp;
  /** Switching windows inside the computer: no fade. */
  quiet?: boolean;
}

const INK = '#302616';
const HIGHLIGHT = '#fffdf4';

/** The monitor: a cream bezel around the screen, with a chin below it (STYLE_GUIDE.md §6.2). */
const BEZEL = { x: 16, y: 8, width: 1248, height: 704 } as const;
const SCREEN = { x: 52, y: 36, width: 1176, height: 624 } as const;
const TASKBAR_HEIGHT = 36;
const TASKBAR_Y = SCREEN.y + SCREEN.height - TASKBAR_HEIGHT;
/** One window at a time (STYLE_GUIDE.md §6.2), to the right of the desktop icons. */
const WINDOW = { x: 168, y: 48, width: 1048, height: 568, titleHeight: 30 } as const;

const APPS: readonly { app: DesktopApp; title: string; key: string }[] = [
  { app: 'rivals', title: 'Rivals', key: '1' },
  { app: 'shop', title: 'Shop', key: '2' },
  { app: 'settings', title: 'Settings', key: '3' },
];

/**
 * The computer (GDD §3): a retro desktop in a monitor frame, with a taskbar
 * (the day, coins and boosters) and three apps, Rivals, Shop and Settings, each in a
 * single window with a title bar and a close button. Esc closes the window,
 * then leaves the computer; the player is back in the room in front of it.
 * Duels started here return to the room too.
 */
export class ComputerScene extends Phaser.Scene {
  private appId: DesktopApp | null = null;
  private quiet = false;
  private app: ComputerApp | null = null;
  private rivals: RivalsApp | null = null;
  private leaving = false;
  private status!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE_KEYS.computer);
  }

  init(data: ComputerSceneData): void {
    this.appId = data.app ?? null;
    this.quiet = data.quiet ?? false;
    this.app = null;
    this.rivals = null;
    this.leaving = false;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    this.drawMonitor();
    this.drawDesktopIcons();
    this.drawTaskbar();
    if (this.appId !== null) this.openWindow(this.appId);
    else {
      new Button(this, { x: 544, y: 390, width: 312, height: 58 }, "Tournament (4)  ·  Beginner's Cup", () => {
        this.scene.start(SCENE_KEYS.cup, {});
      });
      addText(this, SCREEN.x + SCREEN.width / 2 + 60, SCREEN.y + SCREEN.height / 2 - 20, 'Click an icon, or press 1 for Rivals, 2 for the Shop or 3 for Settings.\nEsc: back to the room', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: HIGHLIGHT,
        align: 'center',
        lineSpacing: 8,
      }).setOrigin(0.5, 0.5);
    }

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      this.onKey(event);
    });
    if (!this.quiet) fadeIn(this);
    if (import.meta.env.DEV) (window as unknown as { computer: unknown }).computer = { scene: this };
  }

  /** The open app, for the dev console and tests. */
  openApp(): DesktopApp | null {
    return this.appId;
  }

  private onKey(event: KeyboardEvent): void {
    if (this.leaving) return;
    if (event.key === ' ' || event.key.startsWith('Arrow')) event.preventDefault();
    if (this.app?.onKey(event.key) === true) return;
    if (event.key === '4' && this.appId === null) {
      this.scene.start(SCENE_KEYS.cup, {});
      return;
    }
    const app = APPS.find((a) => a.key === event.key);
    if (app !== undefined) {
      this.switchTo(app.app);
      return;
    }
    if (event.key === 'Escape') {
      if (this.appId !== null) this.switchTo(null);
      else this.leaveToRoom();
    }
  }

  private switchTo(app: DesktopApp | null): void {
    if (app === this.appId) return;
    playSfx(app === null ? 'close' : 'open');
    this.rememberPick();
    const data: ComputerSceneData = { quiet: true };
    if (app !== null) data.app = app;
    this.scene.restart(data);
  }

  private rememberPick(): void {
    if (this.rivals !== null) rememberRival(this.rivals.pickedRival().id);
  }

  private drawMonitor(): void {
    this.add.rectangle(BEZEL.x, BEZEL.y, BEZEL.width, BEZEL.height, OS_PALETTE.bezel).setOrigin(0, 0).setStrokeStyle(4, OS_PALETTE.ink);
    this.add.rectangle(SCREEN.x - 8, SCREEN.y - 8, SCREEN.width + 16, SCREEN.height + 16, OS_PALETTE.bezelShade).setOrigin(0, 0);
    this.add.rectangle(SCREEN.x, SCREEN.y, SCREEN.width, SCREEN.height, OS_PALETTE.desktop).setOrigin(0, 0).setStrokeStyle(2, OS_PALETTE.ink);
    const chinY = (SCREEN.y + SCREEN.height + BEZEL.y + BEZEL.height) / 2 + 2;
    addText(this, SCREEN.x, chinY, 'COLLECTOR PC', { fontFamily: FONT_FAMILY, fontSize: '14px', color: INK, fontStyle: 'bold' }).setOrigin(0, 0.5);
    this.add.rectangle(SCREEN.x + SCREEN.width - 8, chinY, 10, 10, OS_PALETTE.led).setStrokeStyle(2, OS_PALETTE.ink);
  }

  private drawDesktopIcons(): void {
    const size = ICON_SIZE * UI_SCALE;
    APPS.forEach(({ app, title, key }, i) => {
      const x = SCREEN.x + 24;
      const y = SCREEN.y + 24 + i * 104;
      const hit = this.add.rectangle(x - 8, y - 6, size + 40, size + 44, OS_PALETTE.title, 0).setOrigin(0, 0);
      this.add.image(x + 12, y, TEXTURE_KEYS.desktopIcon(app)).setOrigin(0, 0).setScale(UI_SCALE);
      addText(this, x + 12 + size / 2, y + size + 6, `${title} (${key})`, { fontFamily: FONT_FAMILY, fontSize: '14px', color: HIGHLIGHT, fontStyle: 'bold' })
        .setOrigin(0.5, 0)
        .setStroke(INK, 4);
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => hit.setFillStyle(OS_PALETTE.title, 0.5));
      hit.on('pointerout', () => hit.setFillStyle(OS_PALETTE.title, this.appId === app ? 0.35 : 0));
      hit.on('pointerdown', () => {
        this.switchTo(app);
      });
      if (this.appId === app) hit.setFillStyle(OS_PALETTE.title, 0.35);
    });
  }

  private drawTaskbar(): void {
    this.add.rectangle(SCREEN.x, TASKBAR_Y, SCREEN.width, TASKBAR_HEIGHT, OS_PALETTE.window).setOrigin(0, 0).setStrokeStyle(2, OS_PALETTE.ink);
    this.add.rectangle(SCREEN.x + 2, TASKBAR_Y + 2, SCREEN.width - 4, 2, OS_PALETTE.highlight).setOrigin(0, 0);
    const y = TASKBAR_Y + 5;
    new OsButton(this, { x: SCREEN.x + 6, y, width: 190, height: 26 }, 'Back to room (Esc)', () => {
      this.leaveToRoom();
    });
    APPS.forEach(({ app, title }, i) => {
      new OsButton(this, { x: SCREEN.x + 206 + i * 136, y, width: 128, height: 26 }, title, () => {
        this.switchTo(this.appId === app ? null : app);
      }).setPressed(this.appId === app);
    });
    this.status = addText(this, SCREEN.x + SCREEN.width - 14, TASKBAR_Y + TASKBAR_HEIGHT / 2 + 1, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '15px',
      color: INK,
      fontStyle: 'bold',
    }).setOrigin(1, 0.5);
    this.refreshStatus();
  }

  private refreshStatus(): void {
    const profile = getProfile();
    this.status.setText(`Day ${profile.day}   ·   Coins ${profile.coins}   ·   Boosters ${profile.unopenedPacks}`);
  }

  private openWindow(app: DesktopApp): void {
    const title = APPS.find((a) => a.app === app)?.title ?? app;
    const { x, y, width, height, titleHeight } = WINDOW;
    this.add.rectangle(x, y, width, height, OS_PALETTE.window).setOrigin(0, 0).setStrokeStyle(2, OS_PALETTE.ink);
    this.add.rectangle(x + 4, y + 4, width - 8, titleHeight - 4, OS_PALETTE.title).setOrigin(0, 0);
    addText(this, x + 14, y + 2 + titleHeight / 2, title, { fontFamily: FONT_FAMILY, fontSize: '16px', color: HIGHLIGHT, fontStyle: 'bold' }).setOrigin(0, 0.5);
    new OsButton(this, { x: x + width - 32, y: y + 7, width: 22, height: 20 }, 'X', () => {
      this.switchTo(null);
    }, 13);
    const body = { x: x + 4, y: y + titleHeight + 4, width: width - 8, height: height - titleHeight - 8 };
    this.add.rectangle(body.x, body.y, body.width, body.height, COLORS.panel).setOrigin(0, 0);
    switch (app) {
      case 'rivals':
        this.rivals = new RivalsApp(this, body, savedRival(), (rival) => {
          this.startDuel(rival);
        });
        this.app = this.rivals;
        return;
      case 'shop':
        this.app = new ShopApp(this, body, 0, () => {
          this.refreshStatus();
        });
        return;
      case 'settings':
        this.app = new SettingsApp(this, body, () => {
          this.startNewGame();
        });
        return;
      default: {
        const unknown: never = app;
        throw new Error(`Unknown app ${String(unknown)}`);
      }
    }
  }

  /** GDD §6: a duel from the Rivals app is always a real match, My deck against the rival's own deck. */
  private startDuel(rival: RivalDefinition): void {
    rememberRival(rival.id);
    const setup: MatchSetup = newMatch({ playerDeck: myDeck(), rival, rivalDeck: rival.deck, fromRoom: true });
    this.leave(SCENE_KEYS.battle, setup);
  }

  /** After the Settings app's second confirmation: a new save, and the room starts over beside the bed. */
  private startNewGame(): void {
    resetProfile();
    resetRoomState();
    const data: RoomSceneData = {};
    this.leave(SCENE_KEYS.room, data);
  }

  private leaveToRoom(): void {
    this.rememberPick();
    const data: RoomSceneData = { spot: 'computer' };
    this.leave(SCENE_KEYS.room, data);
  }

  private leave(key: string, data: object): void {
    if (this.leaving) return;
    this.leaving = true;
    fadeToScene(this, key, data);
  }
}
