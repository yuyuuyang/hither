# 08 Flip

Status: replaced (2026-12-01): the postcard's back lies in the scene (spec R25)
Blocked by: 06, 07
Requirements: R25, R11 (zoom)

## What to build
- "Flip" plays one orchestrated motion: if inside the picture, the pieces fold flat (nearest first) and the view steps out to the card first; then the card turns over on its vertical axis. "Back to the front" plays it in reverse.
- In landscape, tapping the message side zooms it in to read and write; tapping again puts it back.
- While the card is turning or zoomed, taps on the scene do nothing; Flip cannot be pressed twice mid-motion.
- Reduced motion: each step happens instantly.

## Done when
- [ ] From inside a popped-up scene, Flip always passes through the flat postcard before showing the back.
- [ ] Turning back ends on the card at rest (not inside the scene).
- [ ] The zoomed message side is readable at 16 px or larger on a 390 px wide screen.

## Out of scope
- Animation performance tuning beyond using transform and opacity where possible (run `/animation-performance` on a phone afterwards).
