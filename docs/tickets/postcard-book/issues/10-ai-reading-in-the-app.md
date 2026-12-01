# 10 AI reading in the app

Status: in-progress (2026-12-01: reading, consent, private photos and alt text built; object suggestions and corrections still to do)
Blocked by: 07, 09
Requirements: R18, R19, R20, R21, R22, R23

## What to build
- Before the first send, a plain notice: what is sent (text and shrunk photos), what never is (sounds, Replies, photos marked private), and that nothing is kept off the phone.
- Each text or image fragment is queued and sent when online; the result is saved with the fragment and never recalculated. Until then the card uses on-device fallback settings and updates when the result arrives.
- "Keep this one private" on any image: never sent, on-device colours only.
- A place or date read from an object appears as a suggestion to confirm, never applied silently. The person can correct what the AI read.
- Image descriptions become the images' text alternatives.

## Done when
- [ ] With the network off, capture still works and cards look complete; turning the network on fills in AI results.
- [ ] A private image never appears in the network panel.
- [ ] A ticket-stub photo with a date produces a suggestion that changes the fragment's date only after confirming.

## Out of scope
- AI setting pieces (later list).

## Comments

- 2026-12-01: also read a `setting` (one of mountains, hills, plain, water, town) from photos and words, so each Moment's scene and its stop on the route take the right shape of land; until then `src/model/landform.js` guesses it from the place name and words.
- 2026-12-01 (built): `src/ai/reading.js` reads each waiting text fragment and non-private photo once (only its type, text or a shrunk copy of the photo are sent; never place, time, sounds or Replies), saves `aiResult` on the fragment, and stops quietly offline or on a server error (a refused fragment is tried at most 3 times). Before the first send, a note on the route says what is sent, what never is, and that nothing is kept (R21); 'Not now' keeps everything on the phone. `src/model/look.js` turns the readings into the Moment's palette mood (warmth, then energy; time of day until read), the AI's `setting` shapes the land (added to api/read.js, tolerated if missing), and photo descriptions become text alternatives on the route and in the scene (R23). The Moment's picture is remade when its readings change. Dev: `/api/read` also runs on the Vite dev server (key from app/.env.local, server side only). Checked with the demo trip: 9 fragments read in about 24 s, the route redrew with the new colours and land. Not done yet: a place or date read from an object shown as a suggestion to confirm (R22), correcting what the AI read, using the AI palette colours directly (only the mood is used).
