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
import { h, setScreen, go, replaceWith, blobUrl, leaveScreen, onLeave, onLeaveShown } from './dom.js';
import { renderCaptureChooser, renderCapture, renderEditFragment } from './capture.js';
import { renderEndpaper, renderPages } from './book.js';
import { renderRoute } from './route.js';
import { renderShelf } from './shelf.js';
import { renderRing } from './ring.js';
import { svgUrl, landingHillsSVG, landscapeSVG, seedOf } from './paint.js';
import { momentsFromFragments } from '../model/moments.js';

const storageMessage = (action = 'saved') =>
  `This browser is not letting the app use storage on this phone, so trips cannot be ${action}. ` +
  'This happens in a private window or when website data is blocked. ' +
  'Open the link in a normal browser window, or allow website data in your settings, then try again.';

export function startApp(root) {
  // development only: old demo copies were called "Savannah (demo)"; drop the "(demo)" (contents untouched)
  if (import.meta.env.DEV) db.listTrips().then((ts) => Promise.all(ts.filter((t) => / \(demo\)$/.test(t.name)).map((t) => db.putTrip({ ...t, name: t.name.replace(/ \(demo\)$/, '') })))).then((r) => { if (r?.length) dispatchEvent(new HashChangeEvent('hashchange')); }).catch(() => {});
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
  // the trips page is the ring (the student's choice, 2026-12-02); with no trips yet, the first screen
  if (hash === '/trips' || hash === '/ring') return (await db.listTrips()).length ? renderRing(root) : renderHome(root);
  if (hash === '/stacks') return renderHome(root);   // the earlier trips page (stacks of postcards), kept
  if (hash === '/shelf') return renderShelf(root);   // a test of another trips page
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
  if (!/^#\/(trips|stacks|ring)/.test(location.hash)) {
    const last = trips.find((t) => t.id === lastTrip()) || trips[0];
    if (last) return replaceWith(`/trip/${encodeURIComponent(last.id)}`);
  }
  // what each trip holds: when it happened (its first fragment), its fragments and moments, and up to three
  // postcard pictures (the stills of its scenes, else its photos) for the stack
  const about = new Map(await Promise.all(trips.map(async (t) => {
    const fragments = await db.listFragments(t.id);
    const moments = momentsFromFragments(fragments);
    const records = new Map((await db.listMoments(t.id)).map((m) => [m.id, m]));
    const times = fragments.map((f) => Date.parse(f.time)).filter(Number.isFinite);
    const still = (r) => (r?.thumb && /\|v(9|10|11|12|13|14|15|16|17|18|19)$/.test(r.thumbKey || '') ? r.thumb : null);   // pictures from before v9 may be black
    const pictures = moments.map((m) => still(records.get(m.id)) || m.fragments.find((f) => f.type === 'image' && f.file)?.file).filter(Boolean).slice(-3);
    return [t.id, { first: times.length ? Math.min(...times) : null, fragments: fragments.length, moments: moments.length, pictures }];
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
  const main = h('main', { class: 'start' },
    hills,
    h('div', { class: 'landing-title start-title' },
      h('span', { class: 'landing-label' }, 'Hither · your trips'),
      // each trip as a small fanned stack of its own postcards; newest first. Edit shows Remove under each.
      h('ul', { class: 'trip-stacks' }, [...trips].sort((x, y) => (about.get(y.id).first ?? Infinity) - (about.get(x.id).first ?? Infinity)).map((t) => {
        const a = about.get(t.id);
        const month = a.first ? new Date(a.first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'not started yet';
        const cards = a.pictures.length ? a.pictures : [null];
        const stack = h('span', { class: 'stack', 'aria-hidden': 'true' }, cards.map((pic, k) =>
          h('span', { class: 'stack-card', style: `--k:${k};--n:${cards.length};${pic ? `background-image:url('${blobUrl(pic)}')` : `background-image:${svgUrl(landscapeSVG(seedOf(t.id) + k, ['fresh', 'calm', 'warm'][k % 3]))}`}` })));
        return h('li', { style: `--wob:${(seedOf(t.id) % 7) * 40}ms` },
          h('a', { class: 'trip-open', href: `#/trip/${encodeURIComponent(t.id)}`, onclick: (e) => {
            if (editing()) { e.preventDefault(); if (!held) setEditing(false); held = false; return; }   // in edit mode a tap does not open
            rememberTrip(t.id); replayLanding(t.id);
          }, 'aria-label': `${t.name}, ${month}. ${a.moments} ${a.moments === 1 ? 'postcard' : 'postcards'}` },
            stack, h('span', { class: 'trip-name' }, t.name, h('em', {}, month))),
          // the × on the stack's corner, shown while editing
          h('button', { type: 'button', class: 'trip-x', hidden: true, 'aria-label': `Remove ${t.name}`, onclick: () => confirmRemove(root, t, a) }, '×'),
          // while editing, the name itself is a field (dashed underline and a pencil say so): Enter or leaving it saves
          h('label', { class: 'trip-name-edit', hidden: true },
            h('span', { class: 'visually-hidden' }, `Name of ${t.name}`),
            h('input', { type: 'text', class: 'trip-name-input', value: t.name, maxlength: '80', autocomplete: 'off', spellcheck: 'false', onchange: (e) => renameTrip(e.currentTarget, t, a, month),
              onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } if (e.key === 'Escape') { e.stopPropagation(); e.currentTarget.value = t.name; e.currentTarget.blur(); } } }),
            h('span', { class: 'trip-pencil', 'aria-hidden': 'true' }, '✎'),
            h('em', {}, month)));
      })),
      h('div', { class: 'start-actions' },
        h('button', { type: 'button', class: 'landing-enter', id: 'start-trip', onclick: () => go('/new') }, 'Start a trip'),
        h('button', { type: 'button', class: 'link trips-edit', hidden: true, onclick: () => setEditing(false) }, 'Done')),   // shown only while editing
    ),
  );
  setScreen(root, main, 'Your trips');

  // Press and hold a trip (about half a second) to edit, as on a phone's home screen: every stack wobbles gently and
  // shows an × to remove it. A tap on a stack or on the paper, Done, or Escape ends it. From the keys: Delete on a
  // focused trip asks to remove it.
  const editBtn = main.querySelector('.trips-edit');
  let held = false, timer = 0, down = null;
  function editing() { return main.classList.contains('editing'); }
  function setEditing(on) {
    main.classList.toggle('editing', on);
    main.querySelectorAll('.trip-x, .trip-name-edit').forEach((b) => { b.hidden = !on; });
    editBtn.hidden = !on;
  }
  main.addEventListener('pointerdown', (e) => {
    const open = e.target.closest('.trip-open'); if (!open) return;
    down = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => { held = true; setEditing(true); navigator.vibrate?.(12); }, 520);
  });
  const cancel = () => { clearTimeout(timer); down = null; };
  main.addEventListener('pointermove', (e) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) cancel(); });
  main.addEventListener('pointerup', cancel); main.addEventListener('pointercancel', cancel);
  main.addEventListener('contextmenu', (e) => { if (e.target.closest('.trip-open')) e.preventDefault(); });   // no long-press menu on the link
  main.addEventListener('click', (e) => { if (editing() && !e.target.closest('.trip-open, .trip-x, .trip-name-edit, .trips-edit, #start-trip')) setEditing(false); });
  const onKey = (e) => {
    if (e.key === 'Escape' && editing() && !document.activeElement?.closest?.('.trip-name-edit')) setEditing(false);
    const open = (e.key === 'Delete' || e.key === 'Backspace') && document.activeElement?.closest?.('.trip-open');
    if (open) { e.preventDefault(); open.parentElement.querySelector('.trip-x').click(); }
  };
  async function renameTrip(input, t, a, month) {
    const v = input.value.trim(), li = input.closest('li');
    if (!v || v === t.name) { input.value = t.name; return; }   // an empty name keeps the old one
    try { const fresh = (await db.getTrip(t.id)) || t; await db.putTrip({ ...fresh, name: v }); }
    catch (x) { console.error(x); input.value = t.name; return; }
    t.name = v; input.value = v;
    li.querySelector('.trip-name').firstChild.textContent = v;
    li.querySelector('.trip-open').setAttribute('aria-label', `${v}, ${month}. ${a.moments} ${a.moments === 1 ? 'postcard' : 'postcards'}`);
    li.querySelector('.trip-x').setAttribute('aria-label', `Remove ${v}`);
    li.querySelector('.trip-name-edit .visually-hidden').textContent = `Name of ${v}`;
    li.classList.add('renamed'); setTimeout(() => li.classList.remove('renamed'), 900);
  }
  addEventListener('keydown', onKey); onLeaveShown(() => removeEventListener('keydown', onKey));   // after setScreen: this screen's own leave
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


/** Tapping a trip plays its landing again (it normally plays once a visit). */
function replayLanding(tripId) { try { sessionStorage.removeItem(`hither-landed-${tripId}`); } catch { /* private mode */ } }

/** Removing a trip: everything is only on this phone, so it is said plainly and asked once. */
export function confirmRemove(root, trip, a, env = null, after = null) {
  const veil = h('div', { class: 'capture-veil on' });
  const close = () => { veil.remove(); layer.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const remove = async (e) => {
    e.currentTarget.disabled = true;
    try {
      await db.deleteTripAndContents(trip.id);
      try { if (localStorage.getItem(LAST) === trip.id) localStorage.removeItem(LAST); } catch { /* private mode */ }
      close();
      const done = after || (() => { const status = document.getElementById('rack-status'); renderHome(root).then(() => { const st = document.getElementById('rack-status'); if (st) st.textContent = `${trip.name} was removed from this phone.`; }); void status; });
      if (env && !matchMedia('(prefers-reduced-motion: reduce)').matches) env.animate([{ translate: '0 0', opacity: 1 }, { translate: '0 -30px', opacity: 0 }], { duration: 400, easing: 'ease-in', fill: 'forwards' }).onfinish = done;
      else done();
    } catch (err) { console.error(err); e.currentTarget.disabled = false; layer.querySelector('.form-error').textContent = messageFor(err, 'removed'); }
  };
  const what = [a.moments && `its ${a.moments} ${a.moments === 1 ? 'postcard' : 'postcards'}`, a.fragments && `${a.fragments} ${a.fragments === 1 ? 'fragment' : 'fragments'}`].filter(Boolean).join(' and ');
  const layer = h('div', { class: 'capture-layer', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'remove-ask', 'aria-describedby': 'remove-what' },
    h('div', { class: 'sheet writing capture-sheet' },
      h('h1', { class: 'capture-ask', id: 'remove-ask' }, `Remove ${trip.name} from this phone?`),
      h('p', { class: 'remove-what', id: 'remove-what' }, `${what ? `${what[0].toUpperCase()}${what.slice(1)} will be deleted.` : 'It will be deleted.'} They are kept only on this phone, so this cannot be undone.`),
      h('p', { class: 'form-error', role: 'alert' }),
      h('div', { class: 'capture-actions' },
        h('button', { type: 'button', class: 'link', onclick: close }, 'Keep the trip'),
        h('button', { type: 'button', class: 'pop pop-dark remove-confirm', 'data-shape': 'dogear', onclick: remove }, `Remove ${trip.name}`)),
    ));
  layer.addEventListener('click', (e) => { if (e.target === layer) close(); });
  addEventListener('keydown', onKey);
  document.body.append(veil, layer);
  layer.querySelector('.link').focus();
}
