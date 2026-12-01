// The book's map (ticket 04): projection, stacks for repeat places, cover
// colours and the words in the contents list. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  momentName, projectPoints, groupPlaces, layoutMap, routePath, coverColours, BOOKCLOTHS, timeOfDay, localHour, placeLabel, spreadPoints,
  REPEAT_PLACE_METRES,
} from '../src/model/book.js';

const close = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const box = { width: 300, height: 200, padding: 20 };

test('projection: north is up, east is right, and points fit inside the padding', () => {
  const pts = projectPoints([
    { lat: 35.0, lng: 135.7 },  // south-west
    { lat: 35.1, lng: 135.8 },  // north-east
  ], box);
  assert.ok(pts[1].x > pts[0].x, 'east is to the right');
  assert.ok(pts[1].y < pts[0].y, 'north is up');
  for (const p of pts) {
    assert.ok(p.x >= 20 - 1e-9 && p.x <= 280 + 1e-9);
    assert.ok(p.y >= 20 - 1e-9 && p.y <= 180 + 1e-9);
  }
});

test('projection: corrects longitude for latitude (no east-west stretch)', () => {
  // At 60 degrees north, one degree of longitude is half as long as one of latitude.
  const [o, north, east] = projectPoints([
    { lat: 60, lng: 10 }, { lat: 61, lng: 10 }, { lat: 60, lng: 11 },
  ], { width: 1000, height: 1000, padding: 0 });
  const dNorth = Math.hypot(north.x - o.x, north.y - o.y);
  const dEast = Math.hypot(east.x - o.x, east.y - o.y);
  // The middle latitude is 60.5, so the ratio is cos(60.5 degrees), about 0.49.
  assert.ok(close(dEast / dNorth, Math.cos((60.5 * Math.PI) / 180), 1e-9));
});

test('projection: scales evenly and centres the shape on the page', () => {
  // A wide trip: the width limits the scale, and the shape is centred up and down.
  const pts = projectPoints([{ lat: 0, lng: 0 }, { lat: 0, lng: 2 }, { lat: 0.5, lng: 1 }], box);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  assert.ok(close(Math.min(...xs), 20) && close(Math.max(...xs), 280), 'fills the width less padding');
  assert.ok(close((Math.min(...ys) + Math.max(...ys)) / 2, 100), 'centred vertically');
  // Even scale: 2 degrees across = 260 units, so 0.5 degrees north = 65 units.
  assert.ok(close(Math.max(...ys) - Math.min(...ys), 65, 0.01));
});

test('projection: one point, or points in one spot, go in the middle', () => {
  assert.deepEqual(projectPoints([{ lat: 35, lng: 135 }], box), [{ x: 150, y: 100 }]);
  const same = projectPoints([{ lat: 35, lng: 135 }, { lat: 35, lng: 135 }], box);
  assert.deepEqual(same, [{ x: 150, y: 100 }, { x: 150, y: 100 }]);
  assert.deepEqual(projectPoints([], box), []);
});

test('projection: a trip across the 180th meridian stays together', () => {
  const [fiji, samoa] = projectPoints([{ lat: -17, lng: 179 }, { lat: -17, lng: -179 }], box);
  // Only 2 degrees apart, so they sit side by side, Samoa to the east.
  assert.ok(samoa.x > fiji.x);
  assert.ok(close(fiji.x, 20) && close(samoa.x, 280));
});

// Demo-like data: 6 moments across 4 places in Kyoto; Gion is visited 3 times,
// once on another day. Route order is the array order.
const GION = { lat: 35.0037, lng: 135.7788, name: 'Gion corner' };
const GION_NEAR = { lat: 35.0040, lng: 135.7795, name: 'Gion corner' }; // about 70 m away
const INARI = { lat: 34.9671, lng: 135.7727, name: 'Fushimi Inari' };
const ARASHI = { lat: 35.0094, lng: 135.6668, name: 'Arashiyama' };
const KIYO = { lat: 34.9949, lng: 135.7850, name: 'Kiyomizu' };
const demo = [GION, INARI, GION_NEAR, ARASHI, GION, KIYO].map((place) => ({ place }));

test('stacks: a place visited more than once is one place with all its moments', () => {
  const places = groupPlaces(demo);
  assert.equal(places.length, 4);
  assert.deepEqual(places.map((p) => p.indexes), [[0, 2, 4], [1], [3], [5]]);
  assert.equal(places.filter((p) => p.indexes.length > 1).length, 1);
  // The stack sits at the average of its moments.
  assert.ok(close(places[0].lat, (GION.lat * 2 + GION_NEAR.lat) / 3));
});

test('stacks: just over the distance is a separate place', () => {
  assert.equal(REPEAT_PLACE_METRES, 150);
  const a = { place: { lat: 35, lng: 135 } };
  const b = { place: { lat: 35 + 0.0014, lng: 135 } }; // about 156 m north
  const c = { place: { lat: 35 + 0.0012, lng: 135 } }; // about 133 m north
  assert.equal(groupPlaces([a, b]).length, 2);
  assert.equal(groupPlaces([a, c]).length, 1);
});

test('layout: 6 moments, 4 places, one stack, route in time order, unmapped listed', () => {
  const withUnplaced = [...demo, { place: { lat: null, lng: null, name: 'Train' } }];
  const map = layoutMap(withUnplaced, { width: 320, height: 240, padding: 28 });
  assert.equal(map.places.length, 4);
  assert.deepEqual(map.places.map((p) => p.stack), [true, false, false, false]);
  assert.deepEqual(map.unmapped, [6]);
  // The route visits the places in time order: Gion, Inari, Gion, Arashiyama, Gion, Kiyomizu.
  const at = (pi) => ({ x: map.places[pi].x, y: map.places[pi].y });
  assert.deepEqual(map.route, [at(0), at(1), at(0), at(2), at(0), at(3)]);
});

test('layout: two moments in a row at one place make no zero-length step', () => {
  const map = layoutMap([{ place: GION }, { place: GION }, { place: INARI }], box);
  assert.equal(map.route.length, 2);
});

test('cover cloth: the same every time for a trip, always from the fixed set of bookcloths', () => {
  assert.ok(BOOKCLOTHS.length >= 6 && BOOKCLOTHS.length <= 8);
  const a = coverColours('trip-a');
  assert.deepEqual(coverColours('trip-a'), a);
  assert.match(a.cover, /^#[0-9a-f]{6}$/);
  assert.match(a.band, /^#[0-9a-f]{6}$/);
  const ids = Array.from({ length: 60 }, (_, i) => `trip-${i}`).concat(['x', 'Japan', '123e4567-e89b-12d3-a456-426614174000']);
  const used = new Set();
  for (const id of ids) {
    const c = coverColours(id);
    assert.ok(BOOKCLOTHS.some((b) => b.cover === c.cover && b.band === c.band && b.name === c.name), id);
    used.add(c.name);
  }
  // Different trips get different cloths (not every trip the same one).
  assert.ok(used.size >= 5, [...used].join(', '));
  // Changing the returned object does not change the set.
  coverColours('trip-a').cover = '#123456';
  assert.deepEqual(coverColours('trip-a'), a);
});

test('cover cloths are deep enough to read as cloth behind a cream label (lightness under 40%)', () => {
  for (const { cover, band } of BOOKCLOTHS) {
    for (const hex of [cover, band]) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      assert.ok((Math.max(r, g, b) + Math.min(r, g, b)) / 2 / 255 < 0.4, hex);
    }
  }
});

test('words for the contents list', () => {
  assert.equal(timeOfDay(6), 'morning');
  assert.equal(timeOfDay(13), 'afternoon');
  assert.equal(timeOfDay(19), 'evening');
  assert.equal(timeOfDay(23), 'night');
  assert.equal(timeOfDay(2), 'night');
  // 05:00 UTC is 14:00 in Japan (540 minutes east).
  assert.equal(localHour('2026-04-03T05:00:00.000Z', 540), 14);
  assert.equal(placeLabel({ name: 'Gion corner', lat: 1, lng: 2 }), 'Gion corner');
  assert.equal(placeLabel({ name: '', lat: 35.00371, lng: 135.77884 }), 'Map point 35.0037, 135.7788');
  assert.equal(placeLabel({ name: '', lat: null, lng: null }), 'Place not named');
});

test('route path: one leg per step, and a return leg bows the other way', () => {
  assert.equal(routePath([{ x: 0, y: 0 }]), '');
  const d = routePath([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0 }]);
  assert.equal((d.match(/Q/g) || []).length, 2);
  // Going east the leg bows up (north); coming back west it bows down.
  const ys = [...d.matchAll(/Q[-\d.]+ ([-\d.]+)/g)].map((m) => Number(m[1]));
  assert.ok(ys[0] < 0 && ys[1] > 0, d);
});

// --- nudging overlapping places apart (44 px tap targets) -------------------

const minDistance = (pts) => {
  let m = Infinity;
  for (let i = 0; i < pts.length; i += 1) for (let j = i + 1; j < pts.length; j += 1) m = Math.min(m, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  return m;
};

test('spread: places closer than the gap are nudged apart; far ones do not move', () => {
  const opts = { minGap: 48, width: 320, height: 240 };
  const far = [{ x: 40, y: 40 }, { x: 200, y: 150 }];
  assert.deepEqual(spreadPoints(far, opts), far, 'nothing to do');
  const near = spreadPoints([{ x: 150, y: 100 }, { x: 160, y: 104 }, { x: 40, y: 200 }], opts);
  assert.ok(minDistance(near) >= 48 - 1e-6, String(minDistance(near)));
  assert.ok(near[0].x < near[1].x, 'they keep their order east to west');
});

test('spread: points in exactly one spot are pulled apart, the same way every time', () => {
  const opts = { minGap: 48, width: 320, height: 240 };
  const pts = [{ x: 160, y: 120 }, { x: 160, y: 120 }, { x: 160, y: 120 }];
  const a = spreadPoints(pts, opts);
  assert.ok(minDistance(a) >= 48 - 1e-6, String(minDistance(a)));
  assert.deepEqual(spreadPoints(pts, opts), a, 'deterministic');
  assert.deepEqual(pts[0], { x: 160, y: 120 }, 'the input is not changed');
});

test('spread: nudged places stay inside the map', () => {
  const pts = spreadPoints([{ x: 2, y: 2 }, { x: 6, y: 4 }, { x: 318, y: 238 }, { x: 316, y: 236 }], { minGap: 48, width: 320, height: 240 });
  for (const p of pts) assert.ok(p.x >= 24 - 1e-9 && p.x <= 296 + 1e-9 && p.y >= 24 - 1e-9 && p.y <= 216 + 1e-9, JSON.stringify(p));
  assert.ok(minDistance(pts) >= 48 - 1e-6);
});

test('layout: with minGap, every place on a crowded demo map keeps a whole tap target, and the route follows the pins', () => {
  // Gion and a spot 200 m away: separate places, but on a city-wide map almost on top of each other.
  const NEAR_GION = { lat: 35.0055, lng: 135.7788, name: 'Yasaka shrine' };
  const moments = [...demo, { place: NEAR_GION }].map((m) => m);
  const plain = layoutMap(moments, { width: 320, height: 240, padding: 30 });
  assert.ok(minDistance(plain.places) < 44, 'without nudging two pins overlap');
  const map = layoutMap(moments, { width: 320, height: 240, padding: 30, minGap: 48 });
  assert.equal(map.places.length, 5);
  assert.ok(minDistance(map.places) >= 48 - 1e-6, String(minDistance(map.places)));
  const pinXY = new Set(map.places.map((p) => `${p.x},${p.y}`));
  for (const r of map.route) assert.ok(pinXY.has(`${r.x},${r.y}`), 'each route point is a pin');
});

test('momentName: the name given, else the time of day, never coordinates', () => {
  const m = (name, iso) => ({ start: iso, place: { name: '', lat: 1, lng: 2 }, fragments: [{ place: { name, lat: 1, lng: 2 }, tzOffsetMinutes: 0 }] });
  assert.equal(momentName(m('Gion corner', '2026-04-03T18:00:00Z')), 'Gion corner');
  assert.equal(momentName(m('', '2026-04-03T18:00:00Z')), 'An evening stop');
  assert.equal(momentName(m('', '2026-04-03T08:00:00Z')), 'A morning stop');
});
