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
  // what each trip holds: when it happened (its first fragment), its fragments and moments, and up to three
  // postcard pictures (the stills of its scenes, else its photos) for the stack
  const about = new Map(await Promise.all(trips.map(async (t) => {
    const fragments = await db.listFragments(t.id);
    const moments = momentsFromFragments(fragments);
    const records = new Map((await db.listMoments(t.id)).map((m) => [m.id, m]));
    const times = fragments.map((f) => Date.parse(f.time)).filter(Number.isFinite);
    const still = (r) => (r?.thumb && /\|v9$/.test(r.thumbKey || '') ? r.thumb : null);   // pictures from before v9 may be black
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
  const sorted = [...trips].sort((x, y) => (about.get(y.id).first ?? Infinity) - (about.get(x.id).first ?? Infinity));
  // two ways to show the trips, to compare: ?trips=shelf (journals on a shelf) or ?trips=mail (envelopes, default)
  const asked = new URLSearchParams(location.search).get('trips');
  try { if (asked === 'shelf' || asked === 'mail') localStorage.setItem('hither-trips-view', asked); } catch { /* private mode */ }
  let view = asked; try { view = view || localStorage.getItem('hither-trips-view'); } catch { /* ignore */ }
  if (view === 'shelf') return renderShelf(root, sorted, about, hills);
  setScreen(root, h('main', { class: 'start start-rack' },
    hills,
    h('div', { class: 'landing-title start-title' },
      h('span', { class: 'landing-label' }, 'Hither'),
      h('h1', { class: 'rack-title' }, 'Your trips'),
      // mail arriving home: each trip an opened envelope in a letter rack, its own postcards peeking out, stamped
      // with its newest picture and postmarked with its month, addressed "To: me, now". "Turn over" shows their
      // backs, where a trip is renamed or removed from this phone.
      h('p', { class: 'rack-note' }, 'kept on this phone only'),
      h('div', { class: 'rack-box' },
        h('ul', { class: 'rack' }, sorted.map((t, i) => envelope(t, about.get(t.id), i))),
        h('div', { class: 'rack-front', 'aria-hidden': 'true' })),
      h('div', { class: 'start-actions rack-actions' },
        h('button', { type: 'button', class: 'landing-enter', id: 'start-trip', onclick: () => go('/new') }, 'Start a trip'),
        h('button', { type: 'button', class: 'link trips-turn', 'aria-pressed': 'false', onclick: (e) => turnOver(root, e.currentTarget) }, 'Turn over to rename or remove')),
      h('p', { class: 'visually-hidden', role: 'status', id: 'rack-status' }),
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


/** Tapping a trip plays its landing again (it normally plays once a visit). */
function replayLanding(tripId) { try { sessionStorage.removeItem(`hither-landed-${tripId}`); } catch { /* private mode */ } }

/** Removing a trip: everything is only on this phone, so it is said plainly and asked once. */
function confirmRemove(root, trip, a, env = null) {
  const veil = h('div', { class: 'capture-veil on' });
  const close = () => { veil.remove(); layer.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const remove = async (e) => {
    e.currentTarget.disabled = true;
    try {
      await db.deleteTripAndContents(trip.id);
      try { if (localStorage.getItem(LAST) === trip.id) localStorage.removeItem(LAST); } catch { /* private mode */ }
      close();
      const done = () => { const status = document.getElementById('rack-status'); renderHome(root).then(() => { const st = document.getElementById('rack-status'); if (st) st.textContent = `${trip.name} was removed from this phone.`; }); void status; };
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
        h('button', { type: 'button', class: 'pop pop-dark remove-confirm', 'data-shape': 'dogear', onclick: remove }, 'Remove')),
    ));
  layer.addEventListener('click', (e) => { if (e.target === layer) close(); });
  addEventListener('keydown', onKey);
  document.body.append(veil, layer);
  layer.querySelector('.link').focus();
}

// ---- an envelope in the rack: its front (a link into the trip) and its back (rename, remove) ----
const shortMonth = (ms) => new Date(ms).toLocaleDateString(undefined, { month: 'short' }).toUpperCase();
function envelope(t, a, i) {
  const month = a.first ? new Date(a.first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'not started yet';
  const pics = a.pictures.slice(-3);
  const art = (pic, k) => pic ? `background-image:url('${blobUrl(pic)}')` : `background-image:${svgUrl(landscapeSVG(seedOf(t.id) + k, ['fresh', 'calm', 'warm'][k % 3]))}`;
  const tilt = [0.5, -0.4, 0.3, -0.6, 0.2][i % 5], shift = [2, -3, 3, -2, 1][i % 5];
  const front = h('a', { class: 'env-front', href: `#/trip/${encodeURIComponent(t.id)}`,
    'aria-label': `${t.name}, ${month}. ${a.moments} ${a.moments === 1 ? 'postcard' : 'postcards'}`,
    onclick: (e) => { e.preventDefault(); openEnvelope(t, e.currentTarget.closest('.env')); } },
    h('span', { class: 'env-peek', 'aria-hidden': 'true' }, pics.map((pic, k) => h('span', { class: 'env-card', style: `${art(pic, k)};--k:${k}` }))),
    h('span', { class: `env-stamp${pics.length ? '' : ' blank'}`, 'aria-hidden': 'true', style: pics.length ? art(pics[pics.length - 1], 0) : '' }),
    h('span', { class: `env-pm${a.first ? '' : ' blank'}`, 'aria-hidden': 'true' }, a.first ? shortMonth(a.first) : ''),
    a.first ? h('span', { class: 'env-cancel', 'aria-hidden': 'true' }) : null,
    h('span', { class: 'env-to' }, h('span', { class: 'env-name' }, t.name), h('span', { class: 'env-line' }, 'To: me, now'),
      h('span', { class: 'env-rule', 'aria-hidden': 'true' }), h('span', { class: 'env-rule short', 'aria-hidden': 'true' })));
  const back = h('div', { class: 'env-back', hidden: true },
    h('span', { class: 'env-from' }, 'From: ', h('span', { class: 'env-name' }, t.name)),
    h('span', { class: 'env-month' }, month),
    h('span', { class: 'env-acts' },
      h('button', { type: 'button', class: 'link', 'aria-label': `Rename ${t.name}`, onclick: (e) => renameInPlace(t, e.currentTarget.closest('.env')) }, 'Rename'),
      h('button', { type: 'button', class: 'link env-remove', 'aria-label': `Remove ${t.name} from this phone`, onclick: (e) => confirmRemove(document.getElementById('app'), t, a, e.currentTarget.closest('.env')) }, 'Remove from this phone')));
  // earlier envelopes stand in front, so each one's opened flap tucks behind the envelope above it
  return h('li', { class: `env${pics.length ? ' has-pics' : ''}`, style: `--r:${tilt}deg;--x:${shift}px;--i:${i};z-index:${100 - i}` }, h('span', { class: 'env-flap', 'aria-hidden': 'true' }), front, back);
}

/** Opening: the envelope rises from the rack and its postcards slide out, then the trip's landing plays. */
function openEnvelope(t, env) {
  rememberTrip(t.id); replayLanding(t.id);
  const go2 = () => go(`/trip/${encodeURIComponent(t.id)}`);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !env) return go2();
  env.animate([{ translate: '0 0' }, { translate: '0 -36px' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
  env.querySelectorAll('.env-card').forEach((c, k) => c.animate([{ translate: '0 0' }, { translate: `${(k - 1) * 14}px -46px` }], { duration: 420, delay: 60 + k * 50, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }));
  setTimeout(go2, 460);
}

/** "Turn over": every envelope shows its back (rename, remove); "Turn back" shows the fronts again. */
function turnOver(root, btn) {
  const on = btn.getAttribute('aria-pressed') !== 'true';
  btn.setAttribute('aria-pressed', String(on));
  btn.textContent = on ? 'Turn back' : 'Turn over to rename or remove';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.querySelector('.rack')?.classList.toggle('spread', on);   // turned over, the envelopes are spread out so every back can be read
  root.querySelectorAll('.env').forEach((env, k) => {
    const swap = () => { env.querySelector('.env-front').hidden = on; env.querySelector('.env-back').hidden = !on; env.classList.toggle('turned', on); };
    if (reduce) return swap();
    // a 2D turn: squash to its edge, swap faces, open again; one after another
    env.animate([{ scale: '1 1' }, { scale: '0.02 1' }], { duration: 170, delay: k * 50, easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
      swap(); env.animate([{ scale: '0.02 1' }, { scale: '1 1' }], { duration: 210, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
    };
  });
  const status = root.querySelector('#rack-status'); if (status) status.textContent = on ? 'Turned over. Each trip can be renamed or removed.' : 'Turned back.';
}

/** Rename: the return address becomes a line to write on. */
function renameInPlace(t, env) {
  const from = env.querySelector('.env-from');
  if (env.querySelector('.env-rename')) return env.querySelector('.env-rename input').focus();
  const input = h('input', { type: 'text', id: `rename-${t.id}`, maxlength: '80', autocomplete: 'off', value: t.name });
  const error = h('span', { class: 'form-error env-error', role: 'alert' });
  const form = h('form', { class: 'env-rename', onsubmit: async (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) { error.textContent = 'Give the trip a name first.'; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
    try {
      await db.putTrip({ ...t, name });
      t.name = name;
      env.querySelectorAll('.env-name').forEach((n) => { n.textContent = name; });
      from.querySelector('.env-name').textContent = name;   // the return address was off the page while being rewritten
      form.replaceWith(from); from.hidden = false;
      const status = document.getElementById('rack-status'); if (status) status.textContent = `Renamed to ${name}.`;
      env.querySelector('.env-acts .link').focus();
    } catch (err) { console.error(err); error.textContent = messageFor(err); }
  } },
    h('label', { for: input.id, class: 'visually-hidden' }, 'New name'), input,
    h('button', { type: 'submit', class: 'link' }, 'Save'),
    h('button', { type: 'button', class: 'link', onclick: () => { form.replaceWith(from); from.hidden = false; env.querySelector('.env-acts .link').focus(); } }, 'Cancel'),
    error);
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); form.replaceWith(from); from.hidden = false; env.querySelector('.env-acts .link').focus(); } });
  from.replaceWith(form); input.focus(); input.select();
}

// ---- the trips as a shelf of travel journals: a slim journal per trip, a postcard tucked in its top; tapping a
// spine pulls it out and opens its inside cover (rename on the name label, open the trip, remove) ----
const JOURNAL = ['#b9c6a4', '#c9b9a2', '#aebdc6', '#d6c3a0', '#c4b0bf', '#a9b8a0', '#cfc0a8', '#b7c2c9'];
function renderShelf(root, trips, about, hills) {
  const spine = (t, i) => {
    const a = about.get(t.id), pic = a.pictures[a.pictures.length - 1];
    const art = pic ? `background-image:url('${blobUrl(pic)}')` : `background-image:${svgUrl(landscapeSVG(seedOf(t.id), 'calm'))}`;
    const colour = JOURNAL[seedOf(t.id) % JOURNAL.length], tall = 150 + (seedOf(t.id) % 4) * 10 + Math.min(30, a.moments * 6);
    const month = a.first ? new Date(a.first).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : 'new';
    return h('li', { class: 'journal', style: `--c:${colour};--h:${tall}px;--t:${[-6, 5, -3, 4, -5][i % 5]}deg;--i:${i}` },
      h('button', { type: 'button', class: 'journal-spine', 'aria-haspopup': 'dialog',
        'aria-label': `${t.name}, ${a.first ? new Date(a.first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'not started yet'}. ${a.moments} ${a.moments === 1 ? 'postcard' : 'postcards'}`,
        onclick: (e) => openJournal(root, t, a, art, e.currentTarget) },
        h('span', { class: 'journal-tuck', style: art, 'aria-hidden': 'true' }),
        h('span', { class: 'journal-back', 'aria-hidden': 'true' },
          h('span', { class: 'journal-name' }, t.name),
          h('span', { class: 'journal-month' }, month))));
  };
  // up to five journals a shelf
  const shelves = []; for (let i = 0; i < trips.length; i += 5) shelves.push(trips.slice(i, i + 5));
  setScreen(root, h('main', { class: 'start start-rack start-shelf' },
    hills,
    h('div', { class: 'landing-title start-title' },
      h('span', { class: 'landing-label' }, 'Hither'),
      h('h1', { class: 'rack-title' }, 'Your trips'),
      h('p', { class: 'rack-note' }, 'kept on this phone only'),
      shelves.map((row, r) => h('div', { class: 'shelf' },
        h('ul', { class: 'shelf-row', 'aria-label': r ? undefined : 'Your trips' }, row.map((t, k) => spine(t, r * 5 + k))),
        h('div', { class: 'shelf-board', 'aria-hidden': 'true' }))),
      h('div', { class: 'start-actions rack-actions' },
        h('button', { type: 'button', class: 'landing-enter', id: 'start-trip', onclick: () => go('/new') }, 'Start a trip')),
      h('p', { class: 'visually-hidden', role: 'status', id: 'rack-status' }),
    ),
  ), 'Your trips');
}

function openJournal(root, t, a, art, from) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const veil = h('div', { class: 'capture-veil' });
  const month = a.first ? new Date(a.first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'not started yet';
  const close = () => { removeEventListener('keydown', onKey); veil.remove(); cover.remove(); from.focus(); };
  const onKey = (e) => { if (e.key === 'Escape' && !cover.querySelector('.env-rename')) close(); };
  const label = h('button', { type: 'button', class: 'journal-label', 'aria-label': `Rename ${t.name}` }, t.name);
  label.addEventListener('click', () => {
    const input = h('input', { type: 'text', id: `rename-${t.id}`, maxlength: '80', autocomplete: 'off', value: t.name });
    const error = h('span', { class: 'form-error env-error', role: 'alert' });
    const done = () => { form.replaceWith(label); label.focus(); };
    const form = h('form', { class: 'env-rename journal-rename', onsubmit: async (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name) { error.textContent = 'Give the trip a name first.'; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
      try { await db.putTrip({ ...t, name }); t.name = name; label.textContent = name; label.setAttribute('aria-label', `Rename ${name}`); from.querySelector('.journal-name').textContent = name; done(); }
      catch (err) { console.error(err); error.textContent = messageFor(err); }
    } },
      h('label', { for: input.id, class: 'visually-hidden' }, 'New name'), input,
      h('button', { type: 'submit', class: 'link' }, 'Save'), h('button', { type: 'button', class: 'link', onclick: done }, 'Cancel'), error);
    input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); done(); } });
    label.replaceWith(form); input.focus(); input.select();
  });
  const cover = h('div', { class: 'journal-cover', role: 'dialog', 'aria-modal': 'true', 'aria-label': t.name, style: `--c:${from.closest('.journal').style.getPropertyValue('--c')}` },
    h('div', { class: 'journal-inside' },
      h('span', { class: 'journal-photo', style: art, 'aria-hidden': 'true' }),
      label,
      h('span', { class: 'journal-meta' }, `${month} · ${a.moments} ${a.moments === 1 ? 'postcard' : 'postcards'}`),
      h('div', { class: 'journal-acts' },
        h('button', { type: 'button', class: 'link', onclick: close }, 'Back to the shelf'),
        h('button', { type: 'button', class: 'pop pop-green', 'data-shape': 'envelope', id: 'journal-open', onclick: () => { removeEventListener('keydown', onKey); rememberTrip(t.id); replayLanding(t.id); veil.remove(); cover.remove(); go(`/trip/${encodeURIComponent(t.id)}`); } }, 'Open the trip')),
      h('button', { type: 'button', class: 'link journal-remove', onclick: () => { close(); confirmRemove(root, t, a); } }, 'Remove this trip')));
  veil.addEventListener('click', close);
  addEventListener('keydown', onKey);
  document.body.append(veil, cover);
  requestAnimationFrame(() => veil.classList.add('on'));
  if (!reduce) {
    // pulled up out of the shelf, then the cover swings open on its left edge
    const r = from.getBoundingClientRect(), b = cover.getBoundingClientRect();
    cover.animate([{ transform: `translate(${r.left - b.left}px, ${r.top - b.top}px) scale(${r.width / b.width}, ${r.height / b.height})`, opacity: .6 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.2,.7,.2,1)' });
    cover.querySelector('.journal-inside').animate([{ transform: 'perspective(900px) rotateY(-70deg)', transformOrigin: 'left center' }, { transform: 'none', transformOrigin: 'left center' }], { duration: 520, delay: 200, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
  }
  cover.querySelector('#journal-open').focus();
}
