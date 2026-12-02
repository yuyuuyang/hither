import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landformFor } from '../src/model/landform.js';

const m = (name, ...texts) => ({ place: { name }, fragments: texts.map((text) => ({ text })) });

test('landformFor: the place name decides first', () => {
  assert.equal(landformFor(m('The river bank', 'a red sun over the plain')), 'water');
  assert.equal(landformFor(m('The misty plain')), 'plain-mountains');
  assert.equal(landformFor(m('The hostel')), 'indoors');
  assert.equal(landformFor(m('Pottery studio')), 'indoors');
  assert.equal(landformFor(m('Kyoto Station')), 'town');
  assert.equal(landformFor(m('Mount Fuji')), 'mountains');
  assert.equal(landformFor(m('The park gate')), 'plain-mountains');
});
test('landformFor: then the words, then rolling hills', () => {
  assert.equal(landformFor(m('', 'we climbed to the summit')), 'mountains');
  assert.equal(landformFor(m('Somewhere', 'nothing here')), 'hills');
});
test('landformFor: an AI reading of the setting wins', () => {
  assert.equal(landformFor({ place: { name: 'The hostel' }, fragments: [{ text: '', aiResult: { setting: 'mountains' } }] }), 'mountains');
});

test('landformFor: a plain with mountains behind it', () => {
  assert.equal(landformFor(m('The misty plain', 'the plain ran all the way to the mountains')), 'plain-mountains');
});

test('landformFor: beach and city', () => {
  assert.equal(landformFor(m('Muizenberg beach')), 'beach');
  assert.equal(landformFor(m('Shibuya', 'neon everywhere, the city never sleeps')), 'city');
});

test('landformFor: a meal or a restaurant reads as indoors', () => {
  assert.equal(landformFor(m('Mama Africa', 'crocodile steak smells like a cookout, it showed up smelling like dinner')), 'indoors');
});
