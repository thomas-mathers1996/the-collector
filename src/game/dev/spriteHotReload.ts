import type Phaser from 'phaser';
import { TEXTURE_KEYS } from '../scenes/keys';

/**
 * Development only (art/README.md): when a PNG in `src/game/room/sprites/` is
 * saved, the dev server sends `room-sprite-changed` (vite.config.ts). The
 * texture loaded from that file (`<id>.png` or a turned view `<id>-<turn>.png`,
 * key `furniture-<file name>`, as `roomSprites.ts` loads it) is reloaded under
 * the same key, and the active scenes that show it restart, so the new art
 * appears in a second without a page reload. A brand-new file makes Vite
 * reload the page instead, which loads it.
 */
export function enableSpriteHotReload(game: Phaser.Game): void {
  if (!import.meta.hot) return;
  import.meta.hot.on('room-sprite-changed', (data: { file: string }) => {
    reloadSprite(game, data.file);
  });
}

function usesTexture(objects: readonly Phaser.GameObjects.GameObject[], key: string): boolean {
  return objects.some((object) => {
    const texture = (object as { texture?: Phaser.Textures.Texture }).texture;
    if (texture?.key === key) return true;
    const children = (object as { list?: Phaser.GameObjects.GameObject[] }).list;
    return Array.isArray(children) && usesTexture(children, key);
  });
}

function reloadSprite(game: Phaser.Game, file: string): void {
  const key = TEXTURE_KEYS.furniture(file.replace(/\.png$/, ''));
  const loaderScene = game.scene.getScenes(true)[0];
  if (!game.textures.exists(key) || loaderScene === undefined) {
    console.info(`[sprite reload] ${file} is not loaded (no texture "${key}"); reload the page.`);
    return;
  }
  const temp = `${key}#reload`;
  const before = game.textures.getFrame(key);
  loaderScene.load.image(temp, `${import.meta.env.BASE_URL}src/game/room/sprites/${file}?t=${String(Date.now())}`);
  loaderScene.load.once(`filecomplete-image-${temp}`, () => {
    const scenes = game.scene.getScenes(true).filter((scene) => usesTexture(scene.children.list, key));
    game.textures.remove(key);
    game.textures.renameTexture(temp, key);
    const after = game.textures.getFrame(key);
    if (after.width !== before.width || after.height !== before.height) {
      console.warn(`[sprite reload] ${file} is now ${String(after.width)}×${String(after.height)} (was ${String(before.width)}×${String(before.height)}); check its def in src/content/furniture.ts.`);
    }
    for (const scene of scenes) scene.scene.restart();
    console.info(`[sprite reload] ${file}${scenes.length > 0 ? `: restarted ${scenes.map((s) => s.scene.key).join(', ')}` : ''}`);
  });
  loaderScene.load.start();
}
