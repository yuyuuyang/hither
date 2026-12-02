# 01 Set up and deploy

Status: done (first build, commits ea601c5 and 02d792c)
Blocked by: none
Requirements: Build section, R12, R30

## What to build
- A Vite project with plain JavaScript (no framework) at the repo root, in `app/` or similar.
- three.js r187 installed from npm and bundled; the papercraft kit copied from `.claude/skills/papercraft/assets/lib/` into the app's source (keep its MIT licence file). No CDN imports.
- `git init`, a `.gitignore` that excludes `node_modules`, build output and any `.env` file.
- A Vercel project config so `npm run build` output deploys as a static site, with an `api/` folder ready for ticket 09.
- A phone-sized placeholder page: the app's name and "Start a trip" (not wired yet), in the postcard palette from the prototype.

## Done when
- [ ] `npm run dev` serves the page; `npm run build` succeeds with no CDN URLs in the output.
- [ ] The page renders at 390×844 with no horizontal scroll.
- [ ] A short `README` in the app folder says how to run, build and deploy.

## Out of scope
- Deploying to Vercel itself (needs the student's account; give them the steps).
- Any data, capture or card code.

## Notes
- Do not commit or push; the student decides.
