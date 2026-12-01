import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dueToSeal, sealed, OPEN_FOR_MS, QUIET_AFTER_MS } from '../src/model/seal.js';

const now = Date.parse('2026-12-01T12:00:00Z');
const m = (id, minutesAgo) => ({ id, fragments: [{ createdAt: new Date(now - minutesAgo * 60000).toISOString() }] });

test('an open moment stays open for an hour after its last capture', () => {
  assert.deepEqual(dueToSeal([m('a', 30)], new Map(), { now }), []);
  assert.deepEqual(dueToSeal([m('a', 61)], new Map(), { now }), [{ id: 'a', quiet: false }]);
});
test('saving into one moment seals every other open moment', () => {
  const due = dueToSeal([m('a', 5), m('b', 2), m('c', 1)], new Map(), { now, savedInto: 'c' });
  assert.deepEqual(due.map((d) => d.id), ['a', 'b']);
});
test('a sealed moment is not sealed again', () => {
  assert.deepEqual(dueToSeal([m('a', 300)], new Map([['a', { sealedAt: 'x' }]]), { now }), []);
});
test('a moment that ended long ago is sealed quietly (no reveal)', () => {
  assert.deepEqual(dueToSeal([m('a', QUIET_AFTER_MS / 60000 + 5)], new Map(), { now }), [{ id: 'a', quiet: true }]);
  assert.equal(sealed({ id: 'a' }, { now, quiet: true }).revealed, true);
  assert.equal(sealed({ id: 'a' }, { now }).revealed, false);
});
void OPEN_FOR_MS;
