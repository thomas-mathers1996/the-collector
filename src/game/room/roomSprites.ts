import type Phaser from 'phaser';
import { FURNITURE_DEFS, type FurnitureDef } from '../../content/furniture';
import { TEXTURE_KEYS } from '../scenes/keys';
/** The room's shell: Tom's empty room as pixel art, with its frame (npm run art:shell). */
import SHELL_URL from './shell/room-shell.png';

/**
 * Drop-in sprites for the room (docs/ROOM_ART_PLAN.md): a PNG in
 * `src/game/room/sprites/` named after a furniture id (`bed.png`,
 * `computer.png`, `desk.png` for the card table, and so on) is loaded under
 * that piece's texture key, so it replaces the code-drawn fallback with no
 * other change. It must be exactly the size of the piece's `sprite`
 * rectangle in `src/content/furniture.ts`, with a transparent background.
 */
const SPRITE_URLS = import.meta.glob<string>('./sprites/*.png', { eager: true, query: '?url', import: 'default' });

function idFromPath(path: string): string {
  return path.replace(/^.*\//, '').replace(/\.png$/, '');
}

/** Queues the shell and every sprite file that matches a piece of furniture. Call from a scene's `preload`. */
export function loadRoomSprites(scene: Phaser.Scene): void {
  scene.load.image(TEXTURE_KEYS.roomShell, SHELL_URL);
  for (const [path, url] of Object.entries(SPRITE_URLS)) {
    const id = idFromPath(path);
    const piece = FURNITURE_DEFS.find((f) => f.id === id);
    if (piece === undefined) {
      console.warn(`Room sprite "${path}" does not match any furniture id; it is ignored.`);
      continue;
    }
    scene.load.image(TEXTURE_KEYS.furniture(piece.id), url);
  }
}

/** Warns about loaded sprites whose size differs from their piece's sprite rectangle (they would sit in the wrong place). */
export function checkRoomSprites(scene: Phaser.Scene): void {
  for (const piece of FURNITURE_DEFS) {
    if (!(`./sprites/${piece.id}.png` in SPRITE_URLS)) continue;
    const frame = scene.textures.getFrame(TEXTURE_KEYS.furniture(piece.id));
    if (frame.width !== piece.sprite.width || frame.height !== piece.sprite.height) warnSize(piece, frame.width, frame.height);
  }
}

function warnSize(piece: FurnitureDef, width: number, height: number): void {
  console.warn(`Room sprite "${piece.id}.png" is ${String(width)}×${String(height)}; it should be ${String(piece.sprite.width)}×${String(piece.sprite.height)}.`);
}
