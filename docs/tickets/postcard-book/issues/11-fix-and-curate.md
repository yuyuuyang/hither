# 11 Fix and curate

Status: open
Blocked by: 06
Requirements: R28

## What to build
- From a moment: move a fragment to another moment, correct its place or time, delete it (with a confirm step built into the page), choose the moment's main item, hide a fragment from the book.
- Words and renderings made on the trip cannot be edited; anything new goes in a Reply.

## Done when
- [ ] Each of the five actions works and survives a reload.
- [ ] There is no way to edit a trip-time reflection or quote.

## Out of scope
- Undo history beyond the delete confirmation.

## Notes
- Moments are computed from place and time, never stored (ticket 02, `app/src/model/moments.js`). "Move a fragment to another moment" therefore needs a stored override on the fragment (for example `momentOverride: <target moment key>`) that the grouping honours.
- A moment's key is the id of its first-captured fragment. Deleting that fragment would orphan the moment's Replies: re-point them to another fragment in the same moment first (`findMomentForKey` already matches any fragment id in the moment).
