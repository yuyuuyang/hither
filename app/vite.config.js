import { defineConfig } from 'vite';

// Everything (three.js and the papercraft kit) is bundled from local files,
// so the app never loads code from a CDN (spec R30).
export default defineConfig({
  build: {
    outDir: 'dist',
    // three.js is large; it lives in its own chunk that only loads when needed.
    chunkSizeWarningLimit: 900,
  },
});
