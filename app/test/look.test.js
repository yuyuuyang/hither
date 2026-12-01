import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moodOfMoment, photoDescriptions } from '../src/model/look.js';
import { waiting } from '../src/ai/reading.js';

const read = (warmth, energy) => ({ type: 'reflection', text: 'x', aiResult: { warmth, energy } });

test('moodOfMoment: the time of day until the AI has read something', () => {
  assert.equal(moodOfMoment({ fragments: [{ type: 'reflection', text: 'x' }] }, 'evening'), 'warm');
  assert.equal(moodOfMoment({ fragments: [{ type: 'reflection', text: 'x' }] }, 'morning'), 'fresh');
});
test('moodOfMoment: warmth first, then energy, averaged over the readings', () => {
  assert.equal(moodOfMoment({ fragments: [read(0.8, 0.2)] }, 'morning'), 'warm');
  assert.equal(moodOfMoment({ fragments: [read(0.2, 0.9)] }, 'evening'), 'blue');
  assert.equal(moodOfMoment({ fragments: [read(0.5, 0.8)] }, 'night'), 'fresh');
  assert.equal(moodOfMoment({ fragments: [read(0.5, 0.3), read(0.5, 0.4)] }, 'evening'), 'calm');
});
test('photoDescriptions: only images the AI described', () => {
  const m = { fragments: [{ type: 'image', aiResult: { description: 'A red sun over trees.' } }, { type: 'image' }, read(0.5, 0.5)] };
  assert.deepEqual(photoDescriptions(m), ['A red sun over trees.']);
});
test('waiting: never sounds, private photos, read or empty fragments, or ones tried too often', () => {
  const blob = { type: 'image/jpeg' };
  const fs = [
    { id: 'a', type: 'reflection', text: 'hello' },
    { id: 'b', type: 'sound', file: blob },
    { id: 'c', type: 'image', file: blob, private: true },
    { id: 'd', type: 'image', file: blob },
    { id: 'e', type: 'quote', text: 'x', aiResult: { version: 2 } },
    { id: 'h', type: 'quote', text: 'old reading', aiResult: {} },   // read before elements existed: read once more
    { id: 'f', type: 'sense', text: '  ' },
    { id: 'g', type: 'quote', text: 'y', aiTries: 3 },
  ];
  assert.deepEqual(waiting(fs, false).map((f) => f.id), ['a', 'd', 'h']);
  assert.deepEqual(waiting(fs, true).map((f) => f.id), ['a', 'd', 'e', 'h']);   // switched on: asked once more for a custom piece
});
