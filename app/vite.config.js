import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Everything (three.js and the papercraft kit) is bundled from local files,
// so the app never loads code from a CDN (spec R30).
export default defineConfig({
  build: {
    outDir: 'dist',
    // three.js is large; it lives in its own chunk that only loads when needed.
    chunkSizeWarningLimit: 900,
    // Two pages: the app, and the 3D scene of one Moment (scene.html), which runs inside the app in a frame so the
    // 3D world and its listeners go away completely when the scene is closed.
    rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html'), scene: resolve(import.meta.dirname, 'scene.html') } },
  },
});
