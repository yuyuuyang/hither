// The screens: home with the trip list, "Start a new trip" (ticket 02), the
// trip's book (ticket 04, in book.js) and capture (ticket 03, in capture.js).
// Simple hash routes so reload keeps the screen:
//   #/                            home and trip list
//   #/new                         start a new trip
//   #/trip/<id>                   the trip's home route (ticket 13, route.js)
//   #/trip/<id>/map               the map endpaper and the contents
//   #/trip/<id>/page/<mid>        the book's pages, open at one Moment
//   #/trip/<id>/capture           choose what to capture
//   #/trip/<id>/capture/<type>    capture one Fragment
//   #/trip/<id>/fragment/<fid>    change a Fragment's place or time
import { makeTrip } from '../model/records.js';
import * as db from '../store/db.js';
import { h, setScreen, go, replaceWith, blobUrl, leaveScreen } from './dom.js';
import { renderCaptureChooser, renderCapture, renderEditFragment } from './capture.js';
import { renderEndpaper, renderPages } from './book.js';
import { renderRoute } from './route.js';
import { svgUrl, landingHillsSVG } from './paint.js';

const storageMessage = (action = 'saved') =>
  `This browser is not letting the app use storage on this phone, so trips cannot be ${action}. ` +
  'This happens in a private window or when website data is blocked. ' +
  'Open the link in a normal browser window, or allow website data in your settings, then try again.';

export function startApp(root) {
  db.onBlocked(() => renderBlocked(root));
  const render = () => route(root).catch((err) => showError(root, err));
  window.addEventListener('hashchange', render);
  render();
}

async function route(root) {
  // Stop whatever the screen being left was doing (a recording) straight away,
  // before the next screen loads.
  leaveScreen();
  const hash = location.hash.replace(/^#/, '') || '/';
  if (!(await db.storageWorks())) return renderStorageProblem(root);
  if (hash === '/new') return renderNewTrip(root);
  if (hash === '/trips') return renderHome(root);
  const m = hash.match(/^\/trip\/([^/]+)(?:\/(capture|fragment|map|page)(?:\/([^/]+))?)?$/);
  if (m) {
    const id = safeDecode(m[1]);
    const sub = m[3] != null ? safeDecode(m[3]) : null;
    if (id == null || (m[3] != null && sub == null)) return renderTripNotFound(root);
    const trip = await db.getTrip(id);
    if (!trip) return renderTripNotFound(root);
    if (m[2] === 'capture' && sub) return renderCapture(root, trip, sub);
    if (m[2] === 'capture') return renderCaptureChooser(root, trip);
    if (m[2] === 'fragment' && sub) return renderEditFragment(root, trip, sub);
    if (m[2] === 'map' && !sub) return renderEndpaper(root, trip);
    if (m[2] === 'page' && sub) return renderPages(root, trip, sub);
    return renderRoute(root, trip);
  }
  return renderHome(root);
}

/** decodeURIComponent, or null for a broken link such as #/trip/%E0. */
function safeDecode(text) {
  try { return decodeURIComponent(text); } catch { return null; }
}


// The start of the app, made from the journal prototype's parts (it only designed the trip itself):
// opening the app goes straight to the last trip (its landing, then its route); the trip list and the first
// screen are set like the landing; a new trip is named on the same writing sheet as a capture.
const LAST = 'hither-last-trip';
export const rememberTrip = (id) => { try { localStorage.setItem(LAST, id); } catch { /* private mode */ } };
const lastTrip = () => { try { return localStorage.getItem(LAST); } catch { return null; } };

async function renderHome(root) {
  const trips = await db.listTrips();
  // straight to the last trip, unless the person asked for the list (#/trips)
  if (!location.hash.startsWith('#/trips')) {
    const last = trips.find((t) => t.id === lastTrip()) || trips[0];
    if (last) return replaceWith(`/trip/${encodeURIComponent(last.id)}`);
  }
  const when = new Map(await Promise.all(trips.map(async (t) => {
    const times = (await db.listFragments(t.id)).map((f) => Date.parse(f.time)).filter(Number.isFinite);
    return [t.id, times.length ? Math.min(...times) : null];
  })));
  const hills = h('div', { class: 'home-hills', 'aria-hidden': 'true', style: `background-image:${svgUrl(landingHillsSVG('fresh'))}` });
  if (!trips.length) {
    setScreen(root, h('main', { class: 'start' },
      hills,
      h('div', { class: 'landing-title start-title' },
        h('span', { class: 'landing-label' }, 'Hither'),
        h('h1', {}, 'Moments, ', h('em', {}, 'kept')),
        h('p', {}, 'Each place you stop becomes a postcard'),
        h('button', { type: 'button', class: 'landing-enter', id: 'start-trip', onclick: () => go('/new') }, 'Start a trip'),
      ),
    ), 'Hither');
    return;
  }
  setScreen(root, h('main', { class: 'start' },
    hills,
    h('div', { class: 'landing-title start-title' },
      h('span', { class: 'landing-label' }, 'Hither · your trips'),
      h('ul', { class: 'trip-list' }, trips.map((t) => {
        // when the trip happened (its first fragment), not when its record was made; "not started yet" if empty
        const first = when.get(t.id);
        const [name, month] = [t.name, first ? new Date(first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'not started yet'];
        return h('li', {}, h('a', { href: `#/trip/${encodeURIComponent(t.id)}`, onclick: () => rememberTrip(t.id) }, name, h('em', {}, `, ${month}`)));
      })),
      h('button', { type: 'button', class: 'landing-enter', id: 'start-trip', onclick: () => go('/new') }, 'Start a trip'),
    ),
  ), 'Your trips');
}

function renderNewTrip(root) {
  const input = h('input', { id: 'trip-name', name: 'trip-name', type: 'text', class: 'field', placeholder: 'Japan', autocomplete: 'off', maxlength: '80', required: true, 'data-autofocus': true });
  const error = h('p', { class: 'form-error', role: 'alert' });
  input.addEventListener('input', () => { error.textContent = ''; input.removeAttribute('aria-invalid'); });
  async function onsubmit(event) {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) { error.textContent = 'Give the trip a name first.'; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    try {
      const trip = makeTrip({ name });
      await db.putTrip(trip);
      db.askToKeepData();
      rememberTrip(trip.id);
      go(`/trip/${encodeURIComponent(trip.id)}`);
    } catch (err) { button.disabled = false; error.textContent = messageFor(err); }
  }
  // the capture sheet, rising over the paper and hills
  const form = h('form', { class: 'sheet writing capture-sheet', onsubmit, novalidate: true, 'aria-labelledby': 'capture-ask' },
    h('div', { class: 'capture-stamp' }, h('span', { class: 'capture-kind' }, 'A new trip'), h('span', { class: 'pt-time' }, new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }))),
    h('h1', { class: 'capture-ask', id: 'capture-ask' }, 'Where are you going?'),
    h('label', { class: 'prompt visually-hidden', for: 'trip-name' }, 'Trip name'),
    input,
    error,
    h('div', { class: 'capture-actions' },
      h('a', { class: 'link', href: '#/trips' }, 'Not now'),
      h('button', { class: 'pop pop-dark capture-keep-it', 'data-shape': 'stamp', type: 'submit' }, 'Begin'),
    ),
  );
  setScreen(root, h('main', { class: 'page capture-page' },
    h('div', { class: 'capture-backdrop', 'aria-hidden': 'true', style: `background-image:${svgUrl(landingHillsSVG('fresh'))}` }),
    form,
  ), 'Start a new trip');
}

function renderTripNotFound(root) {
  setScreen(root, h('main', { class: 'page' },
    h('h1', { class: 'page-title' }, 'Trip not found'),
    h('p', { class: 'body' }, 'This trip is not saved on this phone.'),
    h('a', { class: 'link link-on-table', href: '#/' }, 'All trips'),
  ), 'Trip not found');
}

/** A small preview of one Fragment, for lists. */
export function fragmentPreview(f) {
  const text = (t) => h('span', { class: 'fragment-text' }, t);
  const label = (t) => h('span', { class: 'fragment-type' }, t);
  if (f.type === 'image') {
    return h('span', { class: 'fragment-preview' },
      f.file ? h('img', { class: 'thumb', src: blobUrl(f.file), alt: '' }) : null,
      label(f.imageKind === 'object' ? 'Image, object' : 'Image, scene'),
      f.private ? text('Kept private') : null,
    );
  }
  if (f.type === 'sound') {
    const secs = Number.isFinite(f.duration) ? Math.round(f.duration) : null;
    return h('span', { class: 'fragment-preview' },
      Array.isArray(f.loudness)
        ? h('span', { class: 'bars', 'aria-hidden': 'true' }, f.loudness.map((v) => h('span', { style: `height:${Math.max(8, Math.round(v * 100))}%` })))
        : null,
      label(secs != null ? `Sound, ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : 'Sound'),
    );
  }
  if (f.type === 'quote') {
    return h('span', { class: 'fragment-preview' }, label('Quote'),
      text(`\u201c${f.text}\u201d${f.speaker ? ` \u2014 ${f.speaker}` : ''}`));
  }
  if (f.type === 'sense') {
    const kind = f.senseKind ? f.senseKind[0].toUpperCase() + f.senseKind.slice(1) : 'Sense note';
    return h('span', { class: 'fragment-preview' }, label(`Sense note, ${kind.toLowerCase()}`), text(f.text));
  }
  return h('span', { class: 'fragment-preview' }, label('Reflection'), text(f.text));
}

function renderBlocked(root) {
  setScreen(root, h('main', { class: 'page' },
    h('h1', { class: 'page-title' }, 'Close other tabs of this app'),
    h('p', { class: 'body', role: 'alert' },
      'This app has been updated. It is open in another tab or window, which is holding on to the old version. ' +
      'Close the other tabs of this app; this page carries on by itself.'),
  ), 'Close other tabs of this app');
}

function renderStorageProblem(root) {
  setScreen(root, h('main', { class: 'page' },
    h('h1', { class: 'page-title' }, 'Trips cannot be saved here'),
    h('p', { class: 'body', role: 'alert' }, storageMessage('loaded or saved')),
    h('button', { class: 'btn btn-primary', type: 'button', onclick: () => location.reload() }, 'Try again'),
  ), 'Trips cannot be saved here');
}

function showError(root, err) {
  console.error(err);
  if (err && err.name === 'StorageUnavailableError') return renderStorageProblem(root);
  setScreen(root, h('main', { class: 'page' },
    h('h1', { class: 'page-title' }, 'Something went wrong'),
    h('p', { class: 'body', role: 'alert' }, messageFor(err, 'loaded')),
    h('a', { class: 'link link-on-table', href: '#/' }, 'All trips'),
  ));
}

/** Plain words for an error. `action` is 'saved' or 'loaded'. */
export function messageFor(err, action = 'saved', what = 'The trip') {
  if (err && err.name === 'StorageUnavailableError') return storageMessage(action);
  if (err && err.name === 'QuotaExceededError') return 'The phone is out of space for this app. Free some space, then try again.';
  return `${what} could not be ${action}. Please try again.`;
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

