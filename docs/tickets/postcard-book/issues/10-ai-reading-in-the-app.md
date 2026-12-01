# 10 AI reading in the app

Status: open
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
