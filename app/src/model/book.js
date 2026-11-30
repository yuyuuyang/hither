// The Trip keepsake, the book (ticket 04, spec R6, R7, R26): the cover's
// colours, the map endpaper's drawing (where each Moment's dot goes, the
// Route, and stacks where a place was visited more than once), and the words
// used in the contents list.
//
// No browser code and no map service: everything is worked out from the
// Moments' own latitude and longitude, so the endpaper works offline and this
// file can be unit tested with Node.
import { MOMENT_DISTANCE_METRES, distanceMetres } from './moments.js';

/** Moments closer than this count as the same place on the map (a stack). */
export const REPEAT_PLACE_METRES = MOMENT_DISTANCE_METRES;

// ---------------------------------------------------------------------------
// Cover colours

/**
 * Two placeholder cover colours, worked out from the trip id so a trip always
 * gets the same ones. Ticket 10 replaces these with the AI's palettes.
 * - cover: the cloth of the cover, dark enough for paper-coloured writing
 * - band: a lighter colour for the band across it
 * @returns {{cover: string, band: string}} hex colours like "#3d4a5c"
 */
export function coverColours(tripId) {
  const n = hashString(String(tripId || ''));
  const hue = n % 360;
  const bandHue = (hue + 30 + ((n >>> 9) % 60)) % 360;
  return {
    cover: hslToHex(hue, 30 + ((n >>> 3) % 15), 24 + ((n >>> 6) % 7)),
    band: hslToHex(bandHue, 22 + ((n >>> 12) % 14), 58 + ((n >>> 15) % 10)),
  };
}

function hashString(text) {
  // FNV-1a, 32 bit: small, fast and stable across browsers.
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const hex = (x) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}

// ---------------------------------------------------------------------------
// Map projection

export function hasCoords(p) {
  return !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
}

/**
 * Places points on a page of `width` x `height`, keeping their real relative
 * positions. Equirectangular: x is longitude times cos(middle latitude), so
 * east-west distances are not stretched; y is latitude, north at the top.
 * The points are scaled evenly (same scale both ways) to fit inside the page
 * less `padding` on every side, and centred. A single point, or points all in
 * one spot, go in the middle. A trip across the 180th meridian is kept
 * together rather than split across the page.
 *
 * @param {Array<{lat: number, lng: number}>} points
 * @returns {Array<{x: number, y: number}>} in the same order
 */
export function projectPoints(points, { width, height, padding = 0 }) {
  if (!points.length) return [];
  const lngs = unwrapLongitudes(points.map((p) => p.lng));
  const lats = points.map((p) => p.lat);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const k = Math.cos((midLat * Math.PI) / 180);
  const raw = points.map((p, i) => ({ x: lngs[i] * k, y: -p.lat }));

  const minX = Math.min(...raw.map((r) => r.x));
  const maxX = Math.max(...raw.map((r) => r.x));
  const minY = Math.min(...raw.map((r) => r.y));
  const maxY = Math.max(...raw.map((r) => r.y));
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const innerW = Math.max(0, width - 2 * padding);
  const innerH = Math.max(0, height - 2 * padding);
  const scale = Math.min(spanX > 0 ? innerW / spanX : Infinity, spanY > 0 ? innerH / spanY : Infinity);
  const s = Number.isFinite(scale) ? scale : 0;
  const offX = (width - spanX * s) / 2;
  const offY = (height - spanY * s) / 2;
  return raw.map((r) => ({ x: offX + (r.x - minX) * s, y: offY + (r.y - minY) * s }));
}

/** Shifts longitudes by 360 where needed so a trip across 180° stays in one piece. */
function unwrapLongitudes(lngs) {
  const min = Math.min(...lngs);
  const max = Math.max(...lngs);
  if (max - min <= 180) return lngs;
  return lngs.map((l) => (l < 0 ? l + 360 : l));
}

// ---------------------------------------------------------------------------
// Places and stacks

/**
 * Groups Moments that are at the same place on the map. Each Moment with
 * coordinates joins the first place whose first Moment is within
 * REPEAT_PLACE_METRES of it; otherwise it starts a new place. A place with two
 * or more Moments is drawn as a stack. Moments without coordinates are left
 * out here (they are listed in the contents only).
 *
 * @param {Array<{place: {lat, lng}}>} moments in Route order
 * @returns {Array<{lat: number, lng: number, indexes: number[]}>} places in
 *   order of first visit; `indexes` are positions in `moments` (Route order).
 *   lat and lng are the average of the place's Moments.
 */
export function groupPlaces(moments, metres = REPEAT_PLACE_METRES) {
  const places = [];
  moments.forEach((m, i) => {
    if (!hasCoords(m && m.place)) return;
    const found = places.find((p) => distanceMetres(p.anchor, m.place) <= metres);
    if (found) found.indexes.push(i);
    else places.push({ anchor: { lat: m.place.lat, lng: m.place.lng }, indexes: [i] });
  });
  return places.map(({ indexes }) => ({
    lat: indexes.reduce((s, i) => s + moments[i].place.lat, 0) / indexes.length,
    lng: indexes.reduce((s, i) => s + moments[i].place.lng, 0) / indexes.length,
    indexes,
  }));
}

/**
 * Moves points apart so no two are closer than `minGap` (centre to centre),
 * so every place keeps a whole tap target. Points that are already far
 * enough apart are not moved. Each round pushes every pair that is too close
 * apart along the line between them, half each; two points in exactly the
 * same spot are pulled apart sideways. Points stay inside the box
 * [minGap / 2, width - minGap / 2] x [minGap / 2, height - minGap / 2] when
 * they can. Deterministic: the same input always gives the same picture.
 * If there are too many places to fit, it does its best in `rounds` rounds.
 *
 * @param {Array<{x: number, y: number}>} points
 * @returns {Array<{x: number, y: number}>} new points, in the same order
 */
export function spreadPoints(points, { minGap, width, height, rounds = 60 }) {
  const out = points.map((p) => ({ x: p.x, y: p.y }));
  if (!(minGap > 0) || out.length < 2) return out;
  const half = minGap / 2;
  const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
  const tooClose = () => {
    for (let i = 0; i < out.length; i += 1) {
      for (let j = i + 1; j < out.length; j += 1) {
        if (Math.hypot(out[j].x - out[i].x, out[j].y - out[i].y) < minGap - 1e-6) return true;
      }
    }
    return false;
  };
  if (!tooClose()) return out;
  for (let r = 0; r < rounds; r += 1) {
    let moved = false;
    for (let i = 0; i < out.length; i += 1) {
      for (let j = i + 1; j < out.length; j += 1) {
        let dx = out[j].x - out[i].x;
        let dy = out[j].y - out[i].y;
        let d = Math.hypot(dx, dy);
        if (d >= minGap - 1e-6) continue;
        if (d < 1e-9) {
          // Same spot: a fixed direction per pair, so the result is stable.
          const a = (j * 2.399963) % (2 * Math.PI); // golden angle
          dx = Math.cos(a);
          dy = Math.sin(a);
          d = 1;
        }
        // A little extra, so rounding does not leave pairs a hair too close.
        const push = (minGap - Math.hypot(out[j].x - out[i].x, out[j].y - out[i].y)) / 2 + 0.01;
        out[i].x -= (dx / d) * push;
        out[i].y -= (dy / d) * push;
        out[j].x += (dx / d) * push;
        out[j].y += (dy / d) * push;
        moved = true;
      }
    }
    for (const p of out) {
      if (Number.isFinite(width)) p.x = clamp(p.x, half, width - half);
      if (Number.isFinite(height)) p.y = clamp(p.y, half, height - half);
    }
    if (!moved) break;
  }
  return out;
}

/**
 * Everything the endpaper needs to draw the map.
 * `minGap` (drawing units): places closer than this are nudged apart (see
 * `spreadPoints`) so each keeps a whole tap target; 0 turns it off.
 * @returns {{
 *   places: Array<{x, y, indexes: number[], stack: boolean}>,
 *   route: Array<{x, y}>,      // one point per mapped Moment, in time order
 *   unmapped: number[],        // indexes of Moments with no coordinates
 * }}
 */
export function layoutMap(moments, { width, height, padding, minGap = 0 }) {
  const places = groupPlaces(moments);
  const xy = spreadPoints(projectPoints(places, { width, height, padding }), { minGap, width, height });
  const placeOf = new Map();
  places.forEach((p, pi) => p.indexes.forEach((i) => placeOf.set(i, pi)));
  const route = [];
  const unmapped = [];
  moments.forEach((m, i) => {
    if (!placeOf.has(i)) { unmapped.push(i); return; }
    const pt = xy[placeOf.get(i)];
    const last = route[route.length - 1];
    // Two Moments in a row at the same place: no zero-length step in the line.
    if (!last || last.x !== pt.x || last.y !== pt.y) route.push({ x: pt.x, y: pt.y });
  });
  return {
    places: places.map((p, pi) => ({ ...xy[pi], indexes: p.indexes, stack: p.indexes.length > 1 })),
    route,
    unmapped,
  };
}

/**
 * The Route as an SVG path: one gently bowed leg per step, each bending to
 * its left. A walk there and back again (A to B, then B to A) then shows as
 * two separate dashed curves instead of one line drawn over itself.
 * @param {Array<{x, y}>} points the route in time order
 * @returns {string} SVG path data ("" for fewer than 2 points)
 */
export function routePath(points, bow = 0.12, maxBow = 16) {
  if (points.length < 2) return '';
  const f = (v) => Math.round(v * 10) / 10;
  let d = `M${f(points[0].x)} ${f(points[0].y)}`;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const off = Math.min(maxBow, len * bow);
    // Perpendicular to the leg, to its left as you travel (y points down).
    const cx = (a.x + b.x) / 2 + (dy / len) * off;
    const cy = (a.y + b.y) / 2 - (dx / len) * off;
    d += ` Q${f(cx)} ${f(cy)} ${f(b.x)} ${f(b.y)}`;
  }
  return d;
}

// ---------------------------------------------------------------------------
// Words for the contents list

/** "morning", "afternoon", "evening" or "night" for an hour of the day (0-23). */
export function timeOfDay(hour) {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

/** The hour (0-23) of a stored time in its own zone (minutes east of UTC). */
export function localHour(iso, tzOffsetMinutes) {
  const offset = Number.isFinite(tzOffsetMinutes) ? tzOffsetMinutes : -new Date(iso).getTimezoneOffset();
  return new Date(Date.parse(iso) + offset * 60000).getUTCHours();
}

/** A Moment's place name for lists: its name, else "Map point …", else "Place not named". */
export function placeLabel(place) {
  if (place && place.name) return place.name;
  if (hasCoords(place)) return `Map point ${place.lat.toFixed(4)}, ${place.lng.toFixed(4)}`;
  return 'Place not named';
}
