# 03 Capture

Status: done (first build, commits ea601c5 and 02d792c)
Blocked by: 02
Requirements: R1, R2, R3, R4

## What to build
- A capture button on the open trip, leading to five fragment types: image, sound, quote (with the speaker's initials), reflection, **Sense note** (one line; choose smell, taste, touch or temperature).
- Image and sound: capture now (camera via file input with `capture`, microphone recording) or add an existing file. Images are marked scene or object (scene by default, one tap to change). Shrink images on the phone before saving.
- Place and time: from the file when available, otherwise here and now; both editable (search or drop a pin; date and time picker). If location is refused, ask for the place by name.
- Save returns straight to the trip. Nothing besides the fragment itself is required.

## Done when
- [ ] Each of the five types can be saved in under 30 seconds by someone who has seen the app once (time it).
- [ ] A saved fragment appears in the right moment per ticket 02's grouping.
- [ ] Editing place or time moves a fragment to the right moment.
- [ ] All controls are real buttons and inputs with labels; touch targets at least 44 px.

## Out of scope
- AI reading, the card, the book layout.

## Review fixes still to do (review of 2026-11-30)

Status stays open until these are done and capture is timed on a real phone.

1. **Photo time zone:** `readExif` returns `tzOffsetMinutes` (OffsetTimeOriginal, then OffsetTime); `setFromFile` sets `state.tz` and refreshes the time field. With no zone tag, keep the written clock time and use the trip's last known zone (not the phone's), with a visible note to confirm it. Fix the test that treats "no zone means phone zone" as correct.
2. **Place without GPS:** "Find on map" for a place name calls `/api/read` with a new `place` type (name only, R22, ADR-0004 amendment) and shows the returned approximate point as a suggestion to confirm. Add the `place` type to `app/api/read.js` (output: lat, lng, confidence, display name) with tests.
3. **Microphone:** a route-leave cleanup hook in `dom.js setScreen`; stop recording on `pagehide`; in `startRecording`, release the stream if `new MediaRecorder` throws and show "This browser cannot record".
4. **One transaction for saving:** a db function running one readwrite transaction over fragments, moments and replies; tests for `save.js`, including the Reply-move branch.
5. **Moving a fragment:** move Replies with `fragmentId === fragment.id` to the new moment; clear the old moment's `mainFragmentId` if it pointed at the fragment.
6. **Smaller:** `assignMissingMoments` reuses the first fragment's id as the moment id; refuse chosen recordings over 5 minutes or too large before decoding; the Record button changes label or `aria-pressed`, not both; fill the "Saved" message after the page is drawn so screen readers announce it; document that removing a bridging fragment does not split a moment.

## Comments

**2026-11-30, builder:** review fixes 1 to 6 are built, plus two follow-ups from ticket 04 (capture and "Change place or time" return to the cover, map or page you came from; overlapping map pins are nudged apart to keep 44 px targets). `npm test` and `npm run build` pass, and a headless Chrome check passed (photo zone kept, zone-less photo read in the trip's zone with a note, history back and `pagehide` stop the recorder, a throwing MediaRecorder lets go of the microphone, a moved fragment carries its own Replies and clears the old main item, "Find on map" with a stubbed answer, pins at least 44 px apart). Still to do before this ticket closes: time the five capture flows on a real phone (Done when, first box), and try "Find on map" once against the real `/api/read` with `vercel dev`.
