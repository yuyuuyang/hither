# 14 Record a moment: fan and the "Joins" line

Status: built, waiting for review (2026-12-01, not committed)
Blocked by: 13
Requirements: R1-R5; decided 2026-12-01 (joins line with Change amends R5)
Built from: the prototype's fan (`openFan`, `choose`) and sheet

## What to build

- "Record a moment" on the route fans out five cut-paper cards (photo, sound, their words, a thought, a sense). Choosing one opens that type's existing capture form. Close, the veil or Escape folds the fan back.
- Every capture form shows where the fragment will go before saving: "Joins No. 03, Fushimi Inari · Change" or "Starts No. 08, a new moment". The app's guess (same place within about an hour) is chosen; Change offers the latest moments and "Start a new moment here". The guess updates when place or time changes.
- A fragment whose moment the person chose stays in that moment when its place or time is later edited.

## Done when

- [ ] The fan opens and closes from the route, with keyboard and screen reader support; capture still takes the same number of taps.
- [ ] The joins line shows the guess; Change picks another moment or a new one, and the saved fragment lands there.
- [ ] Unit tests cover the chosen-moment save (join chosen, start new).
- [ ] Existing tests pass; the build passes.

## Comments

- 2026-12-01 (overnight build): fan in `route.js`; joins line `joinsLine()` in `capture.js`; `choice` option in `store/save.js` with 3 new tests (86 pass). Checked in the browser: guess shown ("Joins No. 01 …"), Change → "Start a new moment here" saved a new moment. The old chooser screen (`#/trip/<id>/capture`) still exists but nothing links to it.
- 2026-12-01: the capture screens redesigned after the journal prototype's sheet (student's request): a cream sheet with a perforated top edge rises over the trip's hills, only as tall as its content (the student asked for it shorter); a stamp with the place in small capitals and the weekday and time; the question as the heading ('What did they say?'); ruled writing lines, sense tags, a photo frame with corner marks; the joins line; 'Not now' and 'Keep it'. The capture logic is unchanged.
- 2026-12-01: as in the prototype (the student: 'what we created in the demo is exactly what I want'), choosing a card in the fan no longer opens a new page: the chosen card lifts and fades and the writing sheet rises over the route on the same screen; 'Not now', Escape or the trip behind closes it; 'Keep it' saves, closes and the route plays the landing. The recorder and the place finder are stopped when the sheet closes. The page address (#/trip/<id>/capture/<type>) still works for a direct link.
