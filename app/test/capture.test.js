// Tests for the capture helpers (ticket 03): photo date and GPS, sound loudness.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readExif, parseExifDate } from '../src/capture/exif.js';
import { loudnessFromChannels, LOUDNESS_POINTS } from '../src/capture/sound.js';
import { makeExifHeader } from './helpers/make-exif.js';

const buf = (bytes) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const close = (a, b, eps = 1e-4) => Math.abs(a - b) < eps;

test('exif: date with zone and GPS (little-endian)', () => {
  const r = readExif(buf(makeExifHeader({ date: '2026:04:03 14:05:09', offset: '+09:00', lat: 35.0037, lng: 135.7788 })));
  assert.equal(r.time, '2026-04-03T05:05:09.000Z');
  assert.ok(close(r.lat, 35.0037) && close(r.lng, 135.7788), JSON.stringify(r));
});

test('exif: south and west, big-endian', () => {
  const r = readExif(buf(makeExifHeader({ date: '2025:12:31 23:59:00', offset: '-03:00', lat: -22.9519, lng: -43.2105, bigEndian: true })));
  assert.equal(r.time, '2026-01-01T02:59:00.000Z');
  assert.ok(close(r.lat, -22.9519) && close(r.lng, -43.2105), JSON.stringify(r));
});

test('exif: date only (GPS stripped, as iPhones often do)', () => {
  const r = readExif(buf(makeExifHeader({ date: '2026:04:03 14:05:09' })));
  assert.equal(r.time, new Date(2026, 3, 3, 14, 5, 9).toISOString(), 'no zone: read as the phone zone');
  assert.equal(r.lat, null);
  assert.equal(r.lng, null);
});

test('exif: not a JPEG, no EXIF, or cut short gives nulls and never throws', () => {
  const empty = { time: null, lat: null, lng: null };
  assert.deepEqual(readExif(new ArrayBuffer(0)), empty);
  assert.deepEqual(readExif(buf(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))), empty);
  assert.deepEqual(readExif(buf(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]))), empty);
  const full = makeExifHeader({ date: '2026:04:03 14:05:09', lat: 1, lng: 2 });
  for (let n = 0; n < full.length; n += 7) assert.doesNotThrow(() => readExif(buf(full.slice(0, n))));
});

test('exif dates: bad text gives null', () => {
  assert.equal(parseExifDate('0000:00:00 00:00:00'), null);
  assert.equal(parseExifDate(''), null);
  assert.equal(parseExifDate('2026:04:03 14:05:09', '+05:30'), '2026-04-03T08:35:09.000Z');
});

test('loudness: 24 values from 0 to 1 following the sound', () => {
  const rate = 1000;
  const samples = new Float32Array(rate * 2.4); // quiet, then loud
  for (let i = 0; i < samples.length; i++) samples[i] = Math.sin(i / 3) * (i < samples.length / 2 ? 0.1 : 0.8);
  const l = loudnessFromChannels([samples]);
  assert.equal(l.length, LOUDNESS_POINTS);
  assert.ok(l.every((v) => v >= 0 && v <= 1));
  assert.equal(Math.max(...l), 1);
  assert.ok(l[0] < 0.2 && l[23] > 0.9, JSON.stringify(l));
});

test('loudness: silence and empty sounds give zeros', () => {
  assert.deepEqual(loudnessFromChannels([new Float32Array(500)]), new Array(24).fill(0));
  assert.deepEqual(loudnessFromChannels([]), new Array(24).fill(0));
  assert.equal(loudnessFromChannels([new Float32Array(5).fill(0.5)]).length, 24, 'shorter than 24 samples');
});
