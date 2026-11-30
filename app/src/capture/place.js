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
