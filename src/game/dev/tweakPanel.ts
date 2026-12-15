import type Phaser from 'phaser';
import { Pane, type FolderApi } from 'tweakpane';
import { furnitureDef, type FurnitureDef, type FurnitureId } from '../../content/furniture';
import { getProfile, setProfile } from '../profileStore';
import { currentRoom } from '../room/roomState';
import { SCENE_KEYS, TEXTURE_KEYS } from '../scenes/keys';

/**
 * Development only (art/README.md): a slider panel over the game, opened with
 * F2, to try changes to the room without asking Claude each time.
 *
 * - Piece: nudge a piece's sprite offset and its lights; the room redraws at once.
 * - Colour test: shift a piece's hue, saturation and brightness to try colourways.
 * - Copy changes: a plain-text list of what you changed, to paste to Claude
 *   (who writes it into `src/content/furniture.ts`). Nothing is saved by the
 *   panel itself; a page reload undoes everything.
 *
 * Lighting strength, radius and colour sliders come once the room's lighting
 * numbers are data (after the room branch is merged).
 */

const ROOM_SCENES: readonly string[] = [SCENE_KEYS.room, SCENE_KEYS.decorate, SCENE_KEYS.title];

interface Original {
  readonly sprite: { dx: number; dy: number };
  readonly lights: readonly { x: number; y: number }[];
}

interface ColourTest {
  hue: number;
  saturate: number;
  brightness: number;
}

export function enableTweakPanel(game: Phaser.Game): void {
  let pane: Pane | null = null;
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'F2') return;
    event.preventDefault();
    if (pane === null) {
      pane = buildPane(game);
    } else {
      pane.dispose();
      pane = null;
    }
  });
}

function buildPane(game: Phaser.Game): Pane {
  const originals = new Map<FurnitureId, Original>();
  const colourImages = new Map<string, CanvasImageSource>();
  const colours = new Map<FurnitureId, ColourTest>();

  const pane = new Pane({ title: 'Tweak (F2 to close)' });
  pane.element.parentElement?.style.setProperty('z-index', '20');
  pane.element.parentElement?.style.setProperty('width', '300px');

  const ids = [...new Set(currentRoom().pieces.map((p) => p.id))].sort();
  const state = { piece: ids[0] ?? 'bed' };
  const pieceList = pane.addBinding(state, 'piece', { label: 'Piece', options: Object.fromEntries(ids.map((id) => [id, id])) });
  let folder: FolderApi | null = null;

  const redraw = (): void => {
    // A new layout object makes the room resolve again with the changed defs.
    const profile = getProfile();
    setProfile({ ...profile, room: { ...profile.room } });
    // Light textures are cached by arrangement, so drop them to redraw lights.
    for (const key of game.textures.getTextureKeys()) if (key.startsWith(`${TEXTURE_KEYS.roomBase}:`)) game.textures.remove(key);
    for (const scene of game.scene.getScenes(true)) if (ROOM_SCENES.includes(scene.scene.key)) scene.scene.restart();
  };

  const remember = (def: FurnitureDef): FurnitureDef => {
    if (!originals.has(def.id)) {
      originals.set(def.id, {
        sprite: { dx: def.sprite.dx, dy: def.sprite.dy },
        lights: (def.lights ?? []).map((l) => ('x' in l ? { x: l.x, y: l.y } : { x: 0, y: 0 })),
      });
    }
    return def;
  };

  const showPiece = (id: FurnitureId): void => {
    folder?.dispose();
    const def = remember(furnitureDef(id));
    folder = pane.addFolder({ title: `${def.name} (${def.id})` });
    folder.addBinding(def.sprite, 'dx', { label: 'sprite x', step: 1, min: -32, max: 32 }).on('change', redraw);
    folder.addBinding(def.sprite, 'dy', { label: 'sprite y', step: 1, min: -64, max: 32 }).on('change', redraw);
    (def.lights ?? []).forEach((light, i) => {
      if (!('x' in light)) return;
      const box = { at: { x: light.x, y: light.y } };
      folder?.addBinding(box, 'at', { label: `${light.kind} ${String(i + 1)}`, x: { step: 1 }, y: { step: 1, inverted: false } }).on('change', () => {
        light.x = box.at.x;
        light.y = box.at.y;
        redraw();
      });
    });
    const colour = colours.get(id) ?? { hue: 0, saturate: 1, brightness: 1 };
    colours.set(id, colour);
    const colourFolder = folder.addFolder({ title: 'Colour test', expanded: false });
    const recolour = (): void => {
      applyColour(game, TEXTURE_KEYS.furniture(id), colour, colourImages);
      redraw();
    };
    colourFolder.addBinding(colour, 'hue', { min: -180, max: 180, step: 5 }).on('change', recolour);
    colourFolder.addBinding(colour, 'saturate', { min: 0, max: 2, step: 0.05 }).on('change', recolour);
    colourFolder.addBinding(colour, 'brightness', { min: 0.5, max: 1.5, step: 0.05 }).on('change', recolour);
  };

  pieceList.on('change', (e) => {
    showPiece(e.value);
  });
  showPiece(state.piece);

  pane.addButton({ title: 'Copy changes' }).on('click', () => {
    const text = changesText(originals, colours);
    void navigator.clipboard.writeText(text);
    console.info(`[tweak] copied:\n${text}`);
  });
  pane.addButton({ title: 'Reset all' }).on('click', () => {
    for (const [id, original] of originals) {
      const def = furnitureDef(id);
      def.sprite.dx = original.sprite.dx;
      def.sprite.dy = original.sprite.dy;
      (def.lights ?? []).forEach((light, i) => {
        const o = original.lights[i];
        if ('x' in light && o !== undefined) {
          light.x = o.x;
          light.y = o.y;
        }
      });
    }
    for (const [id, colour] of colours) {
      Object.assign(colour, { hue: 0, saturate: 1, brightness: 1 });
      applyColour(game, TEXTURE_KEYS.furniture(id), colour, colourImages);
    }
    pane.refresh();
    showPiece(state.piece);
    redraw();
  });
  return pane;
}

/** Redraws a texture from its original image through a CSS colour filter (a test only: pixel colours shift, they are not snapped to the palette). */
function applyColour(game: Phaser.Game, key: string, colour: ColourTest, originals: Map<string, CanvasImageSource>): void {
  if (!game.textures.exists(key)) return;
  const texture = game.textures.get(key);
  const source = originals.get(key) ?? (texture.getSourceImage() as CanvasImageSource);
  originals.set(key, source);
  const { width, height } = texture.getSourceImage() as { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;
  ctx.filter = `hue-rotate(${String(colour.hue)}deg) saturate(${String(colour.saturate)}) brightness(${String(colour.brightness)})`;
  ctx.drawImage(source, 0, 0);
  game.textures.remove(key);
  game.textures.addCanvas(key, canvas);
}

function changesText(originals: ReadonlyMap<FurnitureId, Original>, colours: ReadonlyMap<FurnitureId, ColourTest>): string {
  const lines: string[] = [];
  for (const [id, original] of originals) {
    const def = furnitureDef(id);
    if (def.sprite.dx !== original.sprite.dx || def.sprite.dy !== original.sprite.dy) {
      lines.push(`${id}: sprite offset (${String(original.sprite.dx)}, ${String(original.sprite.dy)}) -> (${String(def.sprite.dx)}, ${String(def.sprite.dy)})`);
    }
    (def.lights ?? []).forEach((light, i) => {
      const o = original.lights[i];
      if ('x' in light && o !== undefined && (light.x !== o.x || light.y !== o.y)) {
        lines.push(`${id}: ${light.kind} light ${String(i + 1)} (${String(o.x)}, ${String(o.y)}) -> (${String(light.x)}, ${String(light.y)})`);
      }
    });
  }
  for (const [id, c] of colours) {
    if (c.hue !== 0 || c.saturate !== 1 || c.brightness !== 1) {
      lines.push(`${id}: colour test hue ${String(c.hue)}°, saturation ${String(c.saturate)}, brightness ${String(c.brightness)} (redraw the art in these colours)`);
    }
  }
  return lines.length > 0 ? `Tweak panel changes:\n${lines.join('\n')}` : 'Tweak panel: no changes.';
}
