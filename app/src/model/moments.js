// Grouping a Trip's Fragments into Moments (spec R5).
//
// Each Fragment stores the id of its Moment (`momentId`), and each Moment has
// a small record of its own in storage (see records.js `makeMoment`). The id
// is chosen when the Fragment is saved, and chosen again for that Fragment
// alone when its place or time is edited (`chooseMomentFor`). Stored ids keep
// Replies and per-moment choices attached to the right Moment even when one
// Fragment is corrected later.
//
// `groupIntoMoments` is the same rule run over a whole list at once. It is the
// "suggester": it shows what the rule would do and is used by the tests.
//
// This file has no browser code in it, so it can be unit tested with Node.

/** Working value: Fragments this close together count as the same place. */
export const MOMENT_DISTANCE_METRES = 150;

/** Working value: Fragments this close together in time can share a Moment. */
export const MOMENT_GAP_MINUTES = 60;

const GAP_MS = MOMENT_GAP_MINUTES * 60 * 1000;

/**
 * The rule. A Fragment fits a Moment when ALL of these are true:
 *
 * - Time: it is at most MOMENT_GAP_MINUTES from the nearest Fragment in the
 *   Moment. (So "the same place on another day" in the spec really means "a
 *   gap of more than 60 minutes": the same spot after a long break, or the
 *   next day, is a new Moment.)
 * - Place, only when the Fragment has a usable place (map coordinates or a
 *   name) and the Moment has at least one Fragment with a usable place:
 *   - it is the same place (see `samePlace`) as the Moment's first or most
 *     recent Fragment that has a usable place; Fragments with no place are
 *     skipped here, so they never decide what joins next; and
 *   - when it has coordinates, it is within MOMENT_DISTANCE_METRES of the
 *     Moment's centre (the average position), so a long walk cannot chain
 *     one Moment across a whole neighbourhood.
 *
 * A Fragment with no usable place joins on time alone.
 */
export function fitsMoment(fragment, momentFragments) {
  const t = Date.parse(fragment.time);
  if (!Number.isFinite(t) || !momentFragments.length) return false;
  const sorted = momentFragments.slice().sort(compareFragments);
  const nearestGap = Math.min(...sorted.map((f) => Math.abs(Date.parse(f.time) - t)));
  if (!(nearestGap <= GAP_MS)) return false;

  if (!hasPlace(fragment.place)) return true;
  const placed = sorted.filter((f) => hasPlace(f.place));
  if (!placed.length) return true;

  // "Most recent" means the last placed Fragment at or before this one in time;
  // if this one comes first, the earliest placed Fragment.
  const before = placed.filter((f) => Date.parse(f.time) <= t);
  const recent = before.length ? before[before.length - 1] : placed[0];
  if (!samePlace(fragment.place, placed[0].place) && !samePlace(fragment.place, recent.place)) return false;

  if (hasCoords(fragment.place)) {
    const centre = centreOf(sorted);
    if (centre && distanceMetres(fragment.place, centre) > MOMENT_DISTANCE_METRES) return false;
  }
  return true;
}

/**
 * Chooses the Moment for one Fragment that is being saved or edited.
 *
 * @param {object} fragment The Fragment as it will be saved (with its new place and time).
 * @param {object[]} tripFragments The trip's other saved Fragments (this one may be included; it is skipped).
 * @param {string|null} [preferId] Kept when the Fragment still fits it (its
 *   current Moment, when editing), so a small correction does not move it.
 * @returns {string|null} The id of an existing Moment it fits (`preferId` if
 *   it fits, otherwise the one with the nearest Fragment in time), or null when
 *   it needs a Moment of its own.
 */
export function chooseMomentFor(fragment, tripFragments, preferId = null) {
  const byMoment = new Map();
  for (const f of tripFragments) {
    if (!f || f.id === fragment.id || !f.momentId) continue;
    if (!byMoment.has(f.momentId)) byMoment.set(f.momentId, []);
    byMoment.get(f.momentId).push(f);
  }
  if (preferId && byMoment.has(preferId) && fitsMoment(fragment, byMoment.get(preferId))) return preferId;
  const t = Date.parse(fragment.time);
  let best = null;
  let bestGap = Infinity;
  for (const [id, group] of byMoment) {
    if (!fitsMoment(fragment, group)) continue;
    const gap = Math.min(...group.map((f) => Math.abs(Date.parse(f.time) - t)));
    if (gap < bestGap || (gap === bestGap && id < best)) {
      best = id;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * The suggester: runs the rule over a whole list in time order (sorted by
 * `time`, ties by `createdAt`, then `id`). Each Fragment joins the current
 * Moment if it fits (see `fitsMoment`, checked against the previous Fragments
 * of that Moment), otherwise it starts a new one. Deterministic.
 *
 * @returns {Array<{fragments: object[], fragmentIds: string[], start: string, end: string, place: object}>}
 */
export function groupIntoMoments(fragments) {
  const groups = [];
  let current = null;
  for (const fragment of timedAndSorted(fragments)) {
    if (current && Date.parse(fragment.time) - Date.parse(current[current.length - 1].time) <= GAP_MS && fitsMoment(fragment, current)) {
      current.push(fragment);
    } else {
      current = [fragment];
      groups.push(current);
    }
  }
  return groups.map((g) => summarise(g));
}

/**
 * The Moments as stored: Fragments grouped by their `momentId`, in the order
 * they happened (this order is the trip's Route).
 * @param {object[]} fragments One trip's Fragments, each with a momentId.
 * @returns {Array<{id: string, fragments: object[], fragmentIds: string[], start: string, end: string, place: object}>}
 */
export function momentsFromFragments(fragments) {
  const byMoment = new Map();
  for (const f of timedAndSorted(fragments)) {
    if (!f.momentId) continue;
    if (!byMoment.has(f.momentId)) byMoment.set(f.momentId, []);
    byMoment.get(f.momentId).push(f);
  }
  return [...byMoment.entries()]
    .map(([id, group]) => ({ id, ...summarise(group) }))
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || cmp(a.id, b.id));
}

/**
 * Two places are the same when:
 * - both have coordinates and are within MOMENT_DISTANCE_METRES; or
 * - at least one has no coordinates, and their names match (ignoring case and
 *   spaces at the ends). Two places with neither coordinates nor a name match.
 */
export function samePlace(a, b) {
  if (hasCoords(a) && hasCoords(b)) {
    return distanceMetres(a, b) <= MOMENT_DISTANCE_METRES;
  }
  return normName(a) === normName(b);
}

/** A place is usable for grouping when it has coordinates or a name. */
export function hasPlace(p) {
  return hasCoords(p) || !!normName(p);
}

function hasCoords(p) {
  return !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
}

function normName(p) {
  return ((p && p.name) || '').trim().toLowerCase();
}

function centreOf(fragments) {
  const pts = fragments.filter((f) => hasCoords(f.place));
  if (!pts.length) return null;
  return { lat: avg(pts.map((f) => f.place.lat)), lng: avg(pts.map((f) => f.place.lng)) };
}

/** Great-circle distance in metres (haversine formula). */
export function distanceMetres(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function timedAndSorted(fragments) {
  return fragments.filter((f) => f && Number.isFinite(Date.parse(f.time))).slice().sort(compareFragments);
}

function compareFragments(a, b) {
  return (
    Date.parse(a.time) - Date.parse(b.time) ||
    cmp(a.createdAt || '', b.createdAt || '') ||
    cmp(a.id, b.id)
  );
}

function cmp(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function summarise(group) {
  const centre = centreOf(group);
  const named = group.find((f) => normName(f.place));
  return {
    fragments: group,
    fragmentIds: group.map((f) => f.id),
    start: group[0].time,
    end: group[group.length - 1].time,
    place: {
      // The Moment's point on the map: the average of its Fragments' positions.
      lat: centre ? centre.lat : null,
      lng: centre ? centre.lng : null,
      name: named ? named.place.name.trim() : '',
    },
  };
}

function avg(xs) {
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}
