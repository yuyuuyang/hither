# 07 The 3D front

Status: replaced (2026-12-01) by 17: the 3D scene in the route's look
Blocked by: 05
Requirements: R9, R10, R30

## What to build
Build on the 3D prototype (`docs/develop/prototypes/postcard-3d/scene.js` and `harness.js`, the papercraft harness) but generate the scene from the moment's fragments only:
- Image (scene): a printed photo card; image (object): the photo cut to an object-like silhouette (a ticket, a torn square, a petal shape); quote: a cream slip with the words and initials; **Sense note**: a tag; sound: a leaf whose veins come from the recording's loudness (about 24 values, read once at save); reflection: printed on the floor.
- The floor's colour, pattern and light: from AI settings when present (ticket 10), otherwise on-device fallback (photo hues, time of day).
- At rest the scene lies flat inside the framed picture. Tap the picture: the window grows to the screen and the pieces pop up. Tap again: they fold flat, nearest first, and the view steps back out.
- Only one card's scene exists at a time; dispose it when the card closes. No WebGL, or reduced motion on: use the flat 2D front from ticket 05.

## Done when
- [ ] Moments with 1, 3 and 6 fragments each pop up with every piece standing on the floor (no floating pieces: each standing card is one connected outline).
- [ ] Going in and stepping out work repeatedly without growing memory (open and close 10 cards, check the memory panel).
- [ ] With reduced motion on, the 2D front shows instead.

## Out of scope
- Setting pieces chosen by AI (later list). The flip (ticket 08).

## Notes
- The papercraft kit drops parts of a card outline that do not touch; build every piece as one connected shape.
