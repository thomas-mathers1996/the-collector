import Phaser from 'phaser';
import type { RivalDefinition } from '../../content/rivals';
import { myDeck, newMatch, type MatchSetup } from '../battle/matchSetup';
import type { ComputerApp } from '../computer/apps';
import {
  DESKTOP_ICON_SIZE,
  DESKTOP_KEYS,
  DESKTOP_PALETTE,
  ICON_SIZE,
  OS_PALETTE,
  UI_SCALE,
  type DesktopApp,
} from '../computer/computerArt';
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
const CREAM = '#f6ecd2';
const MUTED = '#a9a3c9';
const D = DESKTOP_PALETTE;

/** The monitor: a cream bezel around the screen, with a chin below it (STYLE_GUIDE.md §6.2). */
const BEZEL = { x: 16, y: 8, width: 1248, height: 704 } as const;
const SCREEN = { x: 52, y: 36, width: 1176, height: 624 } as const;
/** Classic Desktop (2026-12-17): one dark strip across the top instead of a taskbar. */
const STRIP_HEIGHT = 44;
const STRIP_MID = SCREEN.y + STRIP_HEIGHT / 2;
/** One window at a time (STYLE_GUIDE.md §6.2), to the right of the icon column. */
const WINDOW = { x: 222, y: 88, width: 994, height: 564, titleHeight: 38 } as const;

/** The shortcut column: its centre line, and each shortcut's centre at rest and with a window open. */
const COLUMN_X = 134;
const SHORTCUT = { width: 140, restHeight: 112, openHeight: 92, restY: [154, 292, 430], openY: [150, 264, 378] } as const;

/** Top to bottom. The keys stay 1, 2, 3 (the Tournament shortcut, key 4, waits for the Cup). */
const APPS: readonly { app: DesktopApp; title: string; key: string }[] = [
  { app: 'rivals', title: 'Rivals', key: '1' },
  { app: 'shop', title: 'Shop', key: '2' },
  { app: 'settings', title: 'Settings', key: '3' },
];

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * The computer (GDD §3), as the Classic Desktop: a monitor with a sunset
 * wallpaper, a strip along the top (back to the room, the day, coins and
 * boosters), a column of shortcuts on the left and three apps, Rivals, Shop
 * and Settings, each in a single window with a title bar and a close button.
 * Esc closes the window, then leaves the computer; the player is back in the
 * room in front of it. Duels started here return to the room too.
 */
export class ComputerScene extends Phaser.Scene {
  private appId: DesktopApp | null = null;
  private quiet = false;
  private app: ComputerApp | null = null;
  private rivals: RivalsApp | null = null;
  private leaving = false;
  private status: { day: Phaser.GameObjects.Text; coinIcon: Phaser.GameObjects.Image; coins: Phaser.GameObjects.Text; packIcon: Phaser.GameObjects.Image; packs: Phaser.GameObjects.Text } | null = null;

  constructor() {
    super(SCENE_KEYS.computer);
  }

  init(data: ComputerSceneData): void {
    this.appId = data.app ?? null;
    this.quiet = data.quiet ?? false;
    this.app = null;
    this.rivals = null;
    this.leaving = false;
    this.status = null;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    this.drawMonitor();
    this.drawStrip();
    this.drawShortcuts();
    if (this.appId !== null) this.openWindow(this.appId);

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
    this.add.rectangle(SCREEN.x, SCREEN.y, SCREEN.width, SCREEN.height, D.strip).setOrigin(0, 0);
    this.add.image(SCREEN.x, SCREEN.y + STRIP_HEIGHT, DESKTOP_KEYS.wallpaper).setOrigin(0, 0).setScale(UI_SCALE);
    const edge = this.add.rectangle(SCREEN.x, SCREEN.y, SCREEN.width, SCREEN.height).setOrigin(0, 0).setStrokeStyle(2, OS_PALETTE.ink).setDepth(50);
    edge.isFilled = false;
    const chinY = (SCREEN.y + SCREEN.height + BEZEL.y + BEZEL.height) / 2 + 2;
    addText(this, SCREEN.x, chinY, 'COLLECTOR PC', { fontFamily: FONT_FAMILY, fontSize: '14px', color: INK, fontStyle: 'bold' }).setOrigin(0, 0.5);
    this.add.rectangle(SCREEN.x + SCREEN.width - 8, chinY, 10, 10, OS_PALETTE.led).setStrokeStyle(2, OS_PALETTE.ink);
  }

  /** The top strip: ‹ Room on the left (Esc beside it while Esc leaves), the day, coins and boosters on the right. */
  private drawStrip(): void {
    const room = addText(this, SCREEN.x + 18, STRIP_MID, '‹  Room', { fontFamily: FONT_FAMILY, fontSize: '16px', color: CREAM, fontStyle: 'bold' }).setOrigin(0, 0.5);
    let right = room.x + room.width;
    if (this.appId === null) {
      const esc = addText(this, right + 10, STRIP_MID + 1, 'Esc', { fontFamily: FONT_FAMILY, fontSize: '14px', color: MUTED }).setOrigin(0, 0.5);
      right = esc.x + esc.width;
    }
    const hit = this.add.rectangle(SCREEN.x + 4, SCREEN.y + 4, right - SCREEN.x + 10, STRIP_HEIGHT - 8, D.select, 0).setOrigin(0, 0);
    hit.setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => hit.setFillStyle(D.select, 0.2));
    hit.on('pointerout', () => hit.setFillStyle(D.select, 0));
    hit.on('pointerdown', () => {
      playSfx('click');
      this.leaveToRoom();
    });

    const text = (): Phaser.GameObjects.Text => addText(this, 0, STRIP_MID, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: CREAM, fontStyle: 'bold' }).setOrigin(1, 0.5);
    this.status = {
      day: text(),
      coinIcon: this.add.image(0, STRIP_MID, DESKTOP_KEYS.coin).setOrigin(1, 0.5).setScale(UI_SCALE),
      coins: text(),
      packIcon: this.add.image(0, STRIP_MID, DESKTOP_KEYS.pack).setOrigin(1, 0.5).setScale(UI_SCALE),
      packs: text(),
    };
    this.refreshStatus();
  }

  /** Live profile numbers, laid out right to left; the Shop calls this after a purchase. */
  private refreshStatus(): void {
    if (this.status === null) return;
    const profile = getProfile();
    const { day, coinIcon, coins, packIcon, packs } = this.status;
    day.setText(`Day ${profile.day}`);
    coins.setText(plural(profile.coins, 'coin', 'coins'));
    packs.setText(plural(profile.unopenedPacks, 'pack', 'packs'));
    let x = SCREEN.x + SCREEN.width - 20;
    for (const [item, gap] of [[packs, 10], [packIcon, 28], [coins, 10], [coinIcon, 28], [day, 0]] as const) {
      item.setX(x);
      x -= item.displayWidth + gap;
    }
  }

  /** The shortcut column: big icons at rest, smaller and closer while a window is open. */
  private drawShortcuts(): void {
    const open = this.appId !== null;
    const iconSize = (open ? ICON_SIZE : DESKTOP_ICON_SIZE) * UI_SCALE;
    const height = open ? SHORTCUT.openHeight : SHORTCUT.restHeight;
    APPS.forEach(({ app, title, key }, i) => {
      const cy = (open ? SHORTCUT.openY : SHORTCUT.restY)[i] ?? 0;
      const top = cy - height / 2;
      const selected = this.appId === app;
      const hit = this.add.rectangle(COLUMN_X - SHORTCUT.width / 2, top, SHORTCUT.width, height, D.select, 0).setOrigin(0, 0);
      const iconKey = open ? DESKTOP_KEYS.smallIcon(app) : TEXTURE_KEYS.desktopIcon(app);
      this.add.image(COLUMN_X, top + 8, iconKey).setOrigin(0.5, 0).setScale(UI_SCALE);
      const labelY = top + 8 + iconSize + 6;
      const label = addText(this, COLUMN_X, labelY, title, { fontFamily: FONT_FAMILY, fontSize: '16px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5, 0);
      if (selected) {
        this.add.rectangle(COLUMN_X, labelY + label.height / 2, label.width + 12, label.height + 2, D.titleBar).setStrokeStyle(2, OS_PALETTE.ink);
        label.setDepth(1);
      } else label.setStroke(INK, 4);
      // The number key, shown while the pointer is over the shortcut.
      const hint = this.add.container(COLUMN_X + SHORTCUT.width / 2 - 14, top + 14, [
        this.add.rectangle(0, 0, 20, 22, D.strip).setStrokeStyle(2, D.selectEdge),
        addText(this, 0, 0, key, { fontFamily: FONT_FAMILY, fontSize: '14px', color: CREAM, fontStyle: 'bold' }).setOrigin(0.5, 0.5),
      ]).setDepth(2);
      const setLook = (hovered: boolean): void => {
        const lit = hovered || selected;
        hit.setFillStyle(D.select, lit ? (hovered ? 0.35 : 0.25) : 0);
        hit.setStrokeStyle(2, D.selectEdge, lit ? 0.7 : 0);
        hint.setVisible(hovered);
      };
      setLook(false);
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => {
        setLook(true);
      });
      hit.on('pointerout', () => {
        setLook(false);
      });
      hit.on('pointerdown', () => {
        this.switchTo(app);
      });
    });
  }

  private openWindow(app: DesktopApp): void {
    const title = APPS.find((a) => a.app === app)?.title ?? app;
    const { x, y, width, height, titleHeight } = WINDOW;
    this.add.rectangle(x + 6, y + 6, width, height, OS_PALETTE.ink, 0.35).setOrigin(0, 0);
    this.add.rectangle(x, y, width, height, D.frame).setOrigin(0, 0).setStrokeStyle(2, OS_PALETTE.ink);
    this.add.rectangle(x + 4, y + 4, width - 8, titleHeight - 4, D.titleBar).setOrigin(0, 0).setStrokeStyle(2, OS_PALETTE.ink);
    addText(this, x + 16, y + 2 + titleHeight / 2, title, { fontFamily: FONT_FAMILY, fontSize: '16px', color: CREAM, fontStyle: 'bold' }).setOrigin(0, 0.5);
    new OsButton(this, { x: x + width - 36, y: y + 9, width: 24, height: 22 }, 'X', () => {
      this.switchTo(null);
    }, 13);
    const body = { x: x + 4, y: y + titleHeight + 4, width: width - 8, height: height - titleHeight - 8 };
    this.add.rectangle(body.x, body.y, body.width, body.height, COLORS.panel).setOrigin(0, 0).setStrokeStyle(2, OS_PALETTE.ink);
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
