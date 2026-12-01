// Tests for saving a Fragment with its Moment (store/save.js, ticket 03 review
// fixes 4 to 6). Storage is replaced by a small in-memory store with the same
// functions save.js uses from db.js, so these run in Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveFragment, planSave, assignMissingMoments } from '../src/store/save.js';
import { makeFragment, makeMoment, makeReply } from '../src/model/records.js';

const GION = { lat: 35.0037, lng: 135.7788, name: 'Gion corner' };
const FAR = { lat: 35.0217, lng: 135.7788, name: 'Shimogamo' }; // about 2 km north

/** An in-memory stand-in for db.js. `saveChanges` counts its calls (one per save). */
function memoryStore({ fragments = [], moments = [], replies = [] } = {}) {
  const store = {
    fragments: new Map(fragments.map((x) => [x.id, x])),
    moments: new Map(moments.map((x) => [x.id, x])),
    replies: new Map(replies.map((x) => [x.id, x])),
    transactions: 0,
    failNext: false,
    async listFragments(tripId) { return [...store.fragments.values()].filter((x) => x.tripId === tripId); },
    async listMoments(tripId) { return [...store.moments.values()].filter((x) => x.tripId === tripId); },
    async listReplies(tripId) { return [...store.replies.values()].filter((x) => x.tripId === tripId); },
    async saveChanges(changes) {
      store.transactions += 1;
      // All or nothing, like one IndexedDB transaction.
      if (store.failNext) { store.failNext = false; throw new Error('QuotaExceededError'); }
      for (const m of changes.moments) store.moments.set(m.id, m);
      for (const id of changes.deleteMomentIds) store.moments.delete(id);
      for (const f of changes.fragments) store.fragments.set(f.id, f);
      for (const r of changes.replies) store.replies.set(r.id, r);
    },
  };
  return store;
}

let n = 0;
const frag = (place, time, extra = {}) => {
  n += 1;
  return makeFragment({ id: `f${n}`, tripId: 't1', type: 'reflection', text: `note ${n}`, place, time, ...extra });
};

test('a new fragment gets a new moment with its record, in one transaction', async () => {
  const store = memoryStore();
  const saved = await saveFragment(frag(GION, '2026-04-03T14:00:00+09:00'), { store });
  assert.ok(saved.momentId);
  assert.equal(store.transactions, 1);
  assert.equal(store.fragments.get(saved.id).momentId, saved.momentId);
  assert.ok(store.moments.has(saved.momentId), 'the moment record is saved with it');
});

test('a fragment close in place and time joins the existing moment', async () => {
  const store = memoryStore();
  const a = await saveFragment(frag(GION, '2026-04-03T14:00:00+09:00'), { store });
  const b = await saveFragment(frag(GION, '2026-04-03T14:20:00+09:00'), { store });
  assert.equal(b.momentId, a.momentId);
  assert.equal(store.moments.size, 1);
});

test('a failed save changes nothing (fragment, moment and replies together)', async () => {
  const store = memoryStore();
  store.failNext = true;
  await assert.rejects(saveFragment(frag(GION, '2026-04-03T14:00:00+09:00'), { store }));
  assert.equal(store.fragments.size, 0);
  assert.equal(store.moments.size, 0, 'no orphan moment record');
});

test('moving a fragment carries its own Replies; the moment\'s Replies stay', async () => {
  const store = memoryStore();
  const a = await saveFragment(frag(GION, '2026-04-03T14:00:00+09:00'), { store });
  const b = await saveFragment(frag(GION, '2026-04-03T14:20:00+09:00'), { store });
  const far = await saveFragment(frag(FAR, '2026-04-04T10:00:00+09:00'), { store });
  const aboutB = { ...makeReply({ tripId: 't1', momentId: a.momentId, fragmentId: b.id, text: 'about b' }), id: 'r-b' };
  const aboutMoment = { ...makeReply({ tripId: 't1', momentId: a.momentId, text: 'about the moment' }), id: 'r-m' };
  store.replies.set(aboutB.id, aboutB);
  store.replies.set(aboutMoment.id, aboutMoment);

  // b's time and place are corrected: it now belongs with the far fragment.
  const moved = await saveFragment({ ...b, place: FAR, time: '2026-04-04T01:10:00.000Z' }, { store });
  assert.equal(moved.momentId, far.momentId);
  assert.equal(store.replies.get('r-b').momentId, far.momentId, 'the Reply about b went with it');
  assert.equal(store.replies.get('r-m').momentId, a.momentId, 'the Reply about the moment stayed');
  assert.ok(store.moments.has(a.momentId), 'the old moment still has a fragment, so it stays');
});

test("moving a moment's main item clears the old moment's main item", async () => {
  const store = memoryStore();
  const a = await saveFragment(frag(GION, '2026-04-03T14:00:00+09:00'), { store });
  const b = await saveFragment(frag(GION, '2026-04-03T14:20:00+09:00'), { store });
  const far = await saveFragment(frag(FAR, '2026-04-04T10:00:00+09:00'), { store });
  store.moments.set(a.momentId, { ...store.moments.get(a.momentId), mainFragmentId: b.id });
  store.moments.set(far.momentId, { ...store.moments.get(far.momentId), mainFragmentId: far.id });

  await saveFragment({ ...b, place: FAR, time: '2026-04-04T01:10:00.000Z' }, { store });
  assert.equal(store.moments.get(a.momentId).mainFragmentId, null);
  assert.equal(store.moments.get(far.momentId).mainFragmentId, far.id, 'the new moment keeps its own main item');
});

test('moving the last fragment out of a moment takes all its Replies and removes the empty moment', async () => {
  const store = memoryStore();
  const a = await saveFragment(frag(GION, '2026-04-03T14:00:00+09:00'), { store });
  const far = await saveFragment(frag(FAR, '2026-04-04T10:00:00+09:00'), { store });
  const r = { ...makeReply({ tripId: 't1', momentId: a.momentId, text: 'hello' }), id: 'r1' };
  store.replies.set(r.id, r);

  const moved = await saveFragment({ ...a, place: FAR, time: '2026-04-04T01:05:00.000Z' }, { store });
  assert.equal(moved.momentId, far.momentId);
  assert.equal(store.replies.get('r1').momentId, far.momentId);
  assert.ok(!store.moments.has(a.momentId), 'the empty moment record is removed');
});

test('a fragment alone in its moment keeps the moment id when it fits nowhere else', async () => {
  const store = memoryStore();
  const a = await saveFragment(frag(GION, '2026-04-03T14:00:00+09:00'), { store });
  const r = { ...makeReply({ tripId: 't1', momentId: a.momentId, text: 'hi' }), id: 'r1' };
  store.replies.set(r.id, r);
  const edited = await saveFragment({ ...a, time: '2026-04-05T05:00:00.000Z' }, { store });
  assert.equal(edited.momentId, a.momentId);
  assert.equal(store.replies.get('r1').momentId, a.momentId);
});

test('planSave: a staying fragment changes no Replies or other moments', () => {
  const a = { ...frag(GION, '2026-04-03T14:00:00+09:00'), momentId: 'm1' };
  const b = { ...frag(GION, '2026-04-03T14:20:00+09:00'), momentId: 'm1' };
  const reply = { ...makeReply({ tripId: 't1', momentId: 'm1', fragmentId: b.id, text: 'x' }), id: 'r' };
  const { saved, changes } = planSave({ ...b, time: '2026-04-03T05:25:00.000Z' },
    { fragments: [a, b], replies: [reply], moments: [makeMoment({ tripId: 't1', id: 'm1' })] });
  assert.equal(saved.momentId, 'm1');
  assert.deepEqual(changes.replies, []);
  assert.deepEqual(changes.moments, []);
  assert.deepEqual(changes.deleteMomentIds, []);
});

test("old fragments without a moment get the first fragment's id as the moment id", async () => {
  // As saved by ticket 02: no momentId, and a Reply keyed by the first fragment's id.
  const a = { ...frag(GION, '2026-04-03T14:00:00+09:00'), momentId: null, id: 'old-a' };
  const b = { ...frag(GION, '2026-04-03T14:20:00+09:00'), momentId: null, id: 'old-b' };
  const c = { ...frag(FAR, '2026-04-04T10:00:00+09:00'), momentId: null, id: 'old-c' };
  const reply = { id: 'r', tripId: 't1', momentId: 'old-a', fragmentId: null, text: 'x', createdAt: '2026-05-01T00:00:00.000Z' };
  const store = memoryStore({ fragments: [c, b, a], replies: [reply] });

  assert.equal(await assignMissingMoments('t1', { store }), true);
  assert.equal(store.fragments.get('old-a').momentId, 'old-a');
  assert.equal(store.fragments.get('old-b').momentId, 'old-a');
  assert.equal(store.fragments.get('old-c').momentId, 'old-c');
  assert.deepEqual([...store.moments.keys()].sort(), ['old-a', 'old-c']);
  assert.equal(await assignMissingMoments('t1', { store }), false, 'nothing left to do');
});

// Ticket 14: the person's own choice on the capture form ("Joins … · Change").
test('saveFragment: choosing "new" starts a new moment even at the same place and time', async () => {
  const a = frag(GION, '2026-04-03T05:00:00.000Z');
  const store = memoryStore();
  const first = await saveFragment(a, { store });
  const b = frag(GION, '2026-04-03T05:10:00.000Z');
  const second = await saveFragment(b, { choice: 'new', store });
  assert.notEqual(second.momentId, first.momentId);
  assert.equal(second.momentChosen, true);
  assert.equal(store.moments.size, 2);
});

test('saveFragment: choosing an earlier moment joins it even when the rule would not', async () => {
  const store = memoryStore();
  const first = await saveFragment(frag(GION, '2026-04-03T05:00:00.000Z'), { store });
  const far = await saveFragment(frag(FAR, '2026-04-03T09:00:00.000Z'), { choice: first.momentId, store });
  assert.equal(far.momentId, first.momentId);
});

test('saveFragment: a chosen moment is kept when the place is edited later', async () => {
  const store = memoryStore();
  const first = await saveFragment(frag(GION, '2026-04-03T05:00:00.000Z'), { store });
  const other = await saveFragment(frag(FAR, '2026-04-03T05:05:00.000Z'), { store });
  const chosen = await saveFragment(frag(FAR, '2026-04-03T05:06:00.000Z'), { choice: first.momentId, store });
  const edited = await saveFragment({ ...chosen, time: '2026-04-03T05:07:00.000Z' }, { store });
  assert.equal(edited.momentId, first.momentId);
  assert.notEqual(edited.momentId, other.momentId);
});
