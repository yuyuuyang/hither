// Saving a Fragment together with its Moment (spec R5, R28).
// Choosing the Moment needs the trip's other Fragments, so it happens here,
// next to storage, rather than in the screens.
//
// `planSave` works out every change (no storage, so it is unit tested), and
// `saveFragment` reads what it needs, then writes all the changes in one
// transaction (db.js `saveChanges`): either everything is saved or nothing is.
//
// Known limit, by design: removing or moving a Fragment that was the only
// link between two parts of a Moment (a "bridging" Fragment, for example the
// one in the middle of a walk) does not split the Moment. The others keep
// their stored momentId, so Replies and choices about the Moment stay put.
// The person can move a Fragment to another Moment by hand (ticket 11).
import { chooseMomentFor } from '../model/moments.js';
import { makeMoment, newId } from '../model/records.js';
import * as db from './db.js';

/**
 * Works out how to save a new or edited Fragment and give it its Moment:
 * - a Moment it fits (see moments.js `fitsMoment`); when editing, it stays in
 *   its current Moment if it still fits there;
 * - otherwise a new Moment, except that a Fragment that was alone in its
 *   Moment keeps that Moment's id (so its Replies stay with it). A new Moment
 *   gets `newMomentId` when given, otherwise a fresh id.
 *
 * When an edit moves the Fragment to another Moment:
 * - Replies about this Fragment (`fragmentId === fragment.id`) move with it;
 * - if the old Moment's main item was this Fragment, the old Moment's
 *   `mainFragmentId` is cleared;
 * - if the old Moment is left empty, all its Replies move with the Fragment
 *   and the empty Moment record is removed.
 *
 * @param {object} fragment the Fragment as it will be saved (an edit keeps its old momentId here)
 * @param {object} trip what is stored for the trip now
 * @param {object[]} trip.fragments the trip's Fragments (this one may be included; it is skipped)
 * @param {object[]} trip.replies the trip's Replies
 * @param {object[]} trip.moments the trip's Moment records
 * @param {object} [opts]
 * @param {string} [opts.newMomentId] the id for a new Moment, if one is needed
 * @returns {{saved: object, changes: {fragments: object[], moments: object[], deleteMomentIds: string[], replies: object[]}}}
 */
export function planSave(fragment, { fragments, replies, moments }, { newMomentId = null, choice = null } = {}) {
  const others = fragments.filter((f) => f.id !== fragment.id);
  const records = new Map(moments.map((m) => [m.id, m]));
  const oldId = fragment.momentId || null;
  const oldHasOthers = !!oldId && others.some((f) => f.momentId === oldId);
  const changes = { fragments: [], moments: [], deleteMomentIds: [], replies: [] };

  // `choice` is the person's own pick on the capture form ("Change"): a Moment id, or 'new'.
  // A Fragment whose Moment the person chose stays there when its place or time is edited later.
  let target;
  if (choice === 'new') target = newMomentId || newId();
  else if (choice && (records.has(choice) || others.some((f) => f.momentId === choice))) target = choice;
  else if (fragment.momentChosen && oldId) target = oldId;
  else target = chooseMomentFor(fragment, others, oldId);
  if (!target) target = oldId && !oldHasOthers ? oldId : (newMomentId || newId());
  // Make sure the Moment has its record (a new Moment, or fragments from before version 2).
  if (!records.has(target)) changes.moments.push(makeMoment({ tripId: fragment.tripId, id: target }));

  const saved = { ...fragment, momentId: target, ...(choice ? { momentChosen: true } : {}) };
  changes.fragments.push(saved);

  if (oldId && oldId !== target) {
    if (!oldHasOthers) {
      // The old Moment is empty now: all its Replies go with the Fragment.
      for (const r of replies) {
        if (r.momentId === oldId || r.fragmentId === fragment.id) changes.replies.push({ ...r, momentId: target });
      }
      if (records.has(oldId)) changes.deleteMomentIds.push(oldId);
    } else {
      // Others stay behind: only the Replies about this Fragment go with it.
      for (const r of replies) {
        if (r.fragmentId === fragment.id && r.momentId !== target) changes.replies.push({ ...r, momentId: target });
      }
      const old = records.get(oldId);
      if (old && old.mainFragmentId === fragment.id) changes.moments.push({ ...old, mainFragmentId: null });
    }
  }
  return { saved, changes };
}

/**
 * Saves a new or edited Fragment and gives it its Moment (see `planSave`).
 * @param {object} fragment
 * @param {object} [opts]
 * @param {string} [opts.newMomentId] the id for a new Moment, if one is needed
 * @param {object} [opts.store] storage (db.js); tests pass an in-memory one
 * @returns {Promise<object>} the Fragment as saved, with its momentId
 */
export async function saveFragment(fragment, { newMomentId = null, choice = null, store = db } = {}) {
  const [fragments, replies, moments] = await Promise.all([
    store.listFragments(fragment.tripId),
    store.listReplies(fragment.tripId),
    store.listMoments(fragment.tripId),
  ]);
  const { saved, changes } = planSave(fragment, { fragments, replies, moments }, { newMomentId, choice });
  await store.saveChanges(changes);
  return saved;
}

/**
 * Gives a Moment to any of the trip's Fragments that have none yet (records
 * saved before version 2), in time order. A new Moment takes the id of the
 * first Fragment in it, as ticket 02 did (its Replies were keyed by that id),
 * so old Replies stay attached and running this twice gives the same ids.
 * Returns true if anything changed.
 */
export async function assignMissingMoments(tripId, { store = db } = {}) {
  const missing = (await store.listFragments(tripId))
    .filter((f) => !f.momentId && Number.isFinite(Date.parse(f.time)))
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  for (const f of missing) await saveFragment(f, { newMomentId: f.id, store });
  return missing.length > 0;
}
