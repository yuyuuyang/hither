// Tests for the capture helpers (ticket 03): photo date and GPS, sound loudness.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readExif, parseExifDate, parseExifClock, parseOffset, NO_EXIF } from '../src/capture/exif.js';
import { lastKnownZone, zoneLabel, normaliseTime, shortWhen } from '../src/model/time.js';
import { loudnessFromChannels, checkChosenSound, LOUDNESS_POINTS, MAX_SOUND_BYTES } from '../src/capture/sound.js';
import { readPlaceAnswer, findPlace, confidenceWords } from '../src/capture/place.js';
import { makeExifHeader } from './helpers/make-exif.js';

const buf = (bytes) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const close = (a, b, eps = 1e-4) => Math.abs(a - b) < eps;

test('exif: date with zone and GPS (little-endian)', () => {
  const r = readExif(buf(makeExifHeader({ date: '2026:04:03 14:05:09', offset: '+09:00', lat: 35.0037, lng: 135.7788 })));
  assert.equal(r.time, '2026-04-03T05:05:09.000Z');
  assert.equal(r.tzOffsetMinutes, 540);
  assert.equal(r.clockTime, '2026-04-03T14:05:09');
  assert.ok(close(r.lat, 35.0037) && close(r.lng, 135.7788), JSON.stringify(r));
});

test('exif: south and west, big-endian', () => {
  const r = readExif(buf(makeExifHeader({ date: '2025:12:31 23:59:00', offset: '-03:00', lat: -22.9519, lng: -43.2105, bigEndian: true })));
  assert.equal(r.time, '2026-01-01T02:59:00.000Z');
  assert.equal(r.tzOffsetMinutes, -180);
  assert.ok(close(r.lat, -22.9519) && close(r.lng, -43.2105), JSON.stringify(r));
});

test('exif: the general OffsetTime is used when OffsetTimeOriginal is missing', () => {
  const r = readExif(buf(makeExifHeader({ date: '2026:04:03 14:05:09', offsetTime: '+05:30' })));
  assert.equal(r.tzOffsetMinutes, 330);
  assert.equal(r.time, '2026-04-03T08:35:09.000Z');
  // OffsetTimeOriginal wins when both are there.
  const both = readExif(buf(makeExifHeader({ date: '2026:04:03 14:05:09', offset: '+09:00', offsetTime: '+00:00' })));
  assert.equal(both.tzOffsetMinutes, 540);
});

test('exif: no zone tag keeps the written clock time and does not guess a zone', () => {
  // GPS stripped too, as iPhones often do.
  const r = readExif(buf(makeExifHeader({ date: '2026:04:03 14:05:09' })));
  assert.equal(r.clockTime, '2026-04-03T14:05:09', 'the clock time as written');
  assert.equal(r.tzOffsetMinutes, null, 'no zone in the file');
  assert.equal(r.time, null, 'not read in the phone zone: the app picks the trip zone');
  assert.equal(r.lat, null);
  assert.equal(r.lng, null);
  // The app then reads the clock time in the trip's zone, so 14:05 stays 14:05 there.
  assert.equal(normaliseTime(r.clockTime, 540), '2026-04-03T05:05:09.000Z');
});

test('exif: not a JPEG, no EXIF, or cut short gives nulls and never throws', () => {
  const empty = { ...NO_EXIF };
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
  assert.equal(parseExifDate('2026:04:03 14:05:09'), null, 'no zone: no guess');
  assert.equal(parseExifClock('2026:04:03 25:05:09'), null);
  assert.equal(parseOffset('+09:00'), 540);
  assert.equal(parseOffset('-03:30'), -210);
  assert.equal(parseOffset('   '), null);
  assert.equal(parseOffset('+99:00'), null);
});

test("the trip's last known zone is its latest fragment's zone, else the fallback", () => {
  const frags = [
    { time: '2026-04-01T00:00:00.000Z', tzOffsetMinutes: -300 }, // New York, before leaving
    { time: '2026-04-03T05:00:00.000Z', tzOffsetMinutes: 540 },  // Kyoto, latest
    { time: '2026-04-02T05:00:00.000Z', tzOffsetMinutes: 480 },
    { time: '2026-04-09T05:00:00.000Z', tzOffsetMinutes: null }, // no zone: skipped
  ];
  assert.equal(lastKnownZone(frags, -300), 540);
  assert.equal(lastKnownZone([], -300), -300);
  assert.equal(zoneLabel(540), 'UTC+9');
  assert.equal(zoneLabel(-210), 'UTC-3:30');
  assert.equal(zoneLabel(0), 'UTC+0');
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

test('chosen recordings: too large or over 5 minutes are refused before decoding', () => {
  assert.equal(checkChosenSound({ size: 3e6, duration: 120 }), null);
  assert.equal(checkChosenSound({ size: 3e6, duration: 300 }), null, 'exactly 5 minutes is fine');
  assert.equal(checkChosenSound({ size: 3e6, duration: 301 }), 'too-long');
  assert.equal(checkChosenSound({ size: MAX_SOUND_BYTES + 1, duration: null }), 'too-big');
  assert.equal(checkChosenSound({ size: 3e6, duration: null }), null, 'length unknown: allowed, it is cut at reading');
});

test('find on map: the answer is checked on the phone too', () => {
  const ok = { lat: 35.005, lng: 135.7649, confidence: 0.9, displayName: 'Nishiki Market, Kyoto, Japan' };
  assert.deepEqual(readPlaceAnswer(ok), ok);
  assert.equal(readPlaceAnswer({ lat: null, lng: null, confidence: 0, displayName: null }), null, 'not found');
  for (const patch of [{ lat: 91 }, { lng: -181 }, { confidence: 2 }, { displayName: '' }, { lat: null }]) {
    assert.throws(() => readPlaceAnswer({ ...ok, ...patch }), JSON.stringify(patch));
  }
  assert.equal(confidenceWords(0.9), 'Fairly sure');
  assert.equal(confidenceWords(0.2), 'Unsure, check it');
});

test('find on map: sends only the place name to /api/read, and fails on an error answer', async () => {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, json: async () => ({ lat: 35, lng: 135, confidence: 0.7, displayName: 'Gion, Kyoto, Japan' }) };
  };
  const found = await findPlace('  Gion ', { fetchFn });
  assert.equal(found.displayName, 'Gion, Kyoto, Japan');
  assert.equal(calls[0].url, '/api/read');
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].init.body), { type: 'place', name: 'Gion' });
  await assert.rejects(findPlace('Gion', { fetchFn: async () => ({ ok: false, status: 503, json: async () => ({}) }) }));
});

test('the folded place-and-time line says the time in a few words', () => {
  const today = '2026-11-30T09:00';
  assert.equal(shortWhen('2026-11-30T15:02', today), '3:02 pm');
  assert.equal(shortWhen('2026-11-30T00:05', today), '12:05 am');
  assert.equal(shortWhen('2026-11-30T12:00', today), '12:00 pm');
  assert.equal(shortWhen('2026-04-03T09:30', today), '3 Apr, 9:30 am');
  assert.equal(shortWhen('2025-12-31T23:59', today), '31 Dec 2025, 11:59 pm');
  assert.equal(shortWhen('', today), 'No time');
});
