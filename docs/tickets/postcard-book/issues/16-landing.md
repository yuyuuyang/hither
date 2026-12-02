# 16 Landing

Status: built, waiting for review (2026-12-01)
Blocked by: 13
Built from: the prototype's `intro()` (with the 2026-12-01 performance fixes)

## What to build

Opening a trip from the list (once per visit) shows its title with the trip's photos (or painted stand-ins) drifting around it at different depths; "Enter the trip" or scrolling settles them into the route, one Moment after another, then fades to the home route. Scrolling speeds it up to 8×. Reduced motion: a still title and an Enter button.

## Done when

- [ ] Landing plays once per visit, uses the trip's own photos, and ends on the route.
- [ ] Scroll and Enter both start it; scrolling speeds it up.
- [ ] Reduced motion shows no drift.

## Comments

- 2026-12-01 (overnight build): `app/src/ui/landing.js`. Plays once per visit when a trip with moments is opened (not after saving a fragment). Checked: shows, scroll settles it, the page scrolls normally after. "Enter the trip" keeps the student's plain uppercase button (asked for on 2026-11-30), an exception to 04b's "no uppercase buttons".
- 2026-12-01: restyled to match the 3D moment scene (student's request): paper grain and a warm finish, hills and trees lit from the upper left with a pale lit lip and a soft cast shadow, shaded faces, cut-paper trees with trunks, a river with cream banks and soft glints, field patches and grass marks on the ground, the lens blur at the top and bottom of the view, a few birds and drifting specks (transform-only layers). The landing has the first Moment's hills at its foot and prints with cut edges. Postcard pictures without a photo use the same painting. Checked at 390×844, no errors.
- 2026-12-01: an out-of-date scene picture (and its cut-out) stays on screen while its new one is made, so stops never fall back to the drawn hills after a change. Landing title in the reference's type style: a thin sans (Inter Tight Light, bundled) with the number and the trip's name in Cormorant Garamond italic; 'HITHER · A TRIP · 3 DAYS' in spaced capitals; a quieter hairline ENTER (kept square).
- 2026-12-01: the student chose the journal prototype's landing type instead (their screenshot): 'HITHER · A TRIP', the trip's name in Cormorant Garamond with its month in italic ('Japan, October'), 'Five moments, three days' in italic with the numbers in words, a bordered cream 'ENTER THE TRIP'. The thin sans was removed.
- 2026-12-01: the landing shows the postcards (scene pictures), not the raw photos; a painted card stands in until a picture is made, and each picture swaps in as it arrives.
