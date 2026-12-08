import type Phaser from 'phaser';
import { anchorOf, FURNITURE_DEFS, spriteFor, turnsOf } from '../../content/furniture';
import { ROOM, type Facing, type FurnitureId, type Point } from '../../world';
import { TEXTURE_KEYS } from '../scenes/keys';
import { box, draw, ellipse, pick, rect, rows, shade, type Graphics } from './paint';
import { ROOM_PALETTE } from './palette';

/**
 * The bedroom's code-drawn textures, at room-pixel size and shown at ×3 with
 * nearest-neighbour scaling (STYLE_GUIDE.md §4, docs/ROOM_ART_PLAN.md).
 *
 * The room is an **empty shell** (Tom's empty-room image as pixel art,
 * `npm run art:shell`, loaded at boot) with every piece of furniture and
 * decor on top as its own sprite, so the room can be decorated. Most pieces
 * are PNGs in `src/game/room/sprites/` (`roomSprites.ts`); this file draws
 * the rest (the window, rug, doormat and floor cushion), a plain fallback
 * block for a piece whose PNG is missing, the placeholder player and the
 * room's small textures. Light and shade are in `lighting.ts`.
 */

const P = ROOM_PALETTE;
/** Walk cycle frames: 0 standing, 1 and 2 stepping. */
export const PLAYER_FRAMES = [0, 1, 2] as const;
export const PLAYER_SIZE = { width: 24, height: 40 } as const;

/** A small down arrow: ink outline (o) around coin gold (f). */
export const ARROW_ROWS = ['ooooooooo', 'offfffffo', '.offfffo.', '..offfo..', '...ofo...', '....o....'] as const;


/** Room pixels: the window's glass where it hangs (its `glass` anchor); dust drifts in its light (roomTouches). */
export function windowGlassAt(sprite: Point): { x: number; y: number; width: number; height: number } {
  const glass = anchorOf('window', 'glass');
  return { x: sprite.x + glass.x, y: sprite.y + glass.y, width: glass.width, height: glass.height };
}

/** Sprite pixels on the box shelf (the display cabinet): where RoomScene draws the favourites, three per shelf. */
export const CABINET_CARDS = { width: 6, height: 8, left: 5, step: 11, top: 21, shelfStep: 10, perShelf: 3 } as const;

/** How far the shell image reaches outside the room on each side, in room pixels: the frame, deeper at the bottom for the doorway. */
export const SHELL_INSET = { left: 6, top: 8, right: 6, bottom: 11 } as const;

export function makeRoomTextures(scene: Phaser.Scene): void {
  for (const def of FURNITURE_DEFS) {
    for (const turn of turnsOf(def)) {
      // Turned views are only ever PNGs; a missing one shows as a plain block.
      const { width, height } = spriteFor(def, turn);
      draw(scene, TEXTURE_KEYS.furniture(def.id, turn), width, height, (g) => {
        if (turn === 'down') paintFurniture(g, def.id, width, height);
        else block(g, 0, 0, width, height, Math.max(2, Math.round(height * 0.6)), P.wood);
      });
    }
  }
  for (const facing of ['down', 'up', 'left', 'right'] as const) {
    for (const frame of PLAYER_FRAMES) {
      draw(scene, TEXTURE_KEYS.player(facing, frame), PLAYER_SIZE.width, PLAYER_SIZE.height, (g) => {
        paintPlayer(g, facing, frame);
      });
    }
  }
  // The arrow that bobs over the piece the player faces.
  draw(scene, TEXTURE_KEYS.roomArrow, ARROW_ROWS[0].length, ARROW_ROWS.length, (g) => {
    rows(g, 0, 0, ARROW_ROWS, { o: P.ink, f: P.coin });
  });
  draw(scene, TEXTURE_KEYS.shadow, 16, 5, (g) => {
    ellipse(g, 8, 2, 8, 2, P.ink, 0.3);
    ellipse(g, 8, 2, 5, 2, P.ink, 0.1);
  });
}


/**
 * The shell (Tom's empty room, `room-shell.png`) with its frame, behind a
 * room drawn at `origin` and `scale`, over a soft shadow. The room's own
 * texture (lights and shadows) goes on top of it.
 */
export function drawRoomFrame(scene: Phaser.Scene, origin: Point, scale: number, depth: number): Phaser.GameObjects.Container {
  const left = origin.x - SHELL_INSET.left * scale;
  const top = origin.y - SHELL_INSET.top * scale;
  const width = (ROOM.width + SHELL_INSET.left + SHELL_INSET.right) * scale;
  const height = (ROOM.height + SHELL_INSET.top + SHELL_INSET.bottom) * scale;
  const shadow = scene.add.rectangle(left + 2 * scale, top + 3 * scale, width, height, 0x000000, 0.3).setOrigin(0, 0);
  const shell = scene.add.image(left, top, TEXTURE_KEYS.roomShell).setOrigin(0, 0).setScale(scale);
  return scene.add.container(0, 0, [shadow, shell]).setDepth(depth);
}

/**
 * The window on the back wall, after Tom's window image: a wooden frame with
 * a deep top rail and sill, two panes of dusk sky (deep purple fading to
 * pink and orange at the horizon) over a purple mountain range.
 */
function paintWindow(g: Graphics, w: number, h: number): void {
  const sky = [0x594992, 0x5d468c, 0x6b478c, 0x8a4e87, 0xad5480, 0xce5d6c, 0xe86c57] as const;
  const glass = { top: 6, height: 12 };
  for (const [x0, x1] of [[5, 19], [22, 35]] as const) {
    for (let i = 0; i < glass.height; i++) rect(g, x0, glass.top + i, x1 - x0, 1, pick(sky, i, P.skyMid));
    // Mountains: two ridges, the far one lighter.
    for (let x = x0; x < x1; x++) {
      const far = 5 + Math.round(1.6 * Math.sin(x * 0.55) + Math.sin(x * 0.23 + 1));
      const near = 3 + Math.round(1.2 * Math.sin(x * 0.4 + 2) + 0.8 * Math.sin(x * 0.9));
      rect(g, x, glass.top + glass.height - far, 1, far, 0x674189);
      rect(g, x, glass.top + glass.height - near, 1, near, 0x503c6c);
    }
    rect(g, x0 + 1, glass.top + 1, 1, 1, P.highlight, 0.8);
  }
  // Glints of sun on the ridges.
  rect(g, 16, glass.top + 7, 3, 1, 0xfdbc51);
  rect(g, 22, glass.top + 7, 3, 1, 0xfdbc51);
  // Frame: posts, the mullion, the top rail and the sill, each with a lit lip.
  for (const [x, width] of [[1, 4], [19, 3], [35, 4]] as const) {
    rect(g, x, 4, width, h - 9, 0x893e21);
    rect(g, x, 4, 1, h - 9, 0xbb571f);
  }
  rect(g, 4, glass.top - 1, w - 8, 1, 0x0d0503, 0.6);
  for (const [y, height] of [[0, 5], [h - 6, 5]] as const) {
    box(g, 0, y, w, height, 0x893e21, P.ink);
    rect(g, 1, y + 1, w - 2, 1, 0xdf7221);
    rect(g, 1, y + height - 2, w - 2, 1, 0x6c2f1f);
  }
}

/** The pieces drawn in code; every other piece is a PNG (roomSprites.ts). */
const CODE_ART: Partial<Record<FurnitureId, (g: Graphics, w: number, h: number) => void>> = {
  window: paintWindow,
  rug: paintRug,
  doormat: paintDoormat,
  cushion: paintCushion,
};

function paintFurniture(g: Graphics, id: FurnitureId, w: number, h: number): void {
  const paint = CODE_ART[id];
  // A plain block only shows if a piece's PNG is missing.
  if (paint === undefined) block(g, 0, 0, w, h, Math.max(2, Math.round(h * 0.6)), P.wood);
  else paint(g, w, h);
}

/** A block seen from above at an angle: a flat top in `color` and a darker front face, outlined in ink. */
function block(g: Graphics, x: number, y: number, w: number, h: number, top: number, color: number): void {
  box(g, x, y, w, h, shade(color, 0.78));
  rect(g, x + 1, y + 1, w - 2, top - 1, color);
  rect(g, x + 1, y + top, w - 2, 1, P.ink, 0.35);
}

/** The floor cushion: olive with a button in the middle. */
function paintCushion(g: Graphics, w: number, h: number): void {
  box(g, 0, 0, w, h, P.olive, P.oliveDark);
  rect(g, 2, 2, w - 4, h - 4, P.oliveLight, 0.5);
  rect(g, w / 2 - 1, h / 2 - 1, 2, 2, P.oliveDark);
}

// Flat floor pieces: finished art.

/** The central rug (Tom's target image): an olive-brown border with tan diamond motifs and a tan line around a woven tan middle, with fringes. */
function paintRug(g: Graphics, w: number, h: number): void {
  for (let y = 0; y < h; y += 2) {
    rect(g, 0, y, 2, 1, P.rugTanLight);
    rect(g, 0, y + 1, 1, 1, P.rugTanShade);
    rect(g, w - 2, y, 2, 1, P.rugTanLight);
    rect(g, w - 1, y + 1, 1, 1, P.rugTanShade);
  }
  box(g, 2, 0, w - 4, h, P.rugBorder, P.rugBorderDark);
  rect(g, 3, 1, w - 6, 1, P.rugBorderLight);
  rect(g, 7, 5, w - 14, h - 10, P.rugTan);
  rect(g, 8, 6, w - 16, h - 12, P.rugBorder);
  rect(g, 10, 8, w - 20, h - 16, P.rugBorderDark);
  rect(g, 11, 9, w - 22, h - 18, P.rugTan);
  for (let y = 10; y < h - 10; y++) {
    for (let x = 12 + (y % 2); x < w - 12; x += 2) rect(g, x, y, 1, 1, y % 4 < 2 ? P.rugTanShade : P.rugTanLight, 0.6);
  }
  const diamond = ['..l..', '.lll.', 'lllll', '.lll.', '..l..'];
  for (const dx of [w / 2 - 2, w / 2 - 12, w / 2 + 8]) {
    rows(g, Math.round(dx), 1, diamond.slice(1, 4), { l: P.rugTan });
    rows(g, Math.round(dx), h - 4, diamond.slice(1, 4), { l: P.rugTan });
  }
  for (const dy of [h / 2 - 2, h / 2 - 12, h / 2 + 8]) {
    rows(g, 3, Math.round(dy), diamond.slice(0, 5).map((r) => r.slice(1, 4)), { l: P.rugTan });
    rows(g, w - 6, Math.round(dy), diamond.slice(0, 5).map((r) => r.slice(1, 4)), { l: P.rugTan });
  }
  for (const [cx, cy] of [[4, 2], [w - 7, 2], [4, h - 5], [w - 7, h - 5]] as const) rows(g, cx, cy, ['.l.', 'lll', '.l.'], { l: P.rugTanLight });
}

/** The doormat inside the doorway: olive-brown with a row of gold diamonds, like the rug. */
function paintDoormat(g: Graphics, w: number, h: number): void {
  box(g, 0, 0, w, h, P.rugBorder, P.rugBorderDark);
  rect(g, 1, 1, w - 2, 1, P.rugBorderLight);
  rect(g, 2, 2, w - 4, h - 4, P.rugTanShade);
  rect(g, 3, 3, w - 6, h - 6, P.rugBorder);
  rows(g, Math.floor(w / 2) - 8, Math.floor(h / 2) - 1, ['.l...l...l.', 'lll.lll.lll', '.l...l...l.'], { l: P.coin });
}

/**
 * The player at 24×40 (STYLE_GUIDE.md §5): a chibi collector in a blue
 * hoodie, big head, four facings and a two-step walk. A placeholder until
 * the hand-drawn sprite exists.
 */
function paintPlayer(g: Graphics, facing: Facing, frame: number): void {
  const step = frame === 0 ? 0 : frame === 1 ? 1 : -1;
  const side = facing === 'left' || facing === 'right';
  // Legs and shoes, moving with the step.
  const leftLift = Math.max(0, -step);
  const rightLift = Math.max(0, step);
  rect(g, 7, 31, 4, 6 - leftLift, P.trousers);
  rect(g, 13, 31, 4, 6 - rightLift, P.trousers);
  rect(g, 6, 37 - leftLift, 6, 3, P.ink);
  rect(g, 12, 37 - rightLift, 6, 3, P.ink);
  rect(g, 7, 37 - leftLift, 3, 1, P.beigeDark);
  rect(g, 13, 37 - rightLift, 3, 1, P.beigeDark);
  // Hoodie with a card pouch.
  rect(g, 4, 19, 16, 14, P.ink);
  rect(g, 5, 20, 14, 12, P.hoodie);
  rect(g, 5, 20, 14, 1, P.hoodieLight);
  rect(g, 5, 30, 14, 2, P.hoodieDark);
  if (facing === 'down') {
    rect(g, 8, 25, 8, 4, P.hoodieDark);
    rect(g, 9, 25, 6, 1, P.hoodie);
    rect(g, 10, 20, 1, 4, P.highlight);
    rect(g, 13, 20, 1, 4, P.highlight);
  }
  if (facing === 'up') rect(g, 7, 20, 10, 4, P.hoodieDark);
  // Arms swing opposite to the legs.
  if (side) {
    const ax = facing === 'left' ? 9 + step : 11 - step;
    rect(g, ax - 1, 21, 6, 10, P.ink);
    rect(g, ax, 22, 4, 8, P.hoodieDark);
    rect(g, ax, 30, 4, 1, P.skin);
  } else {
    rect(g, 2, 21 + step, 3, 9, P.ink);
    rect(g, 19, 21 - step, 3, 9, P.ink);
    rect(g, 3, 22 + step, 2, 7, P.hoodieDark);
    rect(g, 19, 22 - step, 2, 7, P.hoodieDark);
    rect(g, 3, 29 + step, 2, 1, P.skin);
    rect(g, 19, 29 - step, 2, 1, P.skin);
  }
  // Head: outline, skin, hair; eyes show the facing.
  rect(g, 3, 1, 18, 19, P.ink);
  rect(g, 4, 2, 16, 17, P.skin);
  rect(g, 4, 17, 16, 2, P.skinShade);
  rect(g, 4, 2, 16, 5, P.hair);
  rect(g, 7, 3, 6, 1, P.hairLight);
  switch (facing) {
    case 'down':
      rect(g, 4, 7, 3, 5, P.hair);
      rect(g, 17, 7, 3, 5, P.hair);
      rect(g, 8, 7, 3, 1, P.hair);
      rect(g, 7, 11, 2, 4, P.ink);
      rect(g, 15, 11, 2, 4, P.ink);
      rect(g, 7, 11, 1, 1, P.highlight);
      rect(g, 15, 11, 1, 1, P.highlight);
      rect(g, 5, 15, 2, 1, P.blush);
      rect(g, 17, 15, 2, 1, P.blush);
      rect(g, 11, 16, 2, 1, P.skinShade);
      return;
    case 'up':
      rect(g, 4, 2, 16, 16, P.hair);
      rect(g, 7, 4, 8, 1, P.hairLight);
      rect(g, 4, 17, 16, 1, P.hairLight);
      return;
    case 'left':
      rect(g, 11, 2, 9, 14, P.hair);
      rect(g, 13, 4, 5, 1, P.hairLight);
      rect(g, 6, 11, 2, 4, P.ink);
      rect(g, 6, 11, 1, 1, P.highlight);
      rect(g, 5, 15, 2, 1, P.blush);
      return;
    case 'right':
      rect(g, 4, 2, 9, 14, P.hair);
      rect(g, 6, 4, 5, 1, P.hairLight);
      rect(g, 16, 11, 2, 4, P.ink);
      rect(g, 17, 11, 1, 1, P.highlight);
      rect(g, 17, 15, 2, 1, P.blush);
      return;
    default: {
      const unknown: never = facing;
      throw new Error(`Unknown facing ${String(unknown)}`);
    }
  }
}
