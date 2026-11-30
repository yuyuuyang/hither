// "Here": the phone's position, asked for once and shared between captures
// for a couple of minutes so each capture does not wait for it again.

const REUSE_MS = 2 * 60 * 1000;
let last = null; // {at, promise}

/**
 * Resolves {lat, lng} or rejects with an Error whose `reason` is
 * 'denied' (the person said no), 'unavailable' (no position, or the page is
 * not on https) or 'timeout'.
 */
export function getHere({ fresh = false } = {}) {
  if (!fresh && last && Date.now() - last.at < REUSE_MS) return last.promise;
  const promise = new Promise((resolve, reject) => {
    const fail = (reason) => { const e = new Error(`Location ${reason}`); e.reason = reason; reject(e); };
    if (!globalThis.isSecureContext || !navigator.geolocation) return fail('unavailable');
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => fail(err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable'),
      // "Use my current location" asks for a new position; captures accept one up to a minute old.
      { enableHighAccuracy: !!fresh, timeout: 15000, maximumAge: fresh ? 0 : 60000 },
    );
  });
  last = { at: Date.now(), promise };
  promise.catch(() => { if (last && last.promise === promise) last = null; });
  return promise;
}

/** Waits for a promise for at most `ms`; resolves undefined after that. */
export function within(promise, ms) {
  return Promise.race([promise.catch(() => undefined), new Promise((r) => setTimeout(r, ms))]);
}

// ---------------------------------------------------------------------------
// "Find on map": a place name with no map point (spec R22, ADR-0004 amendment
// of 2026-11-30). Only the name is sent, to the app's own server function
// (api/read.js, type "place"). The answer is a suggestion the person confirms.

/**
 * Checks the server's answer on the phone too. Resolves to
 * {lat, lng, confidence, displayName}, or null when the place was not found.
 * Throws on an answer that is not usable. Pure: tested in Node.
 */
export function readPlaceAnswer(json) {
  if (!json || typeof json !== 'object') throw new Error('Not a place answer.');
  const { lat, lng, confidence, displayName } = json;
  if (lat == null && lng == null) return null;
  const ok = Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
    && Number.isFinite(confidence) && confidence >= 0 && confidence <= 1
    && typeof displayName === 'string' && displayName.trim() !== '';
  if (!ok) throw new Error('Not a usable place answer.');
  return { lat, lng, confidence, displayName: displayName.trim() };
}

/** A few plain words for how sure the AI was. */
export function confidenceWords(confidence) {
  if (confidence >= 0.8) return 'Fairly sure';
  if (confidence >= 0.5) return 'Not quite sure';
  return 'Unsure, check it';
}

/**
 * Asks the server for the approximate map point of a place name.
 * Rejects when offline, when the server cannot answer, or after 20 seconds.
 * @returns {Promise<{lat, lng, confidence, displayName}|null>} null: not found
 */
export async function findPlace(name, { fetchFn = globalThis.fetch, timeoutMs = 20000 } = {}) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetchFn('/api/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'place', name: String(name).trim() }), // the name and nothing else
      signal: controller ? controller.signal : undefined,
    });
    if (!res.ok) throw new Error(`Place lookup failed (${res.status}).`);
    return readPlaceAnswer(await res.json());
  } finally {
    if (timer) clearTimeout(timer);
  }
}
