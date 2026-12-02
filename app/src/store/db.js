// On-device storage in the browser's IndexedDB (spec R13, ADR-0003).
// Nothing here talks to a server.
//
// Database "postcard-book", version 2, four object stores:
// - trips      (key: id)
// - fragments  (key: id, index: tripId)  - AI results live on each fragment's aiResult
// - moments    (key: id, index: tripId)  - added in version 2 (ticket 03)
// - replies    (key: id, index: tripId)
//
// Records read back go through the defaults functions in records.js, so
// records saved by an older version get any newer fields.
import { withFragmentDefaults, withMomentDefaults, withReplyDefaults } from '../model/records.js';

const DB_NAME = 'postcard-book';
const DB_VERSION = 2;

let blockedListener = null;
/**
 * Called when another tab of the app holds an older version of the database
 * open. The app should ask the person to close other tabs; opening carries on
 * by itself once they do.
 */
export function onBlocked(fn) { blockedListener = fn; }

/** Thrown when the browser will not let the app store anything. */
export class StorageUnavailableError extends Error {
  constructor(cause) {
    super('This browser is not letting the app save anything on this phone.');
    this.name = 'StorageUnavailableError';
    this.cause = cause;
  }
}

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    let request;
    try {
      if (!globalThis.indexedDB) throw new Error('indexedDB is not available');
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(new StorageUnavailableError(err));
      return;
    }
    request.onupgradeneeded = (event) => {
      const db = request.result;
      const old = event.oldVersion || 0;
      // Each step upgrades from the version before it. Existing stores are
      // reached through request.transaction (the upgrade transaction).
      if (old < 1) {
        db.createObjectStore('trips', { keyPath: 'id' });
        db.createObjectStore('fragments', { keyPath: 'id' }).createIndex('tripId', 'tripId');
        db.createObjectStore('replies', { keyPath: 'id' }).createIndex('tripId', 'tripId');
      }
      if (old < 2) {
        db.createObjectStore('moments', { keyPath: 'id' }).createIndex('tripId', 'tripId');
        // Fragments get their momentId the first time their trip is opened
        // (ui/app.js), because choosing it needs the whole trip.
        const replies = request.transaction.objectStore('replies');
        if (!replies.indexNames.contains('tripId')) replies.createIndex('tripId', 'tripId');
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // If another tab upgrades the database, let go so it can.
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    request.onerror = () => reject(new StorageUnavailableError(request.error));
    // Another tab has the old version open. Do not fail: tell the person, and
    // onsuccess still fires once the other tab lets go.
    request.onblocked = () => { if (blockedListener) blockedListener(); };
  });
  // Let a later call try again instead of remembering the failure forever.
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

/** Runs fn(store) inside a transaction and resolves with the request's result. */
async function run(storeName, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(storeName, mode);
    } catch (err) {
      reject(new StorageUnavailableError(err));
      return;
    }
    let request;
    try {
      request = fn(tx.objectStore(storeName));
    } catch (err) {
      try { tx.abort(); } catch { /* already finished */ }
      // A bad record (DataError, DataCloneError) is our mistake, not the browser's.
      reject(err && /^Data/.test(err.name) ? err : new StorageUnavailableError(err));
      return;
    }
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(storageError(tx.error));
    tx.onabort = () => reject(storageError(tx.error));
  });
}

function storageError(err) {
  // A full phone gives QuotaExceededError; keep it recognisable.
  if (err && err.name === 'QuotaExceededError') {
    const e = new Error('The phone is out of space for this app.');
    e.name = 'QuotaExceededError';
    e.cause = err;
    return e;
  }
  return new StorageUnavailableError(err);
}

/** Resolves true if storage works, false if not. Never throws. */
export async function storageWorks() {
  try {
    await openDb();
    return true;
  } catch {
    return false;
  }
}

/** Asks the browser not to clear this app's data (helps on Safari, ADR-0003). */
export async function askToKeepData() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch { /* not supported: fine */ }
  return false;
}

// Trips

export async function listTrips() {
  const trips = await run('trips', 'readonly', (s) => s.getAll());
  // Newest first.
  return trips.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}
export const getTrip = (id) => run('trips', 'readonly', (s) => s.get(id));
export const putTrip = (trip) => run('trips', 'readwrite', (s) => s.put(trip));

// Fragments

export const listFragments = async (tripId) =>
  (await run('fragments', 'readonly', (s) => s.index('tripId').getAll(IDBKeyRange.only(tripId)))).map(withFragmentDefaults);
export const getFragment = async (id) => withFragmentDefaults(await run('fragments', 'readonly', (s) => s.get(id)));
export const putFragment = (fragment) => run('fragments', 'readwrite', (s) => s.put(fragment));
export const deleteFragment = (id) => run('fragments', 'readwrite', (s) => s.delete(id));

// Moments (version 2). Which Fragments are in a Moment is stored on the
// Fragments (momentId); these records hold choices about the Moment.

export const listMoments = async (tripId) =>
  (await run('moments', 'readonly', (s) => s.index('tripId').getAll(IDBKeyRange.only(tripId)))).map(withMomentDefaults);
export const getMoment = async (id) => withMomentDefaults(await run('moments', 'readonly', (s) => s.get(id)));
export const putMoment = (moment) => run('moments', 'readwrite', (s) => s.put(moment));
export const deleteMoment = (id) => run('moments', 'readwrite', (s) => s.delete(id));

// Saving a Fragment with its Moment (store/save.js) changes up to three stores.
// They are written in ONE readwrite transaction, so either every change is
// saved or none is: a Fragment can never point at a Moment that was not
// saved, and Replies never move without their Fragment.

/**
 * Writes a set of changes in one transaction over fragments, moments and replies.
 * @param {object} changes
 * @param {object[]} [changes.fragments] Fragments to put
 * @param {object[]} [changes.moments] Moment records to put
 * @param {string[]} [changes.deleteMomentIds] Moment records to delete
 * @param {object[]} [changes.replies] Replies to put
 */
export async function saveChanges({ fragments = [], moments = [], deleteMomentIds = [], replies = [] }) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(['fragments', 'moments', 'replies'], 'readwrite');
    } catch (err) {
      reject(new StorageUnavailableError(err));
      return;
    }
    try {
      const f = tx.objectStore('fragments');
      const m = tx.objectStore('moments');
      const r = tx.objectStore('replies');
      for (const x of moments) m.put(x);
      for (const id of deleteMomentIds) m.delete(id);
      for (const x of fragments) f.put(x);
      for (const x of replies) r.put(x);
    } catch (err) {
      try { tx.abort(); } catch { /* already finished */ }
      reject(err && /^Data/.test(err.name) ? err : new StorageUnavailableError(err));
      return;
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(storageError(tx.error));
    tx.onabort = () => reject(storageError(tx.error));
  });
}

/**
 * Deletes some of a trip's Fragments in one transaction, with the Replies about them. When `momentId` is given the
 * Moment goes too (its record and every Reply to it): used when a whole Moment is removed, or its last Fragment.
 */
export async function removeFragments(tripId, fragmentIds, momentId = null) {
  const db = await openDb(), ids = new Set(fragmentIds);
  return new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction(['fragments', 'moments', 'replies'], 'readwrite'); } catch (err) { reject(new StorageUnavailableError(err)); return; }
    for (const id of ids) tx.objectStore('fragments').delete(id);
    if (momentId) tx.objectStore('moments').delete(momentId);
    const req = tx.objectStore('replies').index('tripId').openCursor(IDBKeyRange.only(tripId));
    req.onsuccess = () => { const c = req.result; if (!c) return; if (ids.has(c.value.fragmentId) || (momentId && c.value.momentId === momentId)) c.delete(); c.continue(); };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(storageError(tx.error));
    tx.onabort = () => reject(storageError(tx.error));
  });
}

/** Deletes a trip and everything in it (fragments, moments, replies) in one transaction: all or nothing. */
export async function deleteTripAndContents(tripId) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction(['trips', 'fragments', 'moments', 'replies'], 'readwrite'); } catch (err) { reject(new StorageUnavailableError(err)); return; }
    tx.objectStore('trips').delete(tripId);
    for (const name of ['fragments', 'moments', 'replies']) {
      const req = tx.objectStore(name).index('tripId').openCursor(IDBKeyRange.only(tripId));
      req.onsuccess = () => { const c = req.result; if (c) { c.delete(); c.continue(); } };
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(storageError(tx.error));
    tx.onabort = () => reject(storageError(tx.error));
  });
}

// Replies

export const listReplies = async (tripId) =>
  (await run('replies', 'readonly', (s) => s.index('tripId').getAll(IDBKeyRange.only(tripId)))).map(withReplyDefaults);
export const putReply = (reply) => run('replies', 'readwrite', (s) => s.put(reply));
