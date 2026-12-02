# Spec: Hither v1

**Status:** Define complete 2026-11-30. Updated 2026-12-01 and 2026-12-02 to match what was chosen and built in Develop: a painted route home, a moment sealed into its postcard when you leave (ADR-0007), each postcard opening as a 3D paper scene in the route's look, rooms and restaurants built from their photos, trips as stacks of their postcards. The ADR for the route and scenes (0006) is still a draft. Terms in bold are defined in [GLOSSARY.md](../GLOSSARY.md). Accepted decisions are in [docs/decisions/](decisions/). Background is in [docs/research/](research/); design explorations and prototypes are in [docs/develop/](develop/).

## Problem

Solo travellers capture what strikes them during a trip (photos, things people said, reflections in a notes app), but afterwards it is scattered and hard to find, and it rarely brings the felt **Moment** back. Back home, during a **Missing moment** (for example, 11pm, stressed and stuck), they want to feel some of their **Experience self** again.

**Evidence and its limits:** the student's own trip, plus AI-assisted desk research of nine public accounts. No interviews. Everything here is a hypothesis to be tested on the last day.

## Who and when

- **Who:** solo travellers ([ADR-0002](decisions/0002-solo-travel-first-other-experiences-later.md)). Other **Meaningful experiences** are untested.
- **When they capture:** during the trip, when something strikes them.
- **When they look back:** usually during a **Missing moment** at home.

## Outcome

**Savor first:** looking back should bring the felt **Moment** back. An optional, skippable Carry forward step follows.

## Requirements

### Capture

- **R1. One fragment per capture.** The person adds exactly one **Fragment** per capture: an image, a sound, a quote from someone, a reflection, or a **Sense note** (one line about a smell, taste, touch or temperature). Nothing else is required.
- **R2. Under 30 seconds.** From opening capture to saved, one **Fragment** takes under 30 seconds.
- **R3. Capture now or add existing.** For images and sounds, the person can capture now (camera, microphone) or add an existing file (camera roll, voice memo). An image is marked as a scene or an object (for example, a ticket stub), and each is rendered differently. Quotes, reflections and **Sense notes** are typed text.
- **R4. Place and time.** Each **Fragment** gets a place and time: from the file when it has them, otherwise here and now. The person can change both (drop a pin or search for a place; set the date and time).

### Moments, map and route

- **R5. Automatic grouping.** **Fragments** captured in roughly the same place within about an hour form one **Moment**, with no action by the person. The same place on another day is a separate **Moment**. The exact distance and time are working values to tune in testing. The capture sheet says where the fragment goes before keeping ("Joins No. 03, Fushimi Inari · Change"); one tap picks another recent **Moment** or starts a new one, and a chosen **Moment** is kept on later edits.
- **R5a. Sealing ([ADR-0007](decisions/0007-a-moment-becomes-its-postcard-when-you-leave.md)).** A **Moment** is open while the person is at a place: an unstamped pencil card on the route that its pieces fly onto. It seals when they move on (a fragment saved elsewhere, an hour after the last capture, or "Seal it now"); sealing develops its postcard on the route (painted picture, stamp, postmark, "Your postcard from … is ready").
- **R5b. Naming places.** Places are named by the person only: an unnamed **Moment** is called by its time of day ("An evening stop") and offers "Name this place"; coordinates are never shown, and the location is never sent to look up a name.
- **R6. Map.** Each **Moment** is a point on a map of the trip.
- **R7. Route.** **Moments** are linked in the order they happened, forming the trip's **Route**.

### Keepsakes: the route and its postcards

- **R8. One postcard per moment, on a route.** Each **Moment**'s **Keepsake** is a postcard pinned to its stop on the trip's painted winding route (the trip's home). Its picture is a still of its own 3D scene, taken once every piece has stood up, and the land around its stop is cut from that still in the shape of its place: tidy peaks for mountains, plains and water; three layered ranges, mistiest at the back, for a misty place with mountains; three layered rolling hills for hills; for a restaurant, a street cut from the still (misty rooftops behind, a building either side, the restaurant's outline in front showing its served table), the stop's pin on a neighbour's roof and warm ochre paper around it; for another room, a large torn piece of the room around its table. Scrolling travels the route stop to stop. Square corners everywhere.
- **R9. The scene.** Opening a postcard ("Open memory") unfolds it into a 3D pop-up paper scene in the route's look (light paper, the Moment's own palette), walked through sideways. It is made only from the **Moment**'s **Fragments**: images become printed cards (cut as a scene, or shaped like the object), quotes become paper slips with the speaker's initials, **Sense notes** become tags, sounds become leaves whose veins follow the recording's loudness, and reflections are printed on the floor. The kind of land (mountains, hills, plain, water, beach, town, city at night, indoors), the colours, paper pieces for things the fragments name, and the felt-piano music (key and tempo from warmth and energy) come from the AI reading (R18), with on-device fallback settings first (R19). The scene moves gently by mood (a river, birds, drifting air, fireflies at evening; pull for evening). A sunset, seen by the AI in a photo or named in the person's words ("a red sun", "the evening light"), gives the scene golden-hour light, whatever the reading's warmth. Indoors, the room is made from the place's photo (its colours, the photo framed on the wall); an indoor **Moment** about food (in the person's words, or an object photo the AI sees as a dish) becomes a restaurant at night: candlelit tables with cloths, set places, chairs and pendant lamps, with the dish cut out of its photo along the outline the AI traced and served on the middle table; no library pieces or animals are added indoors. Every standing piece is one connected cut-out.
- **R10. Going in.** Opening grows the postcard to fill the screen and the pieces pop up on hinges; "Fold it back" folds them flat and returns to the route.
- **R11. The postcard in the scene.** The Moment's postcard lies in the scene, with a classic divided back (tap to read it closer). Left, under "This space for writing messages": the trip's own words, then the **Replies** (the latest in full, earlier ones folded and dated), then the two Carry forward choices, "Take one thing into this week" and "Just remembering is enough", as equals. Right, under "Post card" and "This space for address only": a perforated stamp with the postmark struck across it, and the address "To: me, now" with the date and time the card is being read, updated every time it is turned over. In landscape, tapping the message side zooms it in to read and write.

### Platform and privacy ([ADR-0003](decisions/0003-mobile-web-app-on-device-only.md))

- **R12. Mobile web app.** Phone-sized, opened from a link, addable to the home screen.
- **R13. Stored on the device only.** All **Fragments**, **Moments**, **Keepsakes** and **Replies** are stored in the phone's browser. No accounts, no logins, no payments. Text and images are sent to an AI model to be read (R18), but nothing is stored off the phone ([ADR-0004](decisions/0004-ai-reads-fragments.md)).
- **R14. People by initials.** The demo trip names people by initials only.

### Trips

- **R15. Several trips per phone.** The app opens on the last **Trip**. "Trips" shows each as a small fanned stack of its own postcards with its name and month; tapping one plays its landing, then its route. Pressing and holding a stack (about half a second) starts editing, as on a phone's home screen: every stack wobbles gently and shows an ×; tapping × asks once, naming the trip ("Remove Savannah from this phone?", it cannot be undone); tapping the paper, Done or Escape ends editing. From the keyboard, Delete on a focused trip asks the same. A new trip is named on the capture sheet ("Where are you going?"). Each **Fragment** belongs to one **Trip**.
- **R16. Demo trip.** "Savannah": the student's own trip, 4 **Moments** over 3 days (a river bank at sunset, a misty plain, the Mama Africa restaurant, open sky) from 11 of their own **Fragments**, so testers can try looking back at a trip with several **Moments**. For the demo it is loaded on the laptop by a development-only script (`?demo`); the photos stay out of the repository. (Changed from the planned Japan trip, added through the app on the phone.)
- **R17. Testing on one phone.** All testing happens on the student's phone: each tester starts their own **Trip** to capture, and looks back at the demo trip.

### AI reading ([ADR-0004](decisions/0004-ai-reads-fragments.md))

- **R18. AI reads text and images.** Each text **Fragment** (reflection, quote, **Sense note**) and image **Fragment** (scene or object) is sent to an AI model, which returns visual settings (mood, warmth, energy, the **Conditions** it finds, a colour palette, the kind of place, and up to five things it shows from a designed library of paper pieces), a short description of each image, the outline of an object photo's object (so it can be cut out), and any place or date written on an object. Behind a switch (`?pieces=custom`) it may also draw one new paper piece per fragment. The visual is drawn on the phone from those settings. Sounds and **Replies** are never sent.
- **R19. Works without a connection.** Without a connection, a **Fragment** is shown at once with on-device fallback settings and updates once it has been read. Each result is saved and never recalculated.
- **R20. Keep this one private.** Any image can be marked "Keep this one private": it is never sent and uses on-device colours only.
- **R21. Say what leaves the phone.** Before the first send, the app explains in plain words what is sent and what is not.
- **R22. Suggestions, not changes.** A place or date read from an object, and the approximate map point for a place that has only a name (only the name is sent), are shown as suggestions the person confirms. The person can correct what the AI read.
- **R23. Image descriptions as alt text.** Each image's description is used as its text alternative for screen readers.
- **R24. Key stays off the phone.** A small server function on Vercel's free plan (the same place the app is hosted) holds the student's Anthropic API key and forwards requests to Claude Opus 5.5 (`claude-opus-5-5`, low effort, structured output). The app never contains the key.

### Looking back

- **R25. Flip.** Replaced: the postcard's back lies in the scene (R11); there is no separate card to turn over.
- **R26. The trip's home.** Replaced by the route (R8): each **Trip** opens with a landing (its photos drift and settle into the route), then its route. The book below is no longer built: Inside the cover, a map endpaper shows the trip's real shape (drawn from the **Moments**' positions, no map service, so it works without a connection), the **Route** as a dashed line, and a numbered contents list; tapping a place opens its card, and a place visited more than once shows a small stack of cards. Pages are the postcards in **Route** order. The closed cover takes the trip's colours.
- **R27. Replies.** A **Reply** is text only, attached to the **Moment** by default or to one **Fragment** when that is what set it off. It is written on the card's back, dated, and never sent to the AI.
- **R28. Fix and curate, never rewrite.** After the trip the person can move a **Fragment** to another **Moment**, correct its place or time, delete it, choose a **Moment**'s main item, and hide a **Fragment** from the book. Words and renderings made on the trip are never edited; anything new is a **Reply**.
- **R29. Save as image (later).** A button saves a card's front (a still of the pop-up) and its back as images. By default the saved back shows only the printing, stamp, postmark and address lines; two switches, both off, add "Include my words from the trip" and "Include my Reply".
- **R30. 3D build limits.** The 3D library and the papercraft kit ship with the app (not from a CDN), so scenes open without a connection. Only one scene is built at a time, when it is opened, in its own frame that is removed when it closes. A phone without WebGL, or with reduced motion turned on, gets the flat 2D card. All words also appear as real text on the back, since text printed into 3D can blur and is not read by screen readers.

## Build

- Plain JavaScript with Vite, no framework. three.js r187 and the papercraft skill's kit (`.claude/skills/papercraft/assets/lib/`, MIT) are bundled into the app (R30).
- The app and its server function are hosted on Vercel's free plan; the Anthropic key is set in Vercel's settings, never in the code (R24).
- Prototypes to build from: the 3D postcard in [docs/develop/prototypes/postcard-3d/](develop/prototypes/postcard-3d/) and the flat 2D card in [docs/develop/prototypes/postcard-2d/](develop/prototypes/postcard-2d/); history in [docs/develop/keepsake-directions.md](develop/keepsake-directions.md).

## How we will know it worked

With 2–3 testers these are signals, not statistics. The student's own reaction counts as one more data point, labelled as theirs.

| Step | Measure | How |
|---|---|---|
| Capture | Under 30 seconds per **Fragment** | Time each capture |
| Grouping | **Moments** feel right | "Do these belong together?" Yes or no per **Moment** |
| Look back | It brings the **Moment** back | "Did it bring the moment back?" 1–5, and why (demo trip) |
| Risk check | It doesn't widen the gap | "How do you feel now compared with when you opened it?" Better, same or worse, and why |

## Out of scope for v1

- Links between **Moments** by feeling (added at home) or by people
- "Noticing without loss" as an entry point
- **Meaningful experiences** other than solo travel
- Group or shared trips, syncing, backup, export, built-in sending (save as image, R29, is in)
- 3D anywhere except card fronts (capture, the book and the map stay 2D)
- Native iOS app (the final stage, after v1 is tested)
- Accounts, logins, payments

## Open questions

- **What "Take one thing into this week" leads to** after it is chosen (later list).

## Known limits

- Testers are not travelling: capture is tested in Pittsburgh, looking back with the demo trip. Whether people capture while actually travelling is not tested.
- Browsers can delete stored data after a while, and losing the phone loses the trip (ADR-0003).
- How smoothly the 3D card runs on a mid-range phone is not yet measured.
- Each reading uses Claude Opus 5.5 with photos, which is the main running cost. A fresh browser re-reads a trip from scratch; on the development server, readings are remembered on the laptop so the same fragment is never paid for twice. A cheaper model has not been tried yet.
- The AI reading can vary between runs (the kind of place, colours), so a postcard's look can change when it is read again. Choices that matter (golden light, the restaurant) are tied to what the **Moment** is about, not to the reading's numbers.
