# 09 AI server function

Status: done (first build, commits ea601c5 and 02d792c)
Blocked by: 01
Requirements: R18, R24

## What to build
- A Vercel function in `api/` that takes one fragment (text, or a shrunk image as base64, plus its type) and calls Claude Opus 5.5 (`claude-opus-5-5`, low effort) with the official Anthropic SDK and structured output, returning: mood, warmth, energy, the **Conditions** it finds, a short description (images), and any place or date written on an object.
- The key is read from the `ANTHROPIC_API_KEY` environment variable set in Vercel; never in the code or the repo.
- Reject anything that is not a text or image fragment (sounds and Replies must never arrive). Return clear errors; the app treats any error as "not read yet".

## Done when
- [ ] Locally, with the key in an untracked `.env`, one text and one image request return valid structured settings.
- [ ] A request with no key, or a sound, returns an error without crashing.
- [ ] The student has written steps for pasting the key into Vercel.

## Out of scope
- Calling it from the app (ticket 10).

## Notes
- Use the claude-api skill for current SDK usage.
- Put the Anthropic SDK in `dependencies`, not `devDependencies`, or the Vercel function cannot find it. The app's `package.json` has `"type": "module"`, so the function uses `export default`.
- Test locally with `vercel dev` (see `app/README.md`, "Running the AI function locally"); `npm run dev` does not run `api/`.
- Never name the key with a `VITE_` prefix.
- If client-side routing adds `rewrites` to `vercel.json`, they must leave `/api/` alone.
