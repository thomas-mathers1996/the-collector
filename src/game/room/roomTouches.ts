import Phaser from 'phaser';
import { furniture, type InteractableId, type Point } from '../../world';
import { TEXTURE_KEYS } from '../scenes/keys';
import { twinkle } from '../ui/fx';
import { ARROW_ROWS, ROOM_PALETTE } from './roomArt';

/** Arrow bob and cursor blink, in milliseconds per step. */
const ARROW_BOB_MS = 320;
const CURSOR_BLINK_MS = 530;
/** Dust in the window light: how many specks, how often they drift a pixel, how long each lives (in drifts). */
const MOTES = { count: 4, stepMs: 380, life: 14 } as const;
/** Room pixels: the window on the back wall, the computer's text cursor, and the boosters on the desk. */
const WINDOW = { x: 115, y: 6, width: 10, height: 12 } as const;
const CURSOR = { x: 10, y: 8, width: 2, height: 2 } as const;
const BOOSTERS = { x: 24, y: 0, width: 16, height: 10 } as const;
const ARROW_WIDTH = ARROW_ROWS[0].length;

interface Mote {
  rect: Phaser.GameObjects.Rectangle;
  x: number;
  y: number;
  life: number;
}

/**
 * Small touches that make the bedroom feel alive (milestone 6.5): a bobbing
 * arrow over the piece the player faces, a blinking cursor on the computer,
 * twinkles over the desk's boosters while some wait to be opened, dust
 * drifting in the window light and puffs at each footstep. Everything moves
 * in whole room pixels, so the art stays on its grid.
 */
export class RoomTouches {
  private readonly arrow: Phaser.GameObjects.Image;
  private bob = 0;
  private readonly motes: Mote[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly origin: Point,
    private readonly scale: number,
    boostersWaiting: boolean,
  ) {
    this.arrow = scene.add.image(0, 0, TEXTURE_KEYS.roomArrow).setOrigin(0, 1).setScale(scale).setDepth(900).setVisible(false);
    scene.time.addEvent({ delay: ARROW_BOB_MS, loop: true, callback: () => { this.bob = 1 - this.bob; } });

    const computer = furniture('computer').sprite;
    const cursor = this.pixelRect(computer.x + CURSOR.x, computer.y + CURSOR.y, CURSOR.width, CURSOR.height, ROOM_PALETTE.highlight).setDepth(computer.y + computer.height + 0.1);
    scene.time.addEvent({ delay: CURSOR_BLINK_MS, loop: true, callback: () => { cursor.setVisible(!cursor.visible); } });

    if (boostersWaiting) {
      const desk = furniture('desk').sprite;
      const centre = this.toScreen(desk.x + BOOSTERS.x + BOOSTERS.width / 2, desk.y + BOOSTERS.y + BOOSTERS.height / 2);
      twinkle(scene, centre.x, centre.y, BOOSTERS.width * scale, BOOSTERS.height * scale, {
        color: ROOM_PALETTE.coin,
        everyMs: 650,
        scale: 2,
        duration: 600,
        depth: desk.y + desk.height + 0.1,
      });
    }

    for (let i = 0; i < MOTES.count; i++) {
      const mote: Mote = { rect: this.pixelRect(0, 0, 1, 1, ROOM_PALETTE.highlight).setDepth(-1.5), x: 0, y: 0, life: 0 };
      this.respawn(mote, Math.floor((i * MOTES.life) / MOTES.count));
      this.motes.push(mote);
    }
    scene.time.addEvent({ delay: MOTES.stepMs, loop: true, callback: () => { this.drift(); } });
  }

  /** Puts the arrow over the piece the player faces, or hides it. Call every frame. */
  point(target: InteractableId | null): void {
    if (target === null) {
      this.arrow.setVisible(false);
      return;
    }
    const sprite = furniture(target).sprite;
    const x = Math.round(sprite.x + sprite.width / 2) - Math.floor(ARROW_WIDTH / 2);
    // Pieces against the top wall keep the arrow inside the room.
    const y = Math.max(ARROW_ROWS.length, sprite.y - 1) - this.bob;
    const at = this.toScreen(x, y);
    this.arrow.setPosition(at.x, at.y).setVisible(true);
  }

  /** Two puffs of dust at the feet when a foot comes down. */
  footstep(feet: Point): void {
    for (const side of [-1, 1]) {
      const puff = this.pixelRect(Math.round(feet.x) + side * 6, Math.round(feet.y) - 1, 1, 1, ROOM_PALETTE.highlight).setAlpha(0.8).setDepth(feet.y - 0.2);
      this.scene.tweens.add({
        targets: puff,
        x: puff.x + side * this.scale,
        y: puff.y - this.scale,
        alpha: 0,
        duration: 320,
        onComplete: () => { puff.destroy(); },
      });
    }
  }

  private drift(): void {
    for (const mote of this.motes) {
      mote.life -= 1;
      if (mote.life <= 0) {
        this.respawn(mote, MOTES.life);
        continue;
      }
      // Dust sinks slowly and wanders a little, one room pixel at a time.
      if (Math.random() < 0.55) mote.y += 1;
      if (Math.random() < 0.35) mote.x += Math.random() < 0.5 ? -1 : 1;
      mote.x = Phaser.Math.Clamp(mote.x, WINDOW.x - 3, WINDOW.x + WINDOW.width + 2);
      this.placeMote(mote);
    }
  }

  private respawn(mote: Mote, life: number): void {
    mote.x = Phaser.Math.Between(WINDOW.x, WINDOW.x + WINDOW.width - 1);
    mote.y = Phaser.Math.Between(WINDOW.y, WINDOW.y + WINDOW.height / 2);
    mote.life = life;
    this.placeMote(mote);
  }

  private placeMote(mote: Mote): void {
    const at = this.toScreen(mote.x, mote.y);
    // Brightest in the middle of its life, so specks fade in and out.
    const fade = Math.sin((mote.life / MOTES.life) * Math.PI);
    mote.rect.setPosition(at.x, at.y).setAlpha(0.15 + 0.6 * fade);
  }

  private pixelRect(x: number, y: number, width: number, height: number, color: number): Phaser.GameObjects.Rectangle {
    const at = this.toScreen(x, y);
    return this.scene.add.rectangle(at.x, at.y, width * this.scale, height * this.scale, color).setOrigin(0, 0);
  }

  private toScreen(x: number, y: number): Point {
    return { x: this.origin.x + x * this.scale, y: this.origin.y + y * this.scale };
  }
}
