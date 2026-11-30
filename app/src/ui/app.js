// The screens: home with the trip list, "Start a new trip" (ticket 02), the
// trip's book (ticket 04, in book.js) and capture (ticket 03, in capture.js).
// Simple hash routes so reload keeps the screen:
//   #/                            home and trip list
//   #/new                         start a new trip
//   #/trip/<id>                   the book's cover and the Capture button
//   #/trip/<id>/map               the map endpaper and the contents
//   #/trip/<id>/page/<mid>        the book's pages, open at one Moment
//   #/trip/<id>/capture           choose what to capture
//   #/trip/<id>/capture/<type>    capture one Fragment
//   #/trip/<id>/fragment/<fid>    change a Fragment's place or time
import { makeTrip } from '../model/records.js';
import * as db from '../store/db.js';
import { h, setScreen, go, blobUrl, leaveScreen } from './dom.js';
import { renderCaptureChooser, renderCapture, renderEditFragment } from './capture.js';
import { renderCover, renderEndpaper, renderPages } from './book.js';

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
    return renderCover(root, trip);
  }
  return renderHome(root);
}

/** decodeURIComponent, or null for a broken link such as #/trip/%E0. */
function safeDecode(text) {
  try { return decodeURIComponent(text); } catch { return null; }
}

function blankCard() {
  // A blank postcard as the cover image. Cards always have square corners.
  return h('div', { class: 'card', 'aria-hidden': 'true' },
    h('div', { class: 'card-msg' }, h('span', { class: 'line' }), h('span', { class: 'line' }), h('span', { class: 'line' })),
    h('div', { class: 'card-addr' }, h('span', { class: 'stamp' }), h('span', { class: 'line' }), h('span', { class: 'line' })),
  );
}

async function renderHome(root) {
  const trips = await db.listTrips();
  const list = trips.length
    ? h('section', { class: 'trips', 'aria-labelledby': 'trips-heading' },
        h('h2', { id: 'trips-heading', class: 'section-title' }, 'Your trips'),
        h('ul', { class: 'trip-list' },
          trips.map((t) => h('li', {},
            h('a', { class: 'trip-link', href: `#/trip/${encodeURIComponent(t.id)}` },
              h('span', { class: 'trip-name' }, t.name),
              h('span', { class: 'trip-date' }, `Started ${formatDate(t.createdAt)}`),
            ),
          )),
        ),
      )
    : null;

  setScreen(root, h('main', { class: 'home' },
    blankCard(),
    h('h1', { class: 'title' }, 'Hither'),
    h('p', { class: 'tagline' }, 'Keep the moments of a trip as postcards.'),
    h('button', { class: 'btn', type: 'button', id: 'start-trip', onclick: () => go('/new') }, 'Start a trip'),
    list,
  ));
}

function renderNewTrip(root) {
  const input = h('input', {
    id: 'trip-name', name: 'trip-name', type: 'text', class: 'field',
    placeholder: 'Japan', autocomplete: 'off', maxlength: '80', required: true, 'data-autofocus': true,
    'aria-describedby': 'trip-name-hint',
  });
  const error = h('p', { class: 'form-error', id: 'trip-name-error', role: 'alert' });
  input.addEventListener('input', () => { error.textContent = ''; input.removeAttribute('aria-invalid'); });

  async function onsubmit(event) {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) {
      error.textContent = 'Give the trip a name first.';
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    try {
      const trip = makeTrip({ name });
      await db.putTrip(trip);
      db.askToKeepData();
      go(`/trip/${encodeURIComponent(trip.id)}`);
    } catch (err) {
      button.disabled = false;
      error.textContent = messageFor(err);
    }
  }

  const form = h('form', { class: 'stack', onsubmit, novalidate: true },
    h('label', { for: 'trip-name', class: 'label' }, 'Trip name'),
    h('p', { id: 'trip-name-hint', class: 'hint' }, 'Where are you going? For example, "Japan".'),
    input,
    error,
    h('div', { class: 'actions' },
      h('button', { class: 'btn', type: 'submit' }, 'Start the trip'),
      h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => go('/') }, 'Cancel'),
    ),
  );

  setScreen(root, h('main', { class: 'page' },
    h('h1', { class: 'page-title' }, 'Start a new trip'),
    form,
  ), 'Start a new trip');
}

function renderTripNotFound(root) {
  setScreen(root, h('main', { class: 'page' },
    h('h1', { class: 'page-title' }, 'Trip not found'),
    h('p', { class: 'body' }, 'This trip is not saved on this phone.'),
    h('a', { class: 'btn btn-quiet', href: '#/' }, 'All trips'),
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
    h('button', { class: 'btn', type: 'button', onclick: () => location.reload() }, 'Try again'),
  ), 'Trips cannot be saved here');
}

function showError(root, err) {
  console.error(err);
  if (err && err.name === 'StorageUnavailableError') return renderStorageProblem(root);
  setScreen(root, h('main', { class: 'page' },
    h('h1', { class: 'page-title' }, 'Something went wrong'),
    h('p', { class: 'body', role: 'alert' }, messageFor(err, 'loaded')),
    h('a', { class: 'btn btn-quiet', href: '#/' }, 'All trips'),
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

