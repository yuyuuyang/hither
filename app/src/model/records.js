// The shapes of what the app stores on the phone (spec R13, R15).
// Each Fragment stores its Moment's id; the rule that chooses it is in moments.js.
import { normaliseTime, phoneOffsetMinutes } from './time.js';

export const FRAGMENT_TYPES = ['image', 'sound', 'quote', 'reflection', 'sense'];
export const SENSE_KINDS = ['smell', 'taste', 'touch', 'temperature'];
export const IMAGE_KINDS = ['scene', 'object'];

/** A random id. Falls back when crypto.randomUUID is missing (plain http on a phone). */
export function newId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (globalThis.crypto && globalThis.crypto.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * A Trip.
 * @returns {{id: string, name: string, createdAt: string}}
 */
export function makeTrip({ name }) {
  const clean = (name || '').trim();
  if (!clean) throw new Error('A trip needs a name.');
  return { id: newId(), name: clean, createdAt: new Date().toISOString() };
}

/**
 * A Fragment: one capture.
 *
 * Fields:
 * - id, tripId
 * - type: 'image' | 'sound' | 'quote' | 'reflection' | 'sense'
 * - text: the words (quote, reflection, sense note); '' for image and sound
 * - speaker: initials of who said it (quote only), e.g. 'K.T.'; '' otherwise
 * - senseKind: 'smell' | 'taste' | 'touch' | 'temperature' (sense only); null otherwise
 * - file: Blob for image and sound; null otherwise
 * - imageKind: 'scene' | 'object' (image only, scene by default); null otherwise
 * - loudness: about 24 numbers from 0 to 1, the recording's loudness from start
 *   to end, worked out once at save (sound only, for the leaf in ticket 07);
 *   null otherwise, or when the recording could not be read
 * - duration: length of the recording in seconds (sound only); null otherwise
 * - place: {lat, lng, name}; lat and lng may be null when only a name is known
 * - time: when it happened, a full ISO string in UTC (see time.js). A time
 *   without a zone is read in tzOffsetMinutes. An unreadable time is an error.
 * - tzOffsetMinutes: the time zone it was captured in, minutes east of UTC
 *   (the phone's zone at save, or the photo's own zone when it has one)
 * - momentId: the id of its Moment (chosen by moments.js chooseMomentFor);
 *   null until it is saved
 * - private: true means "Keep this one private": never sent to the AI (R20)
 * - hidden: true means hidden from the book (R28)
 * - aiResult: what the AI read (ticket 10); null until then
 * - createdAt: ISO date string of when it was saved
 */
export function makeFragment(input) {
  const type = input.type;
  if (!FRAGMENT_TYPES.includes(type)) throw new Error(`Unknown fragment type: ${type}`);
  if (!input.tripId) throw new Error('A fragment needs a tripId.');
  const place = input.place || {};
  const tz = Number.isFinite(input.tzOffsetMinutes) ? input.tzOffsetMinutes : phoneOffsetMinutes();
  return {
    id: input.id || newId(),
    tripId: input.tripId,
    type,
    text: input.text || '',
    speaker: type === 'quote' ? input.speaker || '' : '',
    senseKind: type === 'sense' ? (SENSE_KINDS.includes(input.senseKind) ? input.senseKind : null) : null,
    file: type === 'image' || type === 'sound' ? input.file || null : null,
    imageKind: type === 'image' ? (IMAGE_KINDS.includes(input.imageKind) ? input.imageKind : 'scene') : null,
    loudness: type === 'sound' && Array.isArray(input.loudness)
      ? input.loudness.map((v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0))
      : null,
    duration: type === 'sound' && Number.isFinite(input.duration) ? input.duration : null,
    place: {
      lat: Number.isFinite(place.lat) ? place.lat : null,
      lng: Number.isFinite(place.lng) ? place.lng : null,
      name: place.name || '',
    },
    time: normaliseTime(input.time || new Date(), tz),
    tzOffsetMinutes: tz,
    momentId: input.momentId || null,
    private: !!input.private,
    hidden: !!input.hidden,
    aiResult: input.aiResult ?? null,
    createdAt: input.createdAt || new Date().toISOString(),
  };
}

/**
 * A Moment's own record. Which Fragments belong to it is stored on each
 * Fragment (`momentId`); this record holds choices made about the Moment.
 * - mainFragmentId: the Moment's main item (ticket 11); null until chosen
 */
export function makeMoment({ tripId, id }) {
  if (!tripId) throw new Error('A moment needs a tripId.');
  return { id: id || newId(), tripId, mainFragmentId: null, createdAt: new Date().toISOString() };
}

/**
 * A Reply: words written after the trip about a Moment, or about one of its
 * Fragments. Never sent to the AI (R27).
 * - momentId: the Moment's id
 * - fragmentId: set when the Reply is about one Fragment; null otherwise
 */
export function makeReply({ tripId, momentId, fragmentId = null, text }) {
  const clean = (text || '').trim();
  if (!tripId || !momentId) throw new Error('A reply needs a tripId and a momentId.');
  if (!clean) throw new Error('A reply needs some words.');
  return { id: newId(), tripId, momentId, fragmentId, text: clean, createdAt: new Date().toISOString() };
}

/**
 * Fills in fields that records saved by an older version of the app do not
 * have, without changing the ones they do. Used on everything read from storage.
 */
export function withFragmentDefaults(f) {
  if (!f) return f;
  return {
    text: '', speaker: '', senseKind: null, file: null, imageKind: null,
    loudness: null, duration: null, tzOffsetMinutes: null, momentId: null,
    private: false, hidden: false, aiResult: null,
    ...f,
    place: { lat: null, lng: null, name: '', ...(f.place || {}) },
  };
}

export function withMomentDefaults(m) {
  return m ? { mainFragmentId: null, ...m } : m;
}

export function withReplyDefaults(r) {
  if (!r) return r;
  // Ticket 02 called the field momentKey.
  const { momentKey, ...rest } = r;
  return { fragmentId: null, momentId: momentKey || null, ...rest };
}
