// When a Moment becomes its postcard (ADR-0007, ticket 18). A Moment is open while the person is at a place; it
// seals when they move on. A web app cannot see that while closed, so the rules run when a fragment is saved and
// when the route opens. Times are the real capture clock (fragment.createdAt), not the fragment's own time (which
// can be a photo's date or a corrected time).

export const OPEN_FOR_MS = 60 * 60 * 1000;          // an hour after the last capture, the Moment has ended
export const QUIET_AFTER_MS = 12 * 60 * 60 * 1000;   // sealed this long after its last capture: no reveal, it is old

const lastCapture = (moment) => Math.max(...moment.fragments.map((f) => Date.parse(f.createdAt || f.time) || 0));

/**
 * Which open Moments to seal now.
 * @param {{id: string, fragments: object[]}[]} moments the trip's Moments
 * @param {Map<string, object>} records Moment records by id ({sealedAt?})
 * @param {{now?: number, savedInto?: string}} opts savedInto: a fragment was just saved into this Moment, so every
 *   other open Moment has ended
 * @returns {{id: string, quiet: boolean}[]} quiet: sealed long after it ended, so it is not revealed
 */
export function dueToSeal(moments, records, { now = Date.now(), savedInto = null } = {}) {
  const out = [];
  for (const m of moments) {
    if (records.get(m.id)?.sealedAt || m.id === savedInto) continue;
    const age = now - lastCapture(m);
    if (savedInto || age > OPEN_FOR_MS) out.push({ id: m.id, quiet: age > QUIET_AFTER_MS });
  }
  return out;
}

/** The record of a Moment once sealed. revealed: whether the route has shown it becoming its postcard. */
export const sealed = (record, { now = Date.now(), quiet = false } = {}) => ({ ...record, sealedAt: new Date(now).toISOString(), revealed: quiet });
