import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../scenes/keys';

/**
 * Small pixel effects shared by the duel, the booster reveal and the room
 * (milestone 6.5): bursts of square pixels, rising bubbles, star sparkles and
 * falling confetti. Everything is built from plain rectangles and one white
 * star texture, tinted, so no particle system or art file is needed. Each
 * effect cleans itself up. Pass a container as `parent` to draw in its local
 * coordinates (and be removed with it).
 */

/** A four-pointed star, drawn white so it can be tinted. */
const SPARKLE_ROWS = ['...o...', '...o...', '..ooo..', 'ooooooo', '..ooo..', '...o...', '...o...'] as const;
export const SPARKLE_SIZE = SPARKLE_ROWS.length;

export function makeFxTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURE_KEYS.sparkle)) return;
  const g = scene.add.graphics();
  g.fillStyle(0xffffff);
  SPARKLE_ROWS.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row.charAt(x) === 'o') g.fillRect(x, y, 1, 1);
  });
  g.generateTexture(TEXTURE_KEYS.sparkle, SPARKLE_SIZE, SPARKLE_SIZE);
  g.destroy();
}

export function hexColor(color: string): number {
  return Phaser.Display.Color.HexStringToColor(color).color;
}

type Colors = number | readonly number[];

function pick(colors: Colors): number {
  if (typeof colors === 'number') return colors;
  return colors[Phaser.Math.Between(0, colors.length - 1)] ?? 0xffffff;
}

interface Common {
  depth?: number;
  parent?: Phaser.GameObjects.Container;
  /** Multiplies every duration (the duel's fast animations). */
  speed?: number;
}

function place<T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Depth>(object: T, options: Common): T {
  object.setDepth(options.depth ?? 0);
  options.parent?.add(object);
  return object;
}

export interface BurstOptions extends Common {
  color: Colors;
  count: number;
  /** How far the pixels fly, in screen pixels. */
  distance: number;
  size?: number;
  duration?: number;
}

/** Square pixels flying out from a point in every direction, shrinking and fading. */
export function burst(scene: Phaser.Scene, x: number, y: number, options: BurstOptions): void {
  const speed = options.speed ?? 1;
  const size = options.size ?? 4;
  for (let i = 0; i < options.count; i++) {
    const angle = (i / options.count) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.3, 0.3);
    const distance = options.distance * Phaser.Math.FloatBetween(0.55, 1);
    const bit = place(scene.add.rectangle(x, y, size, size, pick(options.color)), options);
    scene.tweens.add({
      targets: bit,
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance,
      alpha: 0,
      scale: 0.4,
      duration: (options.duration ?? 480) * speed * Phaser.Math.FloatBetween(0.8, 1.2),
      ease: 'Cubic.easeOut',
      onComplete: () => {
        bit.destroy();
      },
    });
  }
}

export interface RiseOptions extends Common {
  color: Colors;
  count: number;
  /** The width of the strip they start from, centred on x. */
  spread: number;
  /** How high they rise. */
  height: number;
  size?: number;
  duration?: number;
  /** Rise as tinted sparkles instead of squares. */
  sparkle?: boolean;
}

/** Bubbles (or sparkles) that rise from a strip, sway a little and fade, one after another. */
export function rise(scene: Phaser.Scene, x: number, y: number, options: RiseOptions): void {
  const speed = options.speed ?? 1;
  const size = options.size ?? 4;
  for (let i = 0; i < options.count; i++) {
    const startX = x + Phaser.Math.FloatBetween(-options.spread / 2, options.spread / 2);
    const startY = y + Phaser.Math.FloatBetween(-4, 8);
    const color = pick(options.color);
    const bit: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle = options.sparkle === true
      ? scene.add.image(startX, startY, TEXTURE_KEYS.sparkle).setTint(color).setScale(size / 2)
      : scene.add.rectangle(startX, startY, size, size, color).setStrokeStyle(1, 0x1b1726, 0.6);
    place(bit, options).setAlpha(0);
    scene.tweens.add({
      targets: bit,
      alpha: { from: 1, to: 0 },
      y: startY - options.height * Phaser.Math.FloatBetween(0.6, 1),
      x: startX + Phaser.Math.FloatBetween(-8, 8),
      delay: i * 70 * speed,
      duration: (options.duration ?? 700) * speed,
      ease: 'Sine.easeOut',
      onComplete: () => {
        bit.destroy();
      },
    });
  }
}

export interface SparkleOptions extends Common {
  color: number;
  /** Scale of the 7-pixel star. */
  scale?: number;
  duration?: number;
  delay?: number;
}

/** One star that grows and shrinks away. */
export function sparkle(scene: Phaser.Scene, x: number, y: number, options: SparkleOptions): void {
  const speed = options.speed ?? 1;
  const star = place(scene.add.image(x, y, TEXTURE_KEYS.sparkle).setTint(options.color).setScale(0), options);
  scene.tweens.add({
    targets: star,
    scale: options.scale ?? 3,
    duration: ((options.duration ?? 360) / 2) * speed,
    delay: (options.delay ?? 0) * speed,
    yoyo: true,
    ease: 'Quad.easeOut',
    onComplete: () => {
      star.destroy();
    },
  });
}

/** A ring of stars around a rectangle (centred on x, y), appearing one after another. */
export function sparkleRing(scene: Phaser.Scene, x: number, y: number, width: number, height: number, options: SparkleOptions & { count: number }): void {
  for (let i = 0; i < options.count; i++) {
    const point = pointOnEdge(width, height, i / options.count);
    sparkle(scene, x + point.x, y + point.y, { ...options, delay: (options.delay ?? 0) + i * 45 });
  }
}

/** A point on the edge of a width × height rectangle centred on 0, 0; `t` from 0 to 1 goes once around. */
export function pointOnEdge(width: number, height: number, t: number): { x: number; y: number } {
  const perimeter = 2 * (width + height);
  let d = (((t % 1) + 1) % 1) * perimeter;
  if (d < width) return { x: -width / 2 + d, y: -height / 2 };
  d -= width;
  if (d < height) return { x: width / 2, y: -height / 2 + d };
  d -= height;
  if (d < width) return { x: width / 2 - d, y: height / 2 };
  d -= width;
  return { x: -width / 2, y: height / 2 - d };
}

/**
 * Stars that keep appearing at random points around a rectangle (centred on
 * x, y) until the returned timer is removed, or its parent is destroyed.
 */
export function twinkle(scene: Phaser.Scene, x: number, y: number, width: number, height: number, options: SparkleOptions & { everyMs: number }): Phaser.Time.TimerEvent {
  const timer = scene.time.addEvent({
    delay: options.everyMs,
    loop: true,
    callback: () => {
      const point = pointOnEdge(width, height, Math.random());
      sparkle(scene, x + point.x, y + point.y, options);
    },
  });
  options.parent?.once(Phaser.GameObjects.Events.DESTROY, () => {
    timer.remove();
  });
  return timer;
}

/** Confetti: squares that fall from above the screen with a little sway (a won duel). */
export function confetti(scene: Phaser.Scene, width: number, height: number, options: Common & { color: Colors; count: number }): void {
  const speed = options.speed ?? 1;
  for (let i = 0; i < options.count; i++) {
    const x = Phaser.Math.Between(0, width);
    const size = Phaser.Math.Between(1, 2) * 4;
    const bit = place(scene.add.rectangle(x, -12, size, size, pick(options.color)), options);
    scene.tweens.add({
      targets: bit,
      y: height * Phaser.Math.FloatBetween(0.55, 1.05),
      x: x + Phaser.Math.Between(-60, 60),
      alpha: { from: 1, to: 0 },
      delay: Phaser.Math.Between(0, 700) * speed,
      duration: Phaser.Math.Between(1300, 2200) * speed,
      ease: 'Sine.easeIn',
      onComplete: () => {
        bit.destroy();
      },
    });
  }
}
