import type Phaser from 'phaser';
import { FURNITURE_DEFS, spriteFor, TURNS, turnsOf, type FurnitureDef, type Turn } from '../../content/furniture';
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
 * A piece that can turn has one more PNG per way it faces, `<id>-<turn>.png`
 * (`bed-left.png`: the bed with its foot to the left), sized to its `turned`
 * sprite.
 */
const SPRITE_URLS = import.meta.glob<string>('./sprites/*.png', { eager: true, query: '?url', import: 'default' });

/** The piece id and the way it faces, from a file name such as `bed.png` or `bed-left.png`. */
function nameFromPath(path: string): { id: string; turn: Turn } {
  const name = path.replace(/^.*\//, '').replace(/\.png$/, '');
  const [id = '', turn = 'down'] = name.split('-');
  return { id, turn: TURNS.find((t) => t === turn) ?? ('?' as Turn) };
}

const fileOf = (id: string, turn: Turn): string => `./sprites/${turn === 'down' ? id : `${id}-${turn}`}.png`;

/** Queues the shell and every sprite file that matches a piece of furniture. Call from a scene's `preload`. */
export function loadRoomSprites(scene: Phaser.Scene): void {
  scene.load.image(TEXTURE_KEYS.roomShell, SHELL_URL);
  for (const [path, url] of Object.entries(SPRITE_URLS)) {
    const { id, turn } = nameFromPath(path);
    const piece = FURNITURE_DEFS.find((f) => f.id === id);
    if (piece === undefined || !turnsOf(piece).includes(turn)) {
      console.warn(`Room sprite "${path}" does not match any furniture id and way it faces; it is ignored.`);
      continue;
    }
    scene.load.image(TEXTURE_KEYS.furniture(piece.id, turn), url);
  }
}

/** Warns about loaded sprites whose size differs from their piece's sprite rectangle (they would sit in the wrong place). */
export function checkRoomSprites(scene: Phaser.Scene): void {
  for (const piece of FURNITURE_DEFS) {
    for (const turn of turnsOf(piece)) {
      if (!(fileOf(piece.id, turn) in SPRITE_URLS)) continue;
      const frame = scene.textures.getFrame(TEXTURE_KEYS.furniture(piece.id, turn));
      const want = spriteFor(piece, turn);
      if (frame.width !== want.width || frame.height !== want.height) warnSize(piece, turn, frame.width, frame.height);
    }
  }
}

function warnSize(piece: FurnitureDef, turn: Turn, width: number, height: number): void {
  const want = spriteFor(piece, turn);
  console.warn(`Room sprite "${fileOf(piece.id, turn)}" is ${String(width)}×${String(height)}; it should be ${String(want.width)}×${String(want.height)}.`);
}
