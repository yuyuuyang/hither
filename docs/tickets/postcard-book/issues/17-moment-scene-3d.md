# 17 A Moment's scene in 3D

Status: built, waiting for review (2026-12-01)
Blocked by: 13
Requirements: R9, R10, R11 (in part), R27, R30; decided by the student 2026-12-01: 3D, with the journal prototype's layout and interactions and the home route's look
Replaces: 05, 07 (and the 3D part of 08)
Built from: `docs/develop/prototypes/journal/` (scene layout and interactions), `docs/develop/prototypes/savanna-2d-3d/` (3D from real fragments), the papercraft kit (3D only)

## What to build

"Open memory" opens the Moment as a 3D pop-up scene over the route (its own page, `scene.html`, in a frame, so it is fully gone when closed):

- The world is the home route's paper in the Moment's palette: its sky, three torn-paper ridges, small cut trees, the dashed route printed on the ground, the first reflection printed beside it, a postmark with the place and day. Soft daylight on cream.
- Every piece comes from a fragment: photos stand as prints, quotes as slips with initials, senses as tags, sounds as leaves whose veins follow the loudness, further reflections as ruled notes. Grass tufts sway.
- The journal's layout on top: place chip; Write back, Sound, Fold it back; the Moment's postcard lying in the scene (words, senses, Replies, stamp, postmark, "To: me, now" with today's date and time; tap to read closer); a pull tab for evening; "scroll or swipe to walk".
- Scroll, swipe or arrow keys walk sideways. The pieces rise on opening; Fold it back (or Escape) presses them flat, then the scene closes.
- Write back saves a Reply on the Moment (never sent to the AI) and adds it to the postcard.
- Music and sound: a short felt-piano piece per Moment (key and tempo from its mood, tune from its id), soft synthesised wind, evening birds as the light goes, the kit's paper sounds as pieces rise and fold. Starts on the first touch; Sound off mutes it. A recorded sound plays from "Play the sound" on the postcard.
- No WebGL: the Moment's page opens instead.

## Done when

- [ ] A Moment opens as a 3D scene from its own fragments, in its own colours, and closes with Fold it back.
- [ ] Walk sideways, pull for evening, write back (saved, shown on the card), sound on and off all work.
- [ ] Checked on the student's phone: frame rate, readable text, sound.
- [ ] Reduced motion: no camera glide.
- [ ] Existing tests pass; the build passes.

## Comments

- 2026-12-01: built and checked in a desktop browser at 844×390 and 390×844 (demo trip, the river bank): opens, walks, evening, closes, no errors. Not yet checked: a phone, photos and sounds in the scene, the music by ear, reduced motion, many fragments in one Moment.
- 2026-12-01 (student: "a little more movement ... more immersive", with the Fold example and the journal demo): added a flowing paper river (its speed and glints follow the mood), the kit's paper-life (birds crossing in flocks, cloud shadows, mist on the far hills, fireflies that come out with the pull tab; by mood: butterflies and petals in the morning, drifting dust in the afternoon, glowing pollen in the evening, more fireflies at night), two more far hill layers, field patches and grass marks on the ground, more trees at different depths, a higher camera that settles in as the scene opens and leans a little toward the pointer. Checked in a desktop browser, no errors; the motion and the frame rate still need the student's phone.
- 2026-12-01: ridges follow the Moment's land (mountains peaked and taller, plain and water low, town rooftops in the nearest row).
- 2026-12-01: the AI reading now also names up to 3 things per fragment from a fixed list of 16 (sun, moon, stars, clouds, rain, snow, birds, trees, flowers, animals, boat, house, lantern, fire, train, bridge); src/scene/pieces.js stands each up as a paper piece (rain, snow, birds and stars also move). The music follows the reading (warmth: major or minor key; energy: 50-86 bpm and how sparse), and the AI's colours tint the sky, sun and hills. Older readings are read once more (reading version 2). Checked: the river bank's 'red sun' stands as a paper sun on the far bank; 100 tests pass.
- 2026-12-01: three more settings at the student's request: indoors (a room: cream wall with windows onto the Moment's hills, a shelf of pots, a table and lamp, a wooden floor and rug, dust in the light), beach (sand, a wide sea with rolling waves and a foam line, low far headlands) and city at night (rows of dark buildings with lit windows, evening light from the start). New pieces: pottery (pots and a wheel), cup, books, plant. The AI reads the setting; the guess from words knows them too; on the route an indoor stop is an arched window, a beach a low shore, a city a skyline. Checked: the AI read a pottery thought as indoors with pottery and cup; the three scenes render with no errors.
- 2026-12-01: on-the-fly pieces behind a switch (?pieces=custom on, ?pieces=library off; remembered on the phone): the AI may return one new paper silhouette per fragment (name, where it stands, size, colours, 12-48 outline points), checked strictly on the server (a bad shape is dropped, never the reading) and traced into one cut card in the scene. With the switch on, fragments are read once more. Tried on the student's demo: the AI drew a hippo from the sunset photo (there is one on the bank) and a grass tuft from 'fresh grass'; results vary between readings. Animals drawn larger so they read as animals.
- 2026-12-01: the place now shapes the sound (student's request): indoors a room's hush and a soft clock, no wind, the piano close and dry; mountains deep wide wind, more echo, bass an octave lower; beach waves rolling in and out; city at night a traffic hum and rain hiss, the piano softer and farther; water a river's murmur; plains wind with more birds. The music still follows the feeling (key, tempo, silence). Checked: all five places play without errors; not listened to by ear.
- 2026-12-01: indoors, the room is made from the place's own photo: the first scene photo hangs as a framed print on the back wall, and the wall, floor and a striped cloth take the photo's colours (the AI palette). Object photos (a dish, a ticket) are cut out of the photo along an outline the AI traces (new 'outline' field in the reading, object photos only, checked on the server) and stand as paper cut-outs instead of printed cards. Checked with a test outline (the AI account was out of credit, so a real traced outline is still to be seen). The out-of-credit error now says so.
- 2026-12-01: an indoor moment about food or a restaurant becomes a dining room: three tables with cloths in the photo's colours (a woven hem, legs below) and a chair either side; the dish (an object photo cut along the AI outline) is served on the middle table, the table and plate one connected cut-out.
