# 18 A moment becomes its postcard when you leave

Status: built, waiting for review (2026-12-01)
Blocked by: 13, 14, 17
Requirements: ADR-0007 (amends R5, R8)

## What to build

- An open Moment shows on the route as a blank cream card, unstamped, with its place in pencil and "still here, since 3:02 pm"; the pieces kept there stick to it; the land around its stop is a faint pencil sketch. No painted picture and no "Open memory" yet.
- Sealing: when a fragment is saved to another Moment, every other open Moment seals; when the route opens, an open Moment whose last capture was more than an hour ago seals; a lifted open card offers "Seal it now".
- Developing: the sealed Moment's scene picture is made, then revealed on the route: the pencil card fills with the painted picture, the stamp and postmark strike, and "Your postcard from the river bank is ready" is announced. Several are revealed one after another ("2 postcards are ready"). Old Moments sealed long ago (more than 12 hours) are sealed quietly, with no reveal.
- The capture sheet's guess never joins a sealed Moment (it starts a new one); "Change" can still add to one.

## Done when

- [ ] Capturing at a new place seals the previous open Moment and its postcard is revealed on the route.
- [ ] An open Moment older than an hour is sealed and revealed when the route opens.
- [ ] "Seal it now" seals and reveals.
- [ ] Reduced motion: no reveal animation, the postcard is simply there with its stamp.
- [ ] Tests for the sealing rules; existing tests pass; the build passes.

## Comments

- 2026-12-01: built (src/model/seal.js rules with 4 tests, src/store/seal.js, route reveal). Checked in the browser: two fragments at a new place made an open pencil card; Seal it now revealed its postcard with stamp and postmark in about 6 s; the demo trip's past moments are sealed quietly. Known: a place with no name shows as 'Map point …' (type a name or let the place finder fill it).
