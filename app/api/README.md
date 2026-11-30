# api/

Server functions for Hither, run by Vercel (not by `npm run dev`).
Vercel turns each `.js` file in this folder into an endpoint.

- `read.js` becomes `POST /api/read`: it sends one text or image Fragment to
  Claude Opus 5.5 and returns the card's visual settings. With
  `{ "type": "place", "name": "..." }` it instead returns the rough map point
  of a place name (only the name is sent; spec R22). See "Running the AI
  function locally" in `../README.md` for what it accepts and returns.

The Anthropic key is read from the `ANTHROPIC_API_KEY` environment variable
(Vercel's settings, or `app/.env.local` for `vercel dev`). It must never be
written into any file here.
