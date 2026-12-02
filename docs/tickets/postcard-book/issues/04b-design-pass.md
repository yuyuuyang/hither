# 04b Design pass: paper, not admin

Status: done (commit 8c9babc), then restyled on light paper by 13-18
Blocked by: 03 (review fixes), 04
Requirements: R8 (the look), R12; worked before 05 so the postcard, Replies and flip reuse these styles

## Why

The first build looks like a settings app: flat cream rectangles on black, three type voices (bold serif, system sans, wide uppercase blue buttons), random cover colours, and browser-default forms. The student called it ugly. Screenshots of the live app before this pass: home, new trip, cover, capture menu, reflection form.

## What to build

Apply the papercraft skill's paper UI rules (`.claude/skills/papercraft/references/paper-ui.md`, sections 1, 5, 6 and 7, and `web-2d.md` section 5) to every screen built so far: home and trip list, new trip, cover, map endpaper, contents, pages, capture menu, the five capture forms, and change place or time. Match the prototypes in `docs/develop/prototypes/` for colour and feel.

- **Paper surfaces:** a cream card with a faint fibre tile, a thin cut edge (dark line, pale lip on the lit side only), a tight contact shadow and a soft cast shadow. Apply by role: sheets and cards, not every block. Square corners everywhere, never rounded.
- **One type voice:** one serif family throughout (Georgia stack, or one Google Fonts serif with a real fallback), small caps with a little letter-spacing for labels, a clear type scale. No system sans for body text. Ink (a dark warm ink and the print blue) instead of black and plain blue; cream instead of white.
- **Buttons press like card:** sentence case, no wide-tracked uppercase; pressed state moves onto the page by its thickness; one primary action per screen, secondary actions as plain inked links.
- **Capture menu:** the five types as small cut-paper cards in a grid, each with a simple 2–3 layer paper icon (no emoji, no text in the icon), name below.
- **Capture forms as writing paper:** text fields as ruled writing lines on a sheet; no resize handle; a quiet inked focus mark instead of the large dashed yellow outline (still clearly visible, 3:1 contrast); place and time folded into one line ("Kyoto · 3:02 pm · Change") that opens the editor; one Save button, Cancel as a link; hints only where needed.
- **Book cover:** choose from a small set of 6–8 bookcloth colours (deep indigo, oxblood, forest, ochre, slate, plum…) picked deterministically per trip, with a printed title label instead of the green stripe. Ticket 10 may later tint it from AI palettes.
- **Empty and spacing:** fill dead space with purpose (the trip list as a shelf of book spines or a stack of postcards; generous but even margins); use layout gap, not ad-hoc margins.
- Keep every accessibility rule already in place: real buttons and labelled inputs, 44 px targets, visible focus, text contrast 4.5:1, reduced motion respected.

## Done when

- [ ] Screenshots at 390×844 of every screen listed above, before and after, saved in `docs/develop/design-pass/`.
- [ ] No `border-radius` other than 0 on any card, sheet, button or field; no `#000`, `#fff`, `black` or `white` in the CSS (ink and cream instead).
- [ ] One serif family for all text; no uppercase letter-spaced buttons.
- [ ] Capture of each type still takes the same number of taps or fewer.
- [ ] All existing tests pass; the build passes.
- [ ] The ux-critic agent has reviewed the screenshots and code, and its top issues are fixed or listed.

## Out of scope

- The postcard itself, Replies, 3D, flip, AI (tickets 05–10).
- New features or flows.

## Notes

- Use the paper-ui recipes (`--cut`, `--contact`, `--cast`, `--edge`, fibre tile, `.btn` press) as the base tokens, with this project's palette.
- The student's taste so far: square corners only; artistic and emotional rather than utilitarian; it must always read as paper and postcards.
