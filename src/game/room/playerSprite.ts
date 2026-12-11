import type Phaser from 'phaser';
import type { Facing } from '../../world';
import { TEXTURE_KEYS } from '../scenes/keys';
/** The player's walk sheet (art/player/, docs/ROOM_ART_PLAN.md §3): PixelLab art with a steady head. */
import SHEET_URL from './player/player-walk.png';

/**
 * The player in the room: a 3×4 sheet of 32×32 cells. Columns are the walk
 * frames (0 standing, 1 left step, 2 right step); rows are the facings in
 * `SHEET_ROWS` order. The feet stand on `PLAYER_FEET_ROW` of every cell, so
 * the sprite's origin is that row, not the cell's bottom edge.
 */
export const PLAYER_CELL = 32;
/** Walk frames: 0 standing, 1 and 2 stepping. */
export const PLAYER_FRAMES = [0, 1, 2] as const;
const SHEET_ROWS: readonly Facing[] = ['down', 'up', 'left', 'right'];
/** The lowest row of the feet in a cell. */
export const PLAYER_FEET_ROW = 30;
/** Origin for `setOrigin(0.5, PLAYER_ORIGIN_Y)`: just below the feet. */
export const PLAYER_ORIGIN_Y = (PLAYER_FEET_ROW + 1) / PLAYER_CELL;

/** Queues the sheet. Call from a scene's `preload`. */
export function loadPlayerSprite(scene: Phaser.Scene): void {
  scene.load.spritesheet(TEXTURE_KEYS.playerSheet, SHEET_URL, { frameWidth: PLAYER_CELL, frameHeight: PLAYER_CELL });
}

/** Gives each facing and frame its own texture (`TEXTURE_KEYS.player`), cut from the loaded sheet. */
export function makePlayerTextures(scene: Phaser.Scene): void {
  const source = scene.textures.get(TEXTURE_KEYS.playerSheet).getSourceImage() as CanvasImageSource;
  SHEET_ROWS.forEach((facing, row) => {
    for (const frame of PLAYER_FRAMES) {
      const key = TEXTURE_KEYS.player(facing, frame);
      if (scene.textures.exists(key)) continue;
      const texture = scene.textures.createCanvas(key, PLAYER_CELL, PLAYER_CELL);
      if (texture === null) continue;
      texture.context.drawImage(source, frame * PLAYER_CELL, row * PLAYER_CELL, PLAYER_CELL, PLAYER_CELL, 0, 0, PLAYER_CELL, PLAYER_CELL);
      texture.refresh();
    }
  });
}
