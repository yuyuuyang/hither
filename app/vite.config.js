import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';

// Everything (three.js and the papercraft kit) is bundled from local files,
// so the app never loads code from a CDN (spec R30).
// Development only: answer /api/read on the dev server too (on Vercel it is a serverless function), so the AI
// reading can be tried on a phone on the same Wi-Fi. The key is read from app/.env.local on this computer and
// stays on the server side; it is never sent to the page.
const devReadApi = (mode) => ({
  name: 'hither-dev-read-api',
  configureServer(server) {
    const env = loadEnv(mode, process.cwd(), '');
    if (env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY;
    server.middlewares.use('/api/read', async (req, res) => {
      const { default: handler } = await server.ssrLoadModule('/api/read.js');
      return handler(req, res);
    });
  },
});

export default defineConfig(({ mode }) => ({
  plugins: [devReadApi(mode)],
  build: {
    outDir: 'dist',
    // three.js is large; it lives in its own chunk that only loads when needed.
    chunkSizeWarningLimit: 900,
    // Two pages: the app, and the 3D scene of one Moment (scene.html), which runs inside the app in a frame so the
    // 3D world and its listeners go away completely when the scene is closed.
    rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html'), scene: resolve(import.meta.dirname, 'scene.html') } },
  },
}));
