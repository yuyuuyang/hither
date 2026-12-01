# 15 A kept fragment joins its postcard

Status: built, waiting for review (2026-12-01, not committed)
Blocked by: 13, 14
Requirements: decided 2026-12-01 (proposal accepted)
Built from: the prototype's `joinMoment` and `flyTo`

## What to build

After saving, the route opens at the fragment's Moment: the fragment, as its piece (photo print, quote slip, sense tag, ruled note, sound leaf), flies onto that Moment's postcard, the card gives a small bump, and "Joins No. 03, Fushimi Inari" (or "Starts No. 08") is announced. The piece lands grey and colours up, standing in for the AI reading arriving. Pieces already kept show small on the card. About 1.5 s, never blocks; reduced motion: no flight, the piece is simply there.

## Done when

- [ ] Saving any of the five types returns to the route and plays the landing on the right card.
- [ ] The message is announced to screen readers.
- [ ] Reduced motion skips the flight.

## Comments

- 2026-12-01 (overnight build): `landKept()` in `route.js`, handoff `takeKept()` in `capture.js`. Checked for a reflection, a quote and a sense note; photo and sound not yet tried in the browser.
