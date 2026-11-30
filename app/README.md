# Hither (app)

The v1 web app. Plain JavaScript with [Vite](https://vite.dev), no framework.
three.js (r187) and the papercraft kit are installed locally and bundled into
the app, so nothing loads from a CDN (spec R30).

The app is called **Hither** (an old word for "to here": moments travelling back to you now).

## What is in here

| Path | What it is |
|---|---|
| `index.html` | The page. The screens are drawn into it by `src/ui/app.js`. |
| `src/main.js` | The app's starting point. |
| `src/ui/app.js` | The screens: home with the trip list, "Start a new trip", and the routes to the others. |
| `src/ui/book.js` | The trip's book: its cover, the map endpaper with the contents, and the pages. |
| `src/ui/capture.js` | Capture: the five Fragment types, place and time, and "Change place or time". |
| `src/ui/dom.js` | Small helpers the screens share. |
| `src/capture/` | Capture helpers: photo date, time zone and GPS (`exif.js`), shrinking photos (`image.js`), recording, loudness and the limits on chosen recordings (`sound.js`), the phone's position and "Find on map" (`place.js`). |
| `src/store/db.js` | Saving on the phone (IndexedDB): Trips, Fragments (with their AI result), Moments and Replies. |
| `src/store/save.js` | Saves a Fragment and gives it its Moment, in one storage transaction. |
| `src/model/records.js` | The shape of a Trip, a Fragment, a Moment and a Reply. |
| `src/model/moments.js` | The rule that groups Fragments into Moments (see "Moments" below). |
| `src/model/time.js` | Times and time zones for Fragments. |
| `src/model/book.js` | The book's sums: cover colours, placing Moments on the map, stacks for repeat places, the Route line. |
| `test/` | Unit tests. Run with `npm test`. |
| `scripts/make-icons.mjs` | Draws the home-screen icons. Run `npm run icons` to redraw them. |
| `public/manifest.webmanifest` | Lets the phone add the app to its home screen. |
| `src/style.css` | Colours and type from the 3D postcard prototype. |
| `src/lib/papercraft/` | The papercraft kit, copied from `.claude/skills/papercraft/assets/lib/`, with its MIT `LICENSE`. Keep the licence file with the code. |
| `src/kit-check.js` | A small check that three.js and the kit load. |
| `api/read.js` | The AI server function (`POST /api/read`, run by Vercel): sends one text or image Fragment to Claude and returns its visual settings; also finds the rough map point of a place name ("Find on map"). |
| `vercel.json` | Tells Vercel how to build and where the built site is. |
| `public/` | Files copied as-is into the site (tab icon, home-screen icons, manifest). |

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer (20.19+ also works). Open a terminal in this `app` folder, then:

```bash
npm install     # first time only: downloads Vite and three.js into node_modules/
npm run dev     # starts a local server
```

Open the address it prints (usually http://localhost:5173). To see it at phone
size in Chrome: right-click, Inspect, then click the phone icon and pick
"iPhone 12 Pro" (390 x 844).

To try it on your real phone on the same Wi-Fi, run `npm run dev -- --host`
and open the "Network" address it prints.

Stop the server with Ctrl + C.

### Running the AI function locally (from ticket 09)

`npm run dev` runs only the app, not the server function in `api/`. To test the
AI reading on your computer:

1. `npm i -g vercel` (or put `npx` in front of each command below).
2. In this `app` folder: `vercel login`, then `vercel link`.
3. Create `app/.env.local` containing `ANTHROPIC_API_KEY=your-key`. It is
   ignored by git and never committed.
4. Run `vercel dev` instead of `npm run dev`.

The function is `api/read.js`, reached at `POST /api/read`. It reads one text
or image Fragment and answers with the card's visual settings. To try it while
`vercel dev` is running (it prints the port, usually 3000):

```bash
curl -s -X POST http://localhost:3000/api/read \
  -H 'Content-Type: application/json' \
  -d '{"type":"quote","text":"Take the slow train, you will see more."}'
```

**What you send** (JSON):

| Field | When | Value |
|---|---|---|
| `type` | always | `reflection`, `quote`, `sense`, `image` or `place`. Anything else (a sound, a Reply) is refused with a 400. |
| `text` | text types | The words, up to 4000 characters. |
| `senseKind` | `sense` (optional) | `smell`, `taste`, `touch` or `temperature`. |
| `imageKind` | `image` | `scene` (the default) or `object`. |
| `imageBase64` | `image` | The shrunk image as base64 (a `data:` URL also works), up to 3 MB. |
| `mediaType` | `image` | `image/jpeg`, `image/png`, `image/webp` or `image/gif`. |
| `name` | `place` | A place name, up to 200 characters. Only the name is sent on; any other field is ignored. |

**What you get back** (JSON, checked before it is sent):
`mood` (one or two words), `warmth` and `energy` (0 to 1), `conditions` (from
novelty, autonomy, openness, slowness, challenge, connection, solitude, calm),
`palette` (2 to 4 colours like `#c8a27a`), `description` (images only, one
sentence used as alt text, otherwise `null`) and `objectText` (objects only:
`{ place, date }` as written on the object, each `null` if not there; `null`
when nothing is written or it is not an object).

For `place` you get instead: `lat` (-90 to 90), `lng` (-180 to 180),
`confidence` (0 to 1) and `displayName` (for example "Nishiki Market, Kyoto,
Japan"). A name the AI cannot place gives `lat`, `lng` and `displayName` as
`null` and `confidence` 0. The app shows a found point as a suggestion that
the person confirms (spec R22, ADR-0004 amendment of 2026-11-30).

```bash
curl -s -X POST http://localhost:3000/api/read \
  -H 'Content-Type: application/json' \
  -d '{"type":"place","name":"Nishiki Market"}'
```

**Errors** come back as `{ "error": "plain message" }` with a status: 400 bad
input, 403 called from another website (browsers say where a request comes
from; only the app's own pages are answered), 405 not POST, 422 the AI declined, 429 busy, 500 key missing or
refused, 502 the AI's answer was not usable, 503 the AI could not be reached.
The app treats any error as "not read yet".

The model is Claude Opus 5.5 (`claude-opus-5-5`) at low effort with structured
output. If it declines a fragment, the Anthropic API retries once on its
default fallback model (`fallbacks: "default"`); if that also declines you get
the 422.

The tests in `test/read-api.test.js` use a fake AI, so `npm test` needs no key
and no internet.

Never name the key `VITE_ANTHROPIC_API_KEY` or anything starting with `VITE_`:
Vite copies those into the code that goes to the phone, which would expose it.

### Check that three.js and the kit load

Open http://localhost:5173/?kitcheck, then open the browser console
(right-click, Inspect, Console). You should see a line starting
`[kitcheck]` with `ok: true` and `threeRevision: "187"`.

## Run the tests

```bash
npm test
```

This uses Node's built-in test runner; nothing extra to install.

## Capturing a fragment

On a trip's cover, map or pages, tap **Capture**, pick one of the five types (Image, Sound,
Quote, Reflection, Sense note), then tap the one Save button. You go straight
back to the cover, map or page you came from, which says "Saved" (filled in
a moment after the page is drawn, so screen readers announce it). After a
reload the app no longer knows where you came from and uses the cover.

- Place and time are filled in for you: from the photo when it has them
  (date and GPS inside the file; iPhones often remove the GPS), otherwise here
  and now. Open "Place and time" to change them. If location is turned off,
  type the place name.
- **Photo time zones.** A photo's time zone is read from the file
  (OffsetTimeOriginal, else OffsetTime) and kept with the fragment. A photo
  with no zone keeps its clock time as written and reads it in the trip's
  last known zone (the zone of its latest fragment), not the phone's, which
  may still be on home time. The place-and-time panel opens with a note
  asking you to check the time. (One exception: a photo whose clock time,
  read in the phone's zone, is within 10 minutes of now was just taken here
  and uses the phone's zone.)
- **Find on map.** A place typed by name, with no map point, shows a "Find on
  map" button when the phone is online. It sends only the name to
  `/api/read` and shows the rough point it gets back as a suggestion: "Use
  this point" or "Not this one". Under `npm run dev` there is no `/api/read`,
  so it says the point could not be looked up; use `vercel dev` to try it.
- **Recording.** Leaving the sound screen any way (Cancel, Save, a link, the
  browser's back button) stops the recording and lets go of the microphone;
  so does leaving the page (`pagehide`), which keeps what was recorded. A
  browser that gives the microphone but cannot record says "This browser
  cannot record". Chosen recordings over 5 minutes or 15 MB are refused before
  they are read.
- Photos are shrunk on the phone to 1600 px on the long side (JPEG, quality
  0.85) before saving.
- Sounds keep 24 loudness values, read once at save, for the sound leaf on
  the card later.
- Location needs https (or `localhost`). On `npm run dev -- --host` over plain
  http, a phone will not give its position, so the app asks for the place name.
- Tap any fragment on a page of the book to change its place or time. Saving runs
  the grouping rule again for that fragment, so it can move to another Moment;
  you then land on the page of the Moment it is in now. Replies about that
  fragment move with it; if it was the old Moment's main item, the old Moment
  has no main item until one is chosen again.

## Moments: how fragments are grouped

Each Fragment stores its Moment's id (`momentId`), chosen when it is saved and
chosen again, for that Fragment only, when its place or time is edited
(`src/store/save.js`). A Moment also has its own small record in storage for
choices made about it later (its main item). Replies point at the Moment's id.
Two working values, easy to change after testing:

- `MOMENT_DISTANCE_METRES = 150`
- `MOMENT_GAP_MINUTES = 60`

The rule (`fitsMoment` in `src/model/moments.js`): a Fragment joins an
existing Moment when it is at most 60 minutes from the nearest Fragment in it
**and**, if it has a place, it is the same place as the Moment's first or most
recent Fragment that has a place, **and** it is within 150 m of the Moment's
centre. Otherwise it gets a new Moment. "The same place on another day" in
the spec really means "more than 60 minutes later". Places without map
coordinates count as the same when their names match. A Fragment with no
place at all joins on time alone, and never decides what joins next.

Saving writes the Fragment, its Moment record and any Replies that move in
one IndexedDB transaction (`db.saveChanges`), so a failed save changes
nothing. Fragments saved before Moments were stored get a Moment the first
time their trip is opened; a new one takes the id of its first Fragment (as
ticket 02's Replies expect).

**Known limit:** removing or moving a Fragment that was the only link between
two parts of a Moment (say, the middle of a walk) does not split the Moment.
The others keep their stored Moment, so their Replies stay put.

## The book

Opening a trip shows its book (`src/ui/book.js`):

- **Cover** (`#/trip/<id>`): the trip's name in Georgia on two colours worked
  out from the trip's id (placeholders until ticket 10 uses the AI's palettes).
  Tap the cover to open it. Capture is under it.
- **Map endpaper** (`#/trip/<id>/map`): each Moment is a numbered dot at its
  real relative position, drawn in SVG from latitude and longitude (no map
  service, so it works offline). The Route is a dashed line in time order;
  each step bows slightly so a there-and-back trip shows as two lines.
  Moments within 150 m of each other (`REPEAT_PLACE_METRES`) are one place;
  a place visited more than once is a small stack of cards that lists its
  visits when tapped. Places that would be drawn on top of each other are
  nudged apart (`spreadPoints`, 48 drawing units, at least 44 px on a phone)
  so each keeps a whole tap target; the dashed Route follows the nudged pins. Moments with no map position are in the contents only,
  and the small print says so. Below the map is the numbered contents.
- **Pages** (`#/trip/<id>/page/<momentId>`): one per Moment in Route order.
  Swipe sideways or use Previous and Next. For now each page is a plain
  placeholder (place, time, fragments); ticket 05 makes them postcards.

## Where the data lives

Everything is stored in this browser's IndexedDB, in a database called
`postcard-book` (version 2; the name stayed the same when the app was renamed so nothing is lost). To see it in Chrome: Inspect, Application tab, IndexedDB.
To start fresh, use "Clear site data" in the same tab. In a private window or
with website data blocked, the app shows a plain message instead of trips.

## Build it

```bash
npm run build     # makes the finished site in dist/
npm run preview   # serves dist/ locally so you can check it
```

`dist/` is what gets put online. It is rebuilt each time, so it is not saved in git.

## Put it online with Vercel (later, when you are ready)

Vercel's free plan hosts the site and, later, the small AI server function.
You only do steps 1 to 5 once.

1. **Put the project on GitHub.** In the project folder (the one above `app`),
   commit your work and push it to a new GitHub repository. Check first that
   no `.env` file or API key is in the commit; the `.gitignore` already leaves
   them out.
2. **Make a Vercel account** at https://vercel.com/signup and choose
   "Continue with GitHub". Pick the free "Hobby" plan.
3. **Import the project.** On the Vercel dashboard click "Add New...",
   then "Project", and pick your GitHub repository.
4. **Point Vercel at the `app` folder.** On the setup screen, find
   "Root Directory", click "Edit" and choose `app`. Vercel should then show
   "Framework Preset: Vite". Leave the build settings as they are
   (`vercel.json` already says: build with `npm run build`, output in `dist`).
5. **Click "Deploy".** After a minute you get a link like
   `https://your-project.vercel.app`. Open it on your phone. To add it to the
   home screen on an iPhone: Share button, then "Add to Home Screen".

After that, every time you push to GitHub, Vercel rebuilds and updates the
site by itself.

### The Anthropic API key

The key must **never** be written into any file in this project (except your
own `app/.env.local`, which git ignores). To give the online site its key:

1. In the Vercel project, open "Settings", then "Environment Variables".
2. Add a variable named `ANTHROPIC_API_KEY` with your key as the value, and
   tick Production (and Preview if you want it there too).
3. Redeploy (Deployments tab, the "..." menu on the latest one, "Redeploy").
4. **Set a monthly spend limit.** Anyone who finds the `/api/read` address
   could send it requests, and you pay for each one. The function refuses
   calls from other websites, but a script can still call it, so the real cap
   is a limit on the key's account: in the Anthropic Console
   (https://console.anthropic.com), open Settings, then Limits, and set a
   monthly spend limit you are happy to lose (for example a few dollars).
   When it is reached, the AI stops answering and the app keeps its
   on-device looks.
5. *(Optional)* In Vercel, open the project's "Firewall" tab and add a
   rate-limit rule for the path `/api/read` (for example 30 requests per
   minute per IP address).

Only the server function in `api/` reads the key; the app on the phone never
sees it.

## Credits

The papercraft kit in `src/lib/papercraft/` is MIT licensed; see
`src/lib/papercraft/LICENSE`.
