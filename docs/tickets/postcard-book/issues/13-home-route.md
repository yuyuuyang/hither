# 13 Home route

Status: built, waiting for review (2026-12-01)
Blocked by: none
Requirements: R6, R7, R15; decided 2026-12-01 (the prototype is the target; one trip at a time, switched from a list)
Built from: `docs/develop/prototypes/journal/` (home map: `journeyStops`, `journeySVG`, `renderMap`, `mapTick`)

## What to build

Opening a trip (`#/trip/<id>`) shows it as a painted winding route down the page, replacing the closed book cover.

- One stop per Moment in Route order, each with its postcard pinned beside the path: the Moment's first photo, or a painted landscape in the Moment's colours when it has no photo. A number tab ("No. 03") sits in front of the card; the place below.
- Around each stop, torn-paper ridges in the Moment's colours (fallback: time of day sets the palette until the AI reading does). Each new day is written large beside the path. A cartouche at the top carries the trip's name.
- Scrolling travels the route stop to stop: the view follows the walker, the walked part of the path is drawn solid. A day rail on the left jumps to a day. A caption at the bottom names the current stop.
- Tapping a postcard lifts it forward with "Open memory" (until the scene ticket, this opens the existing page for that Moment) and "Back to all".
- A "Trips" link goes to the trip list; the list opens the last trip used. Record a moment is the one primary button.
- Empty trip: the cartouche, one empty stop and "Record your first moment".

## Done when

- [ ] A trip with moments shows the route with one pinned card per Moment in order; a photo Moment shows its own photo.
- [ ] Scroll travels between stops; the day rail jumps to a day; the caption updates.
- [ ] The number tab is in front of its card.
- [ ] Reduced motion: no camera glide, the page simply scrolls.
- [ ] Existing tests pass; the build passes.

## Comments

- 2026-12-01 (overnight build): `app/src/ui/route.js`, `paint.js`; `#/trip/<id>` now opens the route (the old cover code in `book.js` is unused but kept). Checked in a 390×844 browser: route with pins, day rail, caption, lift with Open memory (opens the existing page until the scene ticket). Not yet checked: a real phone, a trip with many moments, photos as pin art.
- 2026-12-01: restyled to match the 3D moment scene (student's request): paper grain and a warm finish, hills and trees lit from the upper left with a pale lit lip and a soft cast shadow, shaded faces, cut-paper trees with trunks, a river with cream banks and soft glints, field patches and grass marks on the ground, the lens blur at the top and bottom of the view, a few birds and drifting specks (transform-only layers). The landing has the first Moment's hills at its foot and prints with cut edges. Postcard pictures without a photo use the same painting. Checked at 390×844, no errors.
- 2026-12-01 (student: the home postcard and hills looked different from the scene): each Moment's postcard picture is now a still of its own 3D scene (scene.html?snapshot renders it unseen, one Moment at a time while the route is idle, saved on the Moment record as thumb + thumbKey and redone when its fragments change), and the land around each stop is a torn mound cut from that still in place of the drawn hills. Stickers are hidden on cards with a still. Drawn hills and pictures remain until the still exists, and on phones without WebGL.
- 2026-12-01: the student preferred the drawn paper hills around each stop, so the scene-cut land was taken out again; the postcard picture stays a still of the 3D scene.
- 2026-12-01: the land around each stop is cut from the scene picture again (the student liked it), with a tidy outline in the shape of the Moment's land (src/model/landform.js: mountains, hills, plain, water, town; guessed from the place name, then the words, else hills; an AI-read `setting` would win, to add in ticket 10). The 3D scene's ridges take the same shape. Stills carry a version (|v2) so older ones are remade.
- 2026-12-01: the student picked version 7's misty plain (screenshot): plains are now drawn as a plain with a mountain range on its horizon (`plain-mountains`: the mountain outline around the stop, rolling hills inside the scene, a pale haze over the upper part of mountain shapes so the peaks read as misty). Stills at |v5.
- 2026-12-01: type changed at the student's request: EB Garamond for text, Cormorant Garamond for big titles (the journal prototype's pair), bundled with @fontsource (latin only, works offline); words printed into the 3D scene use EB Garamond too. Two families of one Garamond voice, a small exception to 04b's 'one serif family'. ?font=old switches back to Georgia to compare.
- 2026-12-01: action buttons (Record a moment, Open memory, Keep it, Write back, Sound, Fold it back, Read my moments, Save, the fan cards) in a thin sans at the student's request: Jost ExtraLight on buttons, Jost Light on the fan cards' labels (bundled); text links stay serif italic; the landing's ENTER THE TRIP stays serif.
- 2026-12-01: '?demo' now reopens the demo trip already on the phone, so its scene pictures are kept ('?demo=new' makes a fresh copy); first-time pictures start at once, nearest stop first, and each is taken sooner (first after about 3 s, five after about 13 s, was about 25 s).
- 2026-12-01: place names without sending the location anywhere (the consent note promises it is never sent): an unnamed Moment is called by its time of day ('An evening stop'), never 'Map point …'; the capture stamp says 'Name this place' and opens straight to the name field; an unnamed Moment's lifted card has a 'Name this place' field that names the whole Moment. The scene picture is remade when the name changes.
- 2026-12-01 (student's choices): the Trips page shows each trip as a small fanned stack of its own postcards (scene stills, else photos, else a painted card), name and month below, newest first; tapping a trip plays its landing, then its route; 'Edit' shows 'Remove <trip>' under each, which asks on a sheet ('Its 3 postcards and 7 fragments will be gone from this phone. This cannot be undone.', Keep it / Remove) and removes the trip with all its fragments, moments and Replies in one transaction.
- 2026-12-01 (student's choice after three concept explorations): the Trips page is 'mail arriving home': each trip an opened envelope in a cut-paper letter rack, its own postcards peeking out, a stamp from its newest picture, a postmark with its month, 'To: me, now'; tapping one lifts it, its postcards slide out, then its landing plays. 'Turn over to rename or remove' flips every envelope to its back (spread out), with 'From: <trip>', Rename (in place) and 'Remove from this phone' (asks: 'Its N postcards and M fragments will be deleted. They are kept only on this phone, so this cannot be undone.' Keep the trip / Remove). Replaces the postcard stacks. Mock-ups of all three concepts: https://claude.ai/artifact/FWRqzNrJxk33W93opF3jGt
- 2026-12-01: second Trips view to compare, the shelf of travel journals (?trips=shelf; ?trips=mail for the envelopes, the default; remembered on the phone): a slim journal per trip in a soft paper colour, spine out with its name and month, a postcard tucked in its top; tapping a spine pulls it out and opens its inside cover (postcard, the name on a pasted label to rename, month and count, Back to the shelf, Open the trip, Remove this trip).
- 2026-12-01: the student went back to the postcard stacks; the envelope and journal views were removed.
