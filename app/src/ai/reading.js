// The AI reading in the app (ticket 10, spec R18-R21, ADR-0004).
// Each text fragment and each image not marked private is sent once to /api/read; the answer is saved with the
// fragment (aiResult) and never recalculated. Sounds and Replies are never sent. Nothing is sent until the person
// has read what leaves the phone and agreed (R21). Without a connection nothing is lost: fragments wait, and cards
// use on-device settings until their reading arrives (R19).
import * as db from '../store/db.js';
import { customPieces } from './switches.js';

export const READ_TYPES = ['reflection', 'quote', 'sense', 'image'];
const KEY = 'hither-ai-reading';           // 'yes' | 'no', on this phone
const MAX_TRIES = 3;                        // an answer the server refuses is not asked for again and again

export function consent() { try { return localStorage.getItem(KEY); } catch { return null; } }
export function setConsent(v) { try { localStorage.setItem(KEY, v); } catch { /* private mode: asked again next time */ } }

/** Fragments that could be read and have not been. */
/** Readings older than this (before the AI named things for the scene) are asked for once more. */
export const READING_VERSION = 2;
// with on-the-fly pieces switched on, readings made without them are asked for once more
export const waiting = (fragments, custom = customPieces()) => fragments.filter((f) => READ_TYPES.includes(f.type) && (!f.aiResult || (f.aiResult.version || 1) < READING_VERSION || (custom && !f.aiResult.customAsked) || (f.type === 'image' && f.imageKind === 'object' && !('outline' in f.aiResult))) && !f.private && !f.hidden
  && (f.type !== 'image' || f.file) && (f.type === 'image' || (f.text || '').trim()) && (f.aiTries || 0) < MAX_TRIES);

const toBase64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });

/** What is sent for one fragment: only these fields, nothing else from the record (no place, time or ids). */
async function bodyFor(f) {
  const allowCustom = customPieces() || undefined;
  if (f.type === 'image') return { type: 'image', imageKind: f.imageKind || 'scene', mediaType: f.file.type || 'image/jpeg', imageBase64: await toBase64(f.file), allowCustom };
  return { type: f.type, text: f.text, senseKind: f.type === 'sense' ? f.senseKind : undefined, allowCustom };
}

let running = null;
/**
 * Reads the trip's waiting fragments one at a time. Returns how many got a reading. Stops quietly when offline or
 * when the server cannot answer (5xx); a refused fragment (4xx) is counted as a try and skipped.
 */
export function readWaiting(tripId, { fetchFn = fetch } = {}) {
  if (running) return running;
  running = (async () => {
    let done = 0;
    if (consent() !== 'yes') return done;
    for (const f of waiting(await db.listFragments(tripId))) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) break;
      let res;
      try {
        res = await fetchFn('/api/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(await bodyFor(f)) });
      } catch { break; }                                    // no connection: try again later
      if (res.status >= 500) break;                         // the server or the AI is down: try again later
      const fresh = await db.getFragment(f.id);
      if (!fresh) continue;
      if (res.ok) {
        const aiResult = await res.json();
        await db.putFragment({ ...fresh, aiResult, aiReadAt: new Date().toISOString() });
        done += 1;
      } else {
        await db.putFragment({ ...fresh, aiTries: (fresh.aiTries || 0) + 1 });
      }
    }
    return done;
  })().finally(() => { running = null; });
  return running;
}
