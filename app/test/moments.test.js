// Run with: npm test   (uses Node's built-in test runner, no extra packages)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  groupIntoMoments, chooseMomentFor, momentsFromFragments, fitsMoment, distanceMetres,
  MOMENT_DISTANCE_METRES, MOMENT_GAP_MINUTES,
} from '../src/model/moments.js';
import { makeFragment } from '../src/model/records.js';

// A spot in Kyoto, and another about 2 km north of it.
const SPOT = { lat: 35.0037, lng: 135.7788, name: 'Gion corner' };
const FAR = { lat: 35.0217, lng: 135.7788, name: 'Shimogamo' };
const NEARBY = { lat: 35.0037 + 0.0009, lng: 135.7788, name: '' }; // about 100 m north

let n = 0;
function frag(place, time, extra = {}) {
  n += 1;
  return makeFragment({
    id: `f${n}`, tripId: 't1', type: 'reflection', text: `note ${n}`,
    place, time, createdAt: `2026-04-0${Math.min(n, 9)}T00:00:00.000Z`, ...extra,
  });
}

test('working values are named constants', () => {
  assert.equal(MOMENT_DISTANCE_METRES, 150);
  assert.equal(MOMENT_GAP_MINUTES, 60);
});

test('ticket example: 3 close fragments, same spot next day, 2 km away', () => {
  const a = frag(SPOT, '2026-04-03T14:00:00+09:00');
  const b = frag(SPOT, '2026-04-03T14:10:00+09:00');
  const c = frag(SPOT, '2026-04-03T14:20:00+09:00');
  const nextDay = frag(SPOT, '2026-04-04T14:00:00+09:00');
  const far = frag(FAR, '2026-04-03T14:30:00+09:00');

  assert.ok(distanceMetres(SPOT, FAR) > 1900 && distanceMetres(SPOT, FAR) < 2100);

  // Shuffled input must give the same answer.
  const moments = groupIntoMoments([far, c, nextDay, a, b]);
  assert.equal(moments.length, 3);
  assert.deepEqual(moments.map((m) => m.fragmentIds), [
    [a.id, b.id, c.id],
    [far.id],
    [nextDay.id],
  ]);
  assert.equal(moments[0].place.name, 'Gion corner');
});

test('chaining: joins if close to the moment\'s first or last fragment', () => {
  const a = frag(SPOT, '2026-04-05T10:00:00+09:00');
  const b = frag(NEARBY, '2026-04-05T10:30:00+09:00'); // ~100 m: joins
  const c = frag(SPOT, '2026-04-05T11:25:00+09:00');   // 55 min after b: joins
  const d = frag(SPOT, '2026-04-05T12:26:00+09:00');   // 61 min after c: new moment
  const moments = groupIntoMoments([a, b, c, d]);
  assert.deepEqual(moments.map((m) => m.fragmentIds), [[a.id, b.id, c.id], [d.id]]);
});

test('places without coordinates group by name', () => {
  const a = frag({ name: 'Tea house' }, '2026-04-07T10:00:00+09:00');
  const b = frag({ name: ' tea house ' }, '2026-04-07T10:20:00+09:00');
  const c = frag({ name: 'Station' }, '2026-04-07T10:30:00+09:00');
  const moments = groupIntoMoments([a, b, c]);
  assert.deepEqual(moments.map((m) => m.fragmentIds), [[a.id, b.id], [c.id]]);
  assert.equal(moments[0].place.lat, null);
});

test('empty trip has no moments', () => {
  assert.deepEqual(groupIntoMoments([]), []);
});

// Review fix 2: a fragment with no place must not decide what joins next.
test('a fragment with no place joins on time but does not bridge to a far place', () => {
  const a = frag(SPOT, '2026-04-08T10:00:00+09:00');
  const none = frag({}, '2026-04-08T10:10:00+09:00');
  const c = frag(FAR, '2026-04-08T10:20:00+09:00'); // 2 km away
  const moments = groupIntoMoments([a, none, c]);
  assert.deepEqual(moments.map((m) => m.fragmentIds), [[a.id, none.id], [c.id]]);
});

// Review fix 3: a slow walk must not chain one moment across a neighbourhood.
test('drift: a walk in 120 m steps does not stay one moment', () => {
  const step = 0.00108; // about 120 m of latitude
  const walk = [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
    frag({ lat: SPOT.lat + i * step, lng: SPOT.lng, name: '' }, `2026-04-09T10:${String(i * 5).padStart(2, '0')}:00+09:00`));
  const moments = groupIntoMoments(walk);
  assert.ok(moments.length > 1, 'the walk is split');
  for (const m of moments) {
    for (const f of m.fragments) {
      assert.ok(distanceMetres(f.place, m.place) <= MOMENT_DISTANCE_METRES, 'every fragment is near its moment centre');
    }
  }
});

// Review fix 1: stored moment ids, chosen per fragment.
function withMoment(f, momentId) { return { ...f, momentId }; }

test('chooseMomentFor: joins a moment it fits, otherwise none', () => {
  const a = withMoment(frag(SPOT, '2026-04-10T10:00:00+09:00'), 'm1');
  const b = withMoment(frag(FAR, '2026-04-10T10:30:00+09:00'), 'm2');
  const near = frag(SPOT, '2026-04-10T10:20:00+09:00');
  assert.equal(chooseMomentFor(near, [a, b]), 'm1');
  const later = frag(SPOT, '2026-04-10T13:00:00+09:00');
  assert.equal(chooseMomentFor(later, [a, b]), null);
  const nowhere = frag({}, '2026-04-10T10:31:00+09:00');
  assert.equal(chooseMomentFor(nowhere, [a, b]), 'm2', 'no place: nearest in time');
});

test('editing time moves a fragment to the other moment; the first fragment of a moment can move without taking the moment along', () => {
  const a = withMoment(frag(SPOT, '2026-04-11T10:00:00+09:00'), 'm1');
  const b = withMoment(frag(SPOT, '2026-04-11T10:20:00+09:00'), 'm1');
  const c = withMoment(frag(SPOT, '2026-04-12T10:00:00+09:00'), 'm2');
  // Correct a's time to the next day: it leaves m1 (b stays in m1) and joins m2.
  const edited = { ...a, time: '2026-04-12T10:15:00+09:00' };
  const momentId = chooseMomentFor(edited, [a, b, c], a.momentId);
  assert.equal(momentId, 'm2');
  const moments = momentsFromFragments([{ ...edited, momentId }, b, c]);
  assert.deepEqual(moments.map((m) => [m.id, m.fragmentIds]), [['m1', [b.id]], ['m2', [c.id, edited.id]]]);
});

test('editing place moves a fragment to the other moment', () => {
  const a = withMoment(frag({ name: 'Tea house' }, '2026-04-13T10:00:00+09:00'), 'm1');
  const c = withMoment(frag({ name: 'Tea house' }, '2026-04-13T10:05:00+09:00'), 'm1');
  const b = withMoment(frag({ name: 'Station' }, '2026-04-13T10:10:00+09:00'), 'm2');
  // a was really taken at the station: renaming its place moves it.
  const fixed = { ...a, place: { lat: null, lng: null, name: 'Station' } };
  assert.equal(chooseMomentFor(fixed, [a, b, c], 'm1'), 'm2');
  // A place with no match anywhere needs a moment of its own.
  const elsewhere = { ...a, place: { lat: null, lng: null, name: 'Harbour' } };
  assert.equal(chooseMomentFor(elsewhere, [a, b, c], 'm1'), null);
});

test('chooseMomentFor keeps the current moment when it still fits', () => {
  const a = withMoment(frag(SPOT, '2026-04-14T10:00:00+09:00'), 'm1');
  const b = withMoment(frag(SPOT, '2026-04-14T10:40:00+09:00'), 'm2'); // overlapping moments
  const c = withMoment(frag(SPOT, '2026-04-14T10:15:00+09:00'), 'm1');
  const nudged = { ...c, time: '2026-04-14T10:35:00+09:00' }; // now nearer b, but still fits m1
  assert.equal(chooseMomentFor(nudged, [a, b, c], 'm1'), 'm1');
  assert.equal(chooseMomentFor(nudged, [a, b, c]), 'm2');
});

test('fitsMoment: time gap is checked against the nearest fragment, before or after', () => {
  const a = frag(SPOT, '2026-04-15T10:00:00+09:00');
  assert.equal(fitsMoment(frag(SPOT, '2026-04-15T09:01:00+09:00'), [a]), true);
  assert.equal(fitsMoment(frag(SPOT, '2026-04-15T08:59:00+09:00'), [a]), false);
});

test('momentsFromFragments orders moments by when they started', () => {
  const x = withMoment(frag(SPOT, '2026-04-16T12:00:00+09:00'), 'late');
  const y = withMoment(frag(FAR, '2026-04-16T09:00:00+09:00'), 'early');
  assert.deepEqual(momentsFromFragments([x, y]).map((m) => m.id), ['early', 'late']);
});
