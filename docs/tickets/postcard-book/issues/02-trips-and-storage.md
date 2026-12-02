# 02 Trips and storage on the phone

Status: done (first build, commits ea601c5 and 02d792c)
Blocked by: 01
Requirements: R5, R13, R15

## What to build
- On-device storage (IndexedDB) for **Trips**, **Fragments** (with type, content or file blob, place, time, scene/object flag, private flag), AI results (empty for now), and **Replies**.
- Automatic grouping of a trip's fragments into **Moments**: same place (working value about 150 m) and within about an hour; the same place on another day is a separate moment. Keep the two values as named constants.
- A trip list screen and a "Start a new trip" step (a name, e.g. "Japan").
- Make the app addable to the home screen (R12, ADR-0003): `public/manifest.webmanifest` with `display: standalone`, `background_color` and `theme_color` `#1b1a1e`, 192 px and 512 px PNG icons (square corners), and `<link rel="manifest">` in `index.html`.

## Done when
- [ ] A trip can be created, appears in the list, and survives a page reload.
- [ ] A unit test shows grouping: three fragments 10 minutes apart at one spot form one moment; one at the same spot the next day forms another; one 2 km away forms another.
- [ ] Chrome's Application panel shows a valid manifest with both icons.
- [ ] Storage failures (private window, blocked storage) show a plain message instead of breaking the page.

## Out of scope
- Capture screens, the book, cards, AI.
