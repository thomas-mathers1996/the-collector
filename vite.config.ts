import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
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
