// Tests for records and times (ticket 03 and the ticket 02 review fixes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFragment, makeMoment, makeReply, withFragmentDefaults, withReplyDefaults } from '../src/model/records.js';
import { normaliseTime, toLocalInputValue, fromLocalInputValue, formatInZone } from '../src/model/time.js';

test('fragment time is stored as full UTC ISO; a zone-less time uses tzOffsetMinutes', () => {
  const f = makeFragment({ tripId: 't', type: 'reflection', text: 'x', time: '2026-04-03T14:00', tzOffsetMinutes: 540 });
  assert.equal(f.time, '2026-04-03T05:00:00.000Z');
  assert.equal(f.tzOffsetMinutes, 540);
  const g = makeFragment({ tripId: 't', type: 'reflection', text: 'x', time: '2026-04-03T14:00:00+09:00' });
  assert.equal(g.time, '2026-04-03T05:00:00.000Z');
  assert.ok(Number.isFinite(g.tzOffsetMinutes), 'phone zone is stored when none is given');
});

test('fragment with an unreadable time is refused', () => {
  assert.throws(() => makeFragment({ tripId: 't', type: 'quote', text: 'x', time: 'yesterday-ish' }));
});

test('datetime-local round trip in the capture zone, wherever the phone is now', () => {
  const iso = '2026-04-03T05:00:00.000Z';
  assert.equal(toLocalInputValue(iso, 540), '2026-04-03T14:00');
  assert.equal(fromLocalInputValue('2026-04-03T16:30', 540), '2026-04-03T07:30:00.000Z');
  assert.equal(toLocalInputValue(iso, -300), '2026-04-03T00:00');
  assert.equal(normaliseTime('2026-04-03T14:00:00.5', 0), '2026-04-03T14:00:00.500Z');
  assert.match(formatInZone(iso, 540, { hour: '2-digit', minute: '2-digit', hour12: false }), /14.00/);
});

test('sound fragments keep loudness (clamped to 0..1) and duration; other types do not', () => {
  const s = makeFragment({ tripId: 't', type: 'sound', loudness: [0, 0.5, 2, -1, NaN], duration: 12.3 });
  assert.deepEqual(s.loudness, [0, 0.5, 1, 0, 0]);
  assert.equal(s.duration, 12.3);
  const q = makeFragment({ tripId: 't', type: 'quote', text: 'x', loudness: [1] });
  assert.equal(q.loudness, null);
  assert.equal(q.duration, null);
});

test('moments and replies use a moment id', () => {
  const m = makeMoment({ tripId: 't' });
  assert.equal(m.mainFragmentId, null);
  const r = makeReply({ tripId: 't', momentId: m.id, text: ' hi ' });
  assert.equal(r.momentId, m.id);
  assert.equal(r.text, 'hi');
  assert.throws(() => makeReply({ tripId: 't', text: 'hi' }));
});

test('older records get the newer fields when read', () => {
  const old = { id: 'f', tripId: 't', type: 'quote', text: 'x', time: '2026-04-03T05:00:00.000Z', place: { name: 'A' } };
  const f = withFragmentDefaults(old);
  assert.equal(f.momentId, null);
  assert.equal(f.loudness, null);
  assert.deepEqual(f.place, { lat: null, lng: null, name: 'A' });
  assert.equal(f.text, 'x');
  assert.equal(withReplyDefaults({ id: 'r', momentKey: 'f1', text: 'y' }).momentId, 'f1');
});
