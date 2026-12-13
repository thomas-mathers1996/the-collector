import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Development only: when a room sprite PNG is saved (from Aseprite or
 * `npm run art:import`), tell the running game to swap that texture in place
 * instead of reloading the page (src/game/dev/spriteHotReload.ts).
 */
function roomSpriteHotReload(): Plugin {
  const spriteFile = /[\\/]src[\\/]game[\\/]room[\\/]sprites[\\/][^\\/]+\.png$/;
  return {
    name: 'room-sprite-hot-reload',
    apply: 'serve',
    handleHotUpdate({ file, server }) {
      if (!spriteFile.test(file)) return undefined;
      server.ws.send({ type: 'custom', event: 'room-sprite-changed', data: { file: path.basename(file) } });
      return [];
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [roomSpriteHotReload()],
  server: {
    port: 5173,
  },
  build: {
    target: 'es2022',
    // Phaser alone is roughly 1.2 MB minified, so the default 500 kB warning
    // would fire on every build without telling us anything new.
    chunkSizeWarningLimit: 2000,
  },
});
