# 05 The postcard at rest

Status: replaced (2026-12-01) by 13 and 17: postcards pinned on the route, the postcard lying in the 3D scene
Blocked by: 04
Requirements: R8, R9 (frame and caption only), R11 (layout only), R30 (2D fallback)

## What to build
Follow the 3D prototype's page, `docs/develop/prototypes/postcard-3d/index.html`, for the postcard shell:
- Each page is a postcard resting on a dark table: **square corners**, a paper edge, a shadow, slightly crooked. Landscape 3:2 by default; portrait 2:3 as a setting.
- Front: a framed picture (cream margin, thin printed line) with pencil writing in the bottom margin: place on the left, date and time of day on the right. Inside the frame for now: the **flat 2D card** (`docs/develop/prototypes/postcard-2d/index.html`) built from the moment's fragments, which is also the permanent fallback.
- Back: the classic divided back. "This space for writing messages" on the left (the trip's own words: reflections and quotes, in a handwriting colour); a printed dividing line with tiny vertical printing; "Post card" and "This space for address only" on the right, a perforated stamp with the postmark across it, and address lines. Printed parts in one ink.

## Done when
- [ ] Every moment shows as a postcard with no rounded corners anywhere on the card.
- [ ] Switching landscape/portrait in settings re-lays out both sides; portrait stacks the back (message above, address below).
- [ ] All words on the back are real text (selectable, read by a screen reader).
- [ ] A moment with only one fragment still looks complete.

## Out of scope
- 3D (ticket 07), the flip motion (ticket 08; a plain toggle is fine here), Replies (ticket 06).
