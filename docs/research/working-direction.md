# Working direction

**Status:** Draft, not decided (2026-11-30). Based on the student's own experience and desk research only; no interviews yet.

## How might we

How might we help people back from a **Meaningful experience** notice what it changed or revealed about them and, if they want to, carry one piece into daily life?

## Entry points

This direction does not assume everyone feels a loss.

- **A missing moment at home:** a person feels the gap between their everyday self and their experience self (for example, the student at 11pm, stressed and stuck).
- **Noticing without loss:** a person has no sense of missing it but wants to understand or keep what the experience revealed.

Both are hypotheses. Interviews were skipped, so they are tested in usability testing on the last day.

## Core concept (draft, 2026-11-30)

1. **Capture, during the trip:** when something strikes them, the person captures one fragment (an image of a scene or an object, a sound, a quote from someone, a reflection, or a sense note about a smell, taste, touch or temperature) in under 30 seconds. No other fragment is required.
2. **Grouping:** the app groups fragments into moments automatically, by place and time (working rule: roughly the same place, within about an hour). The same street on another day is a separate moment. Whether the groupings feel right is checked in testing.
3. **Map and keepsake:** each moment is a point on a map of the trip, connected as a network, and has a symbolic keepsake made from its fragments. All of them together form a trip keepsake, an overall symbol for the trip. The artistic rendering is still open.
   **Network lines (v1):** each moment links to the next in time, so the lines trace the route of the trip. Created automatically, no effort at capture.
4. **Look back, at home:** usually during a missing moment, the person revisits keepsakes and the trip keepsake.

**Outcome:** Savor first. An optional, skippable Carry forward step follows; what it looks like is decided later.

**Place and time:** each fragment defaults to here and now, and the person can change both (drop a pin or search for a place, set the time). This is a real feature, since travellers often capture later, for example a reflection that night about the afternoon.

**Capture now or add existing:** images and sounds can be captured now or added from existing files (camera roll, voice memos). Place and time come from the file when available, otherwise from manual entry.

**Demo trip:** the student builds a trip from their own Japan trip by adding their photos, quotes and reflections through the app itself (people named by initials only), so testers can try looking back at a trip with many moments.

**Testing limit:** testers will not be on a trip, so testing on the last day uses a past moment captured as if live. It can show whether capture is fast and whether the keepsake feels meaningful, not whether people capture while travelling.

## Visual direction (chosen 2026-11-30)

**A book of postcards.** The trip is a book with a map endpaper (the trip's shape, the route, a numbered contents list). Each page is a postcard: the front is the art made from the trip's fragments (then), the back holds the trip's own words and the person's Replies (now). Flipping a card moves between then and now. A card can be taken out to send or print. Combines the pressed book's structure with the postcard deck's front and back. **Card fronts are 3D pop-ups** (chosen 2026-11-30): built with the papercraft skill's 3D harness; tapping a card makes the moment pop up in 3D, tapping again presses it flat. The 2D/CSS version (option B) is the fallback. See the papercraft trial in docs/develop/keepsake-directions.md.

**What stands up** (chosen 2026-11-30): only the moment's own fragments. Each photo becomes a printed card (cut as a scene, or shaped like the object), each quote a slip, each sense note a tag, each sound a leaf; reflections are printed on the floor. The floor's colour, pattern and light come from the AI's reading (mood, warmth, time of day). Setting pieces chosen by the AI from a small designed library are on the later list (first to add if there is time). The pottery-studio trial's hand-designed furniture is only a demo of the material.

**Save as image** (chosen 2026-11-30): a button saves the card's front (a still of the pop-up) and its back as images, which the person sends or prints however they like. No server, addresses or accounts. The person chooses whether the back includes their words: by default the saved back shows only the printing, stamp, postmark and address lines, with two switches, both off, "Include my words from the trip" and "Include my Reply" (chosen 2026-11-30). Built-in sending stays out of scope.

**The card looks like a classic postcard** (chosen 2026-11-30, from the student's reference of a vintage printed postcard):
- It rests as a postcard on a table, slightly crooked, with square corners (never rounded), a paper edge and a shadow. Tapping the picture goes into it (the window grows to the screen and the moment pops up); tapping again folds it flat and steps back out.
- Front: the 3D scene inside a framed picture with a cream margin and a thin printed line; pencil writing in the bottom margin (place on the left, date and time of day on the right).
- Back: the classic divided back. "This space for writing messages" on the left (trip words, then Replies); a printed dividing line; "Post card" and "This space for address only" on the right, with a perforated stamp, a postmark across it and address lines. Printed parts in one ink; handwriting in other colours.
- **Landscape (3:2) by default; the person can switch to portrait (2:3).** In landscape, tapping the message side zooms it in to read and write. In portrait, the back is stacked (message above, address below).
- Address lines (chosen 2026-11-30): "To: me, now" on the first line and the date and time the card is being read on the second, updated every time the card is turned over, so the card always arrives now. A saved image leaves them blank unless the person includes their words.

**Flip sequence** (chosen 2026-11-30): tapping Flip plays one orchestrated motion, so it is always clear the scene lives on a postcard:
1. The pop-up pieces fold flat one after another, nearest first (the reverse of how they rose).
2. The view pulls back from inside the scene until the whole postcard is visible as an object, edges and thickness on the table.
3. The card turns over to show its back.

Flipping back plays the same three beats in reverse: the card turns over, the view moves into the front, the pieces rise.

**One card per moment** (chosen 2026-11-30): each visit gets its own card, so the same place on different days gives separate cards. On the endpaper map, a place visited more than once shows a small stack of cards that fans out when tapped. Details still open: what a sent card includes, and the art on the front.

## Output structure (draft, 2026-11-30, any visual direction)

1. **Fragment rendering:** each fragment is rendered as art on its own, right after capture.
2. **Keepsake:** the rendering of a moment's fragments together.
3. **Trip keepsake:** the visual of the whole trip.
4. **Fix and curate after the trip:** move a fragment to the right moment, correct place or time, delete; choose the main item, reorder, hide from the trip keepsake.
5. **Add from now:** the person can add to the artifact without changing what was made on the trip. Main use case: re-reading a reflection from the trip sets off new feelings, and the person records them.

**Reply (chosen 2026-11-30):** what is added from now is a Reply. It attaches to a moment by default, or to a single fragment when that fragment is what set it off. A Reply is text only. A moment can gather many Replies over time, each dated. How a Reply is shown as different from what was made on the trip depends on the visual direction. Replies to the whole trip are on the later list.

**Principle:** the past can be curated but not rewritten; anything new is added as its own layer from now, so the trip's voice and the everyday self's voice both stay visible.

## How we will know it worked (testing on the last day)

With 2–3 testers these are signals, not statistics. The student's own reaction to their own trip counts as one more data point, labelled as theirs.

| Step | Measure | How |
|---|---|---|
| Capture | Under 30 seconds per fragment | Time each tester's captures |
| Grouping | Moments feel right | "Do these belong together?" Yes or no per moment |
| Look back | It brings the moment back | "Did it bring the moment back?" 1–5, and why (uses the demo trip) |
| Risk check | It doesn't widen the gap | "How do you feel now compared with when you opened it?" Better, same or worse, and why |

## Later list

- **Links by feeling, added at home:** while looking back, the person links moments that felt alike ("these were all slow, alone moments"). This is where Understand comes back in.
- **Links by people:** moments linked by who was there (for example, the pottery teacher). Strong emotionally, but tagging people while travelling breaks the 30-second rule.
- **Noticing without loss** as an entry point.
- **Other meaningful experiences** beyond solo travel (see ADR-0002).
- **What the Carry forward step looks like.**
- **Cutting objects out of their background** with AI (see ADR-0004).
- **More fragment types:** sketch (a quick finger drawing) and feeling (one word for how it felt).
- **Native iOS app:** the final stage, after the web v1 is tested (see ADR-0003).

## Entry point

**v1 entry point for looking back (chosen 2026-11-30, refined by the core concept above):** a missing moment at home. Creating keepsakes happens earlier, during the trip. "Noticing without loss" is on the later list. Reason: it is the only entry point with first-hand evidence (the student's own 11pm moment; reading the A9 essay set one off), and it gives a clear answer to "when would someone open this?"
