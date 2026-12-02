import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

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
    // Every reading the dev server gets is remembered in app/.reading-cache/ (git-ignored, this computer only), keyed by
    // the exact request and the current api/read.js: the same fragment read again (a fresh test browser, another
    // address, a phone on the Wi-Fi) gets the saved answer at once and costs nothing. Editing api/read.js starts afresh.
    const CACHE = resolve(process.cwd(), '.reading-cache');
    server.middlewares.use('/api/read', async (req, res) => {
      const { default: handler } = await server.ssrLoadModule('/api/read.js');
      if (req.method !== 'POST') return handler(req, res);
      const chunks = []; for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString('utf8');
      const key = createHash('sha256').update(readFileSync(resolve(process.cwd(), 'api/read.js'))).update(raw).digest('hex');
      const file = resolve(CACHE, `${key}.json`);
      if (existsSync(file)) { res.statusCode = 200; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('X-Hither-Cache', 'hit'); return res.end(readFileSync(file)); }
      try { req.body = JSON.parse(raw); } catch { req.body = raw; }
      const end = res.end.bind(res);
      res.end = (body, ...rest) => {   // keep only good answers
        if (res.statusCode === 200 && body) { try { mkdirSync(CACHE, { recursive: true }); writeFileSync(file, body); } catch { /* a cache miss next time */ } }
        return end(body, ...rest);
      };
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
