// Saving a Fragment together with its Moment (spec R5).
// Choosing the Moment needs the trip's other Fragments, so it happens here,
// next to storage, rather than in the screens.
import { chooseMomentFor } from '../model/moments.js';
import { makeMoment } from '../model/records.js';
import * as db from './db.js';

/**
 * Saves a new or edited Fragment and gives it its Moment:
 * - a Moment it fits (see moments.js `fitsMoment`); when editing, it stays in
 *   its current Moment if it still fits there;
 * - otherwise a new Moment, except that a Fragment that was alone in its
 *   Moment keeps that Moment's id (so its Replies stay with it).
 * When an edit leaves the old Moment empty, the old Moment's Replies move with
 * the Fragment and the empty Moment record is removed.
 * @returns {Promise<object>} the Fragment as saved, with its momentId
 */
export async function saveFragment(fragment) {
  const others = (await db.listFragments(fragment.tripId)).filter((f) => f.id !== fragment.id);
  const oldId = fragment.momentId || null;
  const oldHasOthers = !!oldId && others.some((f) => f.momentId === oldId);

  let target = chooseMomentFor(fragment, others, oldId);
  if (!target) {
    if (oldId && !oldHasOthers) {
      target = oldId;
    } else {
      const moment = makeMoment({ tripId: fragment.tripId });
      await db.putMoment(moment);
      target = moment.id;
    }
  }
  // Make sure the Moment has its record (fragments from before version 2).
  if (!(await db.getMoment(target))) await db.putMoment(makeMoment({ tripId: fragment.tripId, id: target }));

  const saved = { ...fragment, momentId: target };
  await db.putFragment(saved);

  if (oldId && oldId !== target && !oldHasOthers) {
    const replies = (await db.listReplies(fragment.tripId)).filter((r) => r.momentId === oldId);
    for (const r of replies) await db.putReply({ ...r, momentId: target });
    await db.deleteMoment(oldId);
  }
  return saved;
}

/**
 * Gives a Moment to any of the trip's Fragments that have none yet (records
 * saved before version 2), in time order. Returns true if anything changed.
 */
export async function assignMissingMoments(tripId) {
  const missing = (await db.listFragments(tripId))
    .filter((f) => !f.momentId && Number.isFinite(Date.parse(f.time)))
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  for (const f of missing) await saveFragment(f);
  return missing.length > 0;
}
