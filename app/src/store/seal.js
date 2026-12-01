// Seals Moments on the phone (ADR-0007, ticket 18); the rules are in src/model/seal.js.
import { momentsFromFragments } from '../model/moments.js';
import { makeMoment } from '../model/records.js';
import { dueToSeal, sealed } from '../model/seal.js';
import * as db from './db.js';

/** Seals the trip's Moments that have ended. savedInto: a fragment was just saved there. Returns the sealed ids. */
export async function sealDue(tripId, { savedInto = null, now = Date.now(), quietAll = false } = {}) {
  const moments = momentsFromFragments(await db.listFragments(tripId));
  const records = new Map((await db.listMoments(tripId)).map((m) => [m.id, m]));
  const due = quietAll
    ? moments.filter((m) => !records.get(m.id)?.sealedAt).map((m) => ({ id: m.id, quiet: true }))
    : dueToSeal(moments, records, { now, savedInto });
  for (const { id, quiet } of due) await db.putMoment(sealed(records.get(id) || makeMoment({ tripId, id }), { now, quiet }));
  return due.map((d) => d.id);
}

/** "Seal it now": one Moment, revealed on the route. */
export async function sealNow(tripId, momentId) {
  const rec = (await db.getMoment(momentId)) || makeMoment({ tripId, id: momentId });
  if (!rec.sealedAt) await db.putMoment(sealed(rec));
}

/** The route has shown this Moment becoming its postcard. */
export async function markRevealed(momentId) {
  const rec = await db.getMoment(momentId);
  if (rec) await db.putMoment({ ...rec, revealed: true });
}
