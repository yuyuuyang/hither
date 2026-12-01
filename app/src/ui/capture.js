// Capture (ticket 03, spec R1-R4): choose one of five Fragment types, capture
// it with one primary action, and go straight back to the trip page.
// Also the "Change place or time" screen for a saved Fragment.
import { makeFragment, SENSE_KINDS } from '../model/records.js';
import { MOMENT_DISTANCE_METRES, distanceMetres, chooseMomentFor, momentsFromFragments } from '../model/moments.js';
import { placeLabel, momentName } from '../model/book.js';
import { phoneOffsetMinutes, toLocalInputValue, fromLocalInputValue, normaliseTime, lastKnownZone, zoneLabel, shortWhen } from '../model/time.js';
import * as db from '../store/db.js';
import { saveFragment } from '../store/save.js';
import { sealDue } from '../store/seal.js';
import { getHere, within, findPlace, confidenceWords } from '../capture/place.js';
import { readPhotoInfo, shrinkImage } from '../capture/image.js';
import {
  canRecord, startRecording, readSound, checkChosenSound, soundLength, MAX_RECORDING_SECONDS, MAX_SOUND_BYTES,
} from '../capture/sound.js';
import { h, setScreen, replaceWith, blobUrl, onLeave, collectLeave } from './dom.js';
import { fragmentPreview, messageFor } from './app.js';
import { typeIcon } from './icons.js';
import { svgUrl, landingHillsSVG } from './paint.js';
import { moodFor } from '../model/look.js';
import { timeOfDay, localHour } from '../model/book.js';

// A short note shown once on the trip page after saving ("Saved").
let flash = null;
export function takeFlash() { const f = flash; flash = null; return f; }
// The fragment just kept, for the route's landing animation (ticket 15): {momentId, fragmentId, isNew}.
let kept = null;
export function takeKept() { const k = kept; kept = null; return k; }

// The question at the top of each capture sheet (as in the journal prototype).
const ASK = { image: 'What did you see?', sound: 'What did you hear?', quote: 'What did they say?', reflection: 'What are you thinking?', sense: 'What did you sense?' };

const TYPES = [
  { type: 'image', name: 'Image', hint: 'A scene or an object' },
  { type: 'sound', name: 'Sound', hint: 'Record or choose one' },
  { type: 'quote', name: 'Quote', hint: 'Something someone said' },
  { type: 'reflection', name: 'Reflection', hint: 'What you are thinking' },
  { type: 'sense', name: 'Sense note', hint: 'A smell, taste, touch or temperature' },
];

const tripHash = (trip) => `/trip/${encodeURIComponent(trip.id)}`;

// Where to go back to after capturing or changing a Fragment: the cover, map
// or page the person tapped Capture (or a Fragment) on. Set by the book's
// screens; after a reload it is forgotten and the cover is used.
let returnTo = null; // {tripId, hash}
/** Remembers the screen to come back to (a hash like "/trip/<id>/map"). */
export function rememberReturn(tripId, hash) {
  const clean = String(hash || '').replace(/^#/, '');
  returnTo = tripId && clean ? { tripId, hash: clean } : null;
}
/** The remembered screen for this trip, or its cover. */
function backTo(trip) {
  const prefix = tripHash(trip);
  if (returnTo && returnTo.tripId === trip.id && (returnTo.hash === prefix || returnTo.hash.startsWith(`${prefix}/`))) {
    return returnTo.hash;
  }
  return prefix;
}
const cameFromPage = (trip) => backTo(trip).startsWith(`${tripHash(trip)}/page/`);

/** Where a photo or recording counts as "just taken": its own time is this recent. */
const JUST_NOW_MS = 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// The chooser

export function renderCaptureChooser(root, trip) {
  setScreen(root, h('main', { class: 'page' },
    h('a', { class: 'back-link', href: `#${backTo(trip)}` }, trip.name),
    h('h1', { class: 'page-title' }, 'Capture'),
    h('p', { class: 'hint' }, 'One fragment at a time.'),
    // The five types as small cut-paper cards on the table, each with its icon.
    h('ul', { class: 'type-grid' },
      TYPES.map((t) => h('li', { class: `type-cell type-cell-${t.type}` },
        h('a', { class: 'type-card', href: `#${tripHash(trip)}/capture/${t.type}`, id: `type-${t.type}` },
          typeIcon(t.type),
          h('span', { class: 'type-text' },
            h('span', { class: 'type-name' }, t.name),
            h('span', { class: 'type-hint' }, t.hint),
          ),
        ),
      )),
    ),
  ), 'Capture');
  // Ask for the position now, so it is ready by the time the fragment is saved.
  getHere().catch(() => {});
}

// ---------------------------------------------------------------------------
// One capture screen per type

export async function renderCapture(root, trip, type) {
  // The page form (a direct link); from the route the same sheet opens over the trip (openCaptureSheet).
  const built = await buildCapture(trip, type, { overlay: false });
  if (!built) return;
  setScreen(root, h('main', { class: 'page capture-page', 'data-type': type },
    built.backdrop,
    h('a', { class: 'back-link capture-back', href: `#${tripHash(trip)}` }, trip.name),
    built.form,
  ), built.name);
  built.shown();
}

/**
 * As in the journal prototype: the writing sheet rises over the route, on the same screen. "Not now", Escape or the
 * trip behind it closes it; "Keep it" saves and the route plays the landing of the piece on its postcard.
 */
let openSheet = null;
export async function openCaptureSheet(trip, type, { onClosed } = {}) {
  if (openSheet) return;
  openSheet = {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const veil = h('div', { class: 'capture-veil' });
  document.body.append(veil);
  requestAnimationFrame(() => veil.classList.add('on'));
  let hooks = [];
  let closing = false;
  const close = (saved) => {
    if (closing) return; closing = true;
    for (const fn of hooks) { try { fn(); } catch (err) { console.error(err); } }
    removeEventListener('keydown', onKey);
    document.documentElement.style.overflow = '';
    const sheet = layer.querySelector('.capture-sheet');
    veil.classList.remove('on');
    const done = () => { layer.remove(); veil.remove(); openSheet = null; onClosed?.(saved); };
    if (reduce || !sheet) done();
    else sheet.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 320, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).onfinish = done;
  };
  const onKey = (e) => { if (e.key === 'Escape') close(false); };
  const built = await buildCapture(trip, type, { overlay: true, close, collect: (fn) => { const [r, hs] = collectLeave(fn); hooks = hs; return r; } });
  if (!built) { veil.remove(); openSheet = null; return; }
  const layer = h('div', { class: 'capture-layer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'capture-ask' }, built.form);
  layer.addEventListener('click', (e) => { if (e.target === layer) close(false); });
  document.body.append(layer);
  document.documentElement.style.overflow = 'hidden';
  addEventListener('keydown', onKey);
  built.shown();
  const first = built.form.querySelector('[data-autofocus]') || built.form.querySelector('.capture-ask');
  if (first) { if (first.tagName === 'H1') first.setAttribute('tabindex', '-1'); first.focus({ preventScroll: true }); }
}

/** Builds the capture sheet for one type. overlay: shown over the route (close() instead of leaving the page). */
async function buildCapture(trip, type, { overlay, close, collect = (fn) => fn() }) {
  const builders = { image: imageForm, sound: soundForm, quote: quoteForm, reflection: reflectionForm, sense: senseForm };
  if (!builders[type]) { if (!overlay) replaceWith(tripHash(trip)); return null; }
  const tripFragments = await db.listFragments(trip.id);
  const sealedIds = new Set((await db.listMoments(trip.id)).filter((m) => m.sealedAt).map((m) => m.id));
  const error = h('p', { class: 'form-error', role: 'alert' });
  const status = h('p', { class: 'hint', role: 'status' });
  const save = h('button', { class: 'btn btn-primary', type: 'submit' }, '');
  // Anything the type's form must stop when it is left (the recorder) is registered with onLeave: on the page it
  // runs on every way out, including the back button; over the route it runs when the sheet closes.
  const { where, joins, spec } = collect(() => {
    const where = placeTimeEditor({ tripFragments, locate: true });
    const joins = joinsLine(trip, tripFragments, where, sealedIds);
    const spec = builders[type]({ where, error, status, save });
    return { where, joins, spec };
  });

  async function onsubmit(event) {
    event.preventDefault();
    error.textContent = '';
    save.disabled = true;
    const was = save.textContent;
    save.textContent = 'Saving';
    try {
      const fields = await spec.collect(); // null means "not ready": collect shows why
      if (!fields) return;
      const pt = await where.getValue();
      const fragment = makeFragment({ tripId: trip.id, type, ...fields, ...pt });
      const before = new Set(tripFragments.map((f) => f.momentId).filter(Boolean));
      const saved = await saveFragment(fragment, { choice: joins.choice() });
      await sealDue(trip.id, { savedInto: saved.momentId });   // moving on ends the other open moments (ADR-0007)
      kept = { momentId: saved.momentId, fragmentId: saved.id, isNew: !before.has(saved.momentId) };
      if (overlay) close(true); else replaceWith(tripHash(trip));
    } catch (err) {
      console.error(err);
      error.textContent = messageFor(err, 'saved', 'The fragment');
    } finally {
      save.disabled = false;
      save.textContent = was;
    }
  }

  const name = TYPES.find((t) => t.type === type).name;
  // A sheet of writing paper, headed by the place and time and one question; the fragment's own fields; where it
  // goes; "Not now" and "Keep it".
  const ask = ASK[type] || name;
  save.className = 'pop pop-dark capture-keep-it'; save.dataset.shape = 'stamp';
  save.textContent = 'Keep it';
  const notNow = overlay
    ? h('button', { type: 'button', class: 'link', onclick: () => close(false) }, 'Not now')
    : h('a', { class: 'link', href: `#${backTo(trip)}` }, 'Not now');
  const form = h('form', { class: 'sheet writing capture-sheet', 'data-type': type, onsubmit, novalidate: true, 'aria-labelledby': 'capture-ask' },
    h('div', { class: 'capture-stamp' }, where.el),
    h('h1', { class: 'capture-ask', id: 'capture-ask' }, ask),
    spec.body,
    joins.el,
    status,
    error,
    h('div', { class: 'capture-actions' }, notNow, save),
  );
  // the question is the heading now: a field label that only repeats it is kept for screen readers only
  form.querySelectorAll('label.prompt').forEach((l) => { if (l.textContent.trim() === ask) l.classList.add('visually-hidden'); });
  const backdrop = h('div', { class: 'capture-backdrop', 'aria-hidden': 'true', style: `background-image:${svgUrl(landingHillsSVG(captureMood(tripFragments)))}` });
  return { form, backdrop, name, shown: () => { if (spec.afterShow) spec.afterShow(); } };
}

// "Joins No. 03, Fushimi Inari · Change" (ticket 14): where the fragment will go, said before saving.
// The app's guess (same place within about an hour) is chosen; Change offers the latest moments or a new one.
function joinsLine(trip, tripFragments, where, sealedIds = new Set()) {
  const moments = momentsFromFragments(tripFragments);
  const label = (m) => `No. ${String(moments.indexOf(m) + 1).padStart(2, '0')}, ${momentName(m)}`;
  let picked = null; // null: the app's guess
  const text = h('span', { class: 'joins-text', 'aria-live': 'polite' });
  const toggle = h('button', { type: 'button', class: 'link joins-change', 'aria-expanded': 'false', 'aria-controls': 'joins-pick', 'aria-label': 'Change which moment this joins' }, 'Change');
  const pick = h('div', { class: 'joins-pick', id: 'joins-pick', role: 'group', 'aria-label': 'Where this fragment goes', hidden: true });
  const guess = () => {
    const pt = where.peek();
    const g = chooseMomentFor({ id: '_new', ...pt }, tripFragments);
    return g && sealedIds.has(g) ? null : g;   // a sealed moment is only joined when the person chooses it
  };
  const target = () => picked ?? guess() ?? 'new';
  function refresh() {
    const t = target();
    const m = moments.find((x) => x.id === t);
    text.replaceChildren(...(m
      ? ['Joins ', h('b', {}, label(m))]
      : ['Starts ', h('b', {}, `No. ${String(moments.length + 1).padStart(2, '0')}`), ', a new moment']));
    pick.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === t)));
  }
  const options = [...moments.slice(-3).reverse().map((m) => [m.id, label(m)]), ['new', 'Start a new moment here']];
  pick.append(...options.map(([v, t]) => h('button', { type: 'button', class: 'joins-option', 'data-v': v, onclick: () => { picked = v; refresh(); } }, t)));
  toggle.addEventListener('click', () => {
    pick.hidden = !pick.hidden;
    toggle.setAttribute('aria-expanded', String(!pick.hidden));
    toggle.textContent = pick.hidden ? 'Change' : 'Done';
  });
  where.onChange(() => { if (picked == null) refresh(); });
  refresh();
  return {
    el: moments.length ? h('div', { class: 'joins' }, h('p', { class: 'joins-line' }, text, ' · ', toggle), pick) : null,
    /** The person's pick, or null to let the rule decide when saving. */
    choice: () => picked ?? (target() === 'new' ? 'new' : null),
  };
}

function textArea(id, label, hint, opts = {}) {
  const input = h('textarea', { id, name: id, class: 'field field-area', rows: opts.rows || 4, required: true, 'data-autofocus': opts.autofocus ? true : null, 'aria-describedby': hint ? `${id}-hint` : null });
  return {
    input,
    el: h('div', { class: 'stack-tight' },
      h('label', { class: 'prompt', for: id }, label),
      hint ? h('p', { class: 'hint', id: `${id}-hint` }, hint) : null,
      input),
  };
}

function needText(input, error, message) {
  const value = input.value.trim();
  if (value) { input.removeAttribute('aria-invalid'); return value; }
  error.textContent = message;
  input.setAttribute('aria-invalid', 'true');
  input.focus();
  return null;
}

function quoteForm({ error }) {
  const words = textArea('quote-text', 'What did they say?', null, { autofocus: true });
  const speaker = h('input', { id: 'quote-speaker', name: 'quote-speaker', type: 'text', class: 'field field-short', maxlength: '8', autocomplete: 'off', autocapitalize: 'characters', placeholder: 'K.T.', 'aria-describedby': 'quote-speaker-hint' });
  return {
    saveLabel: 'Save quote',
    body: [
      words.el,
      h('div', { class: 'stack-tight' },
        h('label', { class: 'label', for: 'quote-speaker' }, 'Their initials ', h('span', { class: 'label-note' }, 'optional')),
        h('p', { class: 'hint', id: 'quote-speaker-hint' }, 'Initials only, for example K.T.'),
        speaker),
    ],
    async collect() {
      const text = needText(words.input, error, 'Write down what they said first.');
      return text ? { text, speaker: speaker.value.trim() } : null;
    },
  };
}

function reflectionForm({ error }) {
  const words = textArea('reflection-text', 'What are you thinking?', null, { autofocus: true, rows: 6 });
  return {
    saveLabel: 'Save reflection',
    body: [words.el],
    async collect() {
      const text = needText(words.input, error, 'Write your reflection first.');
      return text ? { text } : null;
    },
  };
}

const SENSE_EXAMPLES = { smell: 'rain on cedar', taste: 'bitter matcha, sweet after', touch: 'worn wooden rail', temperature: 'cold stone under bare feet' };

function senseForm({ error }) {
  const line = h('input', { id: 'sense-text', name: 'sense-text', type: 'text', class: 'field', maxlength: '120', autocomplete: 'off', placeholder: 'rain on cedar', required: true });
  const radios = SENSE_KINDS.map((k) => h('input', { type: 'radio', name: 'sense-kind', id: `sense-${k}`, value: k, class: 'choice-input' }));
  radios.forEach((r) => r.addEventListener('change', () => {
    line.placeholder = SENSE_EXAMPLES[r.value];
    error.textContent = '';
  }));
  const group = h('fieldset', { class: 'choices choices-4', id: 'sense-kinds' },
    h('legend', { class: 'label' }, 'Which sense?'),
    radios.map((r, i) => h('label', { class: 'choice', for: r.id }, r, h('span', {}, cap(SENSE_KINDS[i])))),
  );
  return {
    saveLabel: 'Save sense note',
    body: [
      group,
      h('div', { class: 'stack-tight' },
        h('label', { class: 'prompt', for: 'sense-text' }, 'In one line'),
        line),
    ],
    async collect() {
      const kind = radios.find((r) => r.checked);
      if (!kind) {
        error.textContent = 'Choose smell, taste, touch or temperature.';
        radios[0].focus();
        return null;
      }
      const text = needText(line, error, 'Write one line about it first.');
      return text ? { text, senseKind: kind.value } : null;
    },
  };
}

function imageForm({ where, error, status }) {
  // Two file inputs: one opens the camera on a phone, one the photo library.
  // They are hidden and opened by real buttons.
  const camera = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true', id: 'image-camera' });
  const library = h('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true', id: 'image-library' });
  const preview = h('div', { class: 'preview', hidden: true });
  const pickers = h('div', { class: 'actions' },
    h('button', { class: 'btn', type: 'button', id: 'take-photo', 'data-autofocus': true, onclick: () => camera.click() }, 'Take a photo'),
    h('button', { class: 'link', type: 'button', id: 'choose-photo', onclick: () => library.click() }, 'Choose from library'),
  );
  const scene = h('input', { type: 'radio', name: 'image-kind', id: 'kind-scene', value: 'scene', class: 'choice-input', checked: true });
  const object = h('input', { type: 'radio', name: 'image-kind', id: 'kind-object', value: 'object', class: 'choice-input' });
  const privateBox = h('input', { type: 'checkbox', id: 'image-private', class: 'check-input', 'aria-describedby': 'image-private-hint' });
  const details = h('div', { class: 'stack-tight', hidden: true },
    h('fieldset', { class: 'choices' },
      h('legend', { class: 'label' }, 'What is it?'),
      h('label', { class: 'choice', for: 'kind-scene' }, scene, h('span', {}, 'Scene'), h('small', {}, 'A place or a view')),
      h('label', { class: 'choice', for: 'kind-object' }, object, h('span', {}, 'Object'), h('small', {}, 'A thing, like a ticket')),
    ),
    h('label', { class: 'check', for: 'image-private' }, privateBox, h('span', {}, 'Keep this one private')),
    h('p', { class: 'hint', id: 'image-private-hint' }, 'A private image is never sent to the AI to be read.'),
  );

  let prepared = null; // Promise<{blob}>

  async function onFile(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    error.textContent = '';
    status.textContent = 'Getting the image ready';
    prepared = shrinkImage(file);
    prepared.catch(() => {});
    const info = await readPhotoInfo(file);
    applyFileInfo(where, info, file);
    try {
      const { blob } = await prepared;
      preview.replaceChildren(h('img', { src: blobUrl(blob), alt: 'The chosen image' }));
      preview.hidden = false;
      details.hidden = false;
      pickers.querySelector('#take-photo').textContent = 'Take another';
      pickers.querySelector('#choose-photo').textContent = 'Choose another';
      status.textContent = '';
    } catch {
      prepared = null;
      status.textContent = '';
      error.textContent = 'This image could not be opened. Try another one.';
    }
  }
  camera.addEventListener('change', () => onFile(camera));
  library.addEventListener('change', () => onFile(library));

  return {
    saveLabel: 'Save image',
    body: [camera, library, pickers, preview, details],
    async collect() {
      if (!prepared) {
        error.textContent = 'Take a photo or choose one first.';
        return null;
      }
      const { blob } = await prepared;
      return { file: blob, imageKind: object.checked ? 'object' : 'scene', private: privateBox.checked };
    },
  };
}

function soundForm({ where, error, status }) {
  const picker = h('input', { type: 'file', accept: 'audio/*', class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true', id: 'sound-file' });
  const timer = h('span', { class: 'timer', id: 'sound-timer', 'aria-live': 'off' }, '0:00');
  // The button's label says what it does now (Record, Stop recording,
  // Record again); it is not also a toggle with aria-pressed.
  const record = h('button', { class: 'btn btn-record', type: 'button', id: 'record', 'data-autofocus': true }, 'Record');
  const choose = h('button', { class: 'link', type: 'button', id: 'choose-sound', onclick: () => picker.click() }, 'Choose a recording');
  const player = h('audio', { controls: true, class: 'player', hidden: true, 'aria-label': 'Play back the sound' });

  let recording = null; // {stop, cancel}
  let ticker = null;
  let blob = null;
  let left = false; // the screen has been left: nothing may start recording now

  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  function show(b) {
    blob = b;
    player.src = blobUrl(b);
    player.hidden = false;
  }

  async function stop() {
    if (!recording) return;
    clearInterval(ticker);
    const r = recording;
    recording = null;
    record.classList.remove('is-recording');
    record.textContent = 'Record again';
    status.textContent = 'Recording stopped';
    show(await r.stop());
  }

  /** Stops for good, dropping the recording (leaving the screen). */
  function cancelRecording() {
    clearInterval(ticker);
    record.classList.remove('is-recording');
    if (recording) recording.cancel();
    recording = null;
  }

  record.addEventListener('click', async () => {
    if (recording) return stop();
    error.textContent = '';
    if (!canRecord()) {
      error.textContent = 'This browser cannot record. Choose a recording instead.';
      return;
    }
    let r;
    try {
      r = await startRecording();
    } catch (err) {
      error.textContent = err && err.reason === 'unsupported'
        ? 'This browser cannot record. Choose a recording instead.'
        : 'The microphone is off for this app. Allow it in your settings, or choose a recording instead.';
      return;
    }
    // The person left while the browser was asking for the microphone.
    if (left || !record.isConnected) { r.cancel(); return; }
    recording = r;
    blob = null;
    player.hidden = true;
    const started = Date.now();
    timer.textContent = '0:00';
    record.textContent = 'Stop recording';
    record.classList.add('is-recording');
    status.textContent = 'Recording';
    ticker = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      timer.textContent = fmt(s);
      if (s >= MAX_RECORDING_SECONDS) stop();
    }, 250);
  });

  picker.addEventListener('change', async () => {
    const file = picker.files && picker.files[0];
    picker.value = '';
    if (!file) return;
    if (recording) { cancelRecording(); record.textContent = 'Record'; }
    error.textContent = '';
    // Check the size and length before reading the whole file into memory.
    const shorter = 'Choose a shorter one, or record just the part you want.';
    if (checkChosenSound({ size: file.size, duration: null }) === 'too-big') {
      error.textContent = `This recording is too large (over ${Math.round(MAX_SOUND_BYTES / (1024 * 1024))} MB). ${shorter}`;
      return;
    }
    status.textContent = 'Checking the recording';
    const duration = await soundLength(file);
    if (checkChosenSound({ size: file.size, duration }) === 'too-long') {
      status.textContent = '';
      error.textContent = `This recording is longer than ${MAX_RECORDING_SECONDS / 60} minutes. ${shorter}`;
      return;
    }
    // Copy into a plain Blob: older iOS Safari cannot store File objects in IndexedDB.
    show(new Blob([await file.arrayBuffer()], { type: file.type || 'audio/mpeg' }));
    // A chosen recording: use its file date when it is older than "just now".
    applyFileInfo(where, { time: null, clockTime: null, tzOffsetMinutes: null, lat: null, lng: null }, file);
    status.textContent = 'Recording chosen';
  });

  // Leaving the page (closing the tab, switching app on some phones): stop
  // and keep what was recorded, and let go of the microphone.
  const onPageHide = () => { if (recording) stop(); };
  window.addEventListener('pagehide', onPageHide);
  // Leaving the screen any way (Cancel, Save, a link, the back button): drop it.
  onLeave(() => {
    left = true;
    window.removeEventListener('pagehide', onPageHide);
    cancelRecording();
  });

  return {
    saveLabel: 'Save sound',
    body: [
      picker,
      h('div', { class: 'recorder' }, record, h('span', { class: 'timer-wrap' }, h('span', { class: 'visually-hidden' }, 'Length '), timer)),
      player,
      h('div', { class: 'actions' }, choose),
    ],
    async collect() {
      if (recording) await stop(); // Save while recording: stop, then save
      if (!blob) {
        error.textContent = 'Record a sound or choose a recording first.';
        return null;
      }
      status.textContent = 'Reading the sound';
      const { loudness, duration } = await readSound(blob);
      return { file: blob, loudness, duration };
    },
  };
}

/**
 * Uses a file's own date, time zone and position (R4: "from the file when it
 * has them"). A file with no date inside it uses its file date when that is
 * older than "just now". A file that is not from just now and has no
 * position does not get "here": the person is asked where it was instead.
 */
function applyFileInfo(where, info, file) {
  let fileTime = null;
  if (!info.time && !info.clockTime && file && file.lastModified && Date.now() - file.lastModified > JUST_NOW_MS) {
    fileTime = new Date(file.lastModified).toISOString();
  }
  where.setFromFile({ ...info, fileTime });
}

/** A photo whose clock time, read in the phone's zone, is this close to now was just taken here. */
const JUST_TAKEN_MS = 10 * 60 * 1000;

// ---------------------------------------------------------------------------
// Place and time: shown folded on capture screens, open on the edit screen.

/**
 * @param {object} o
 * @param {object[]} o.tripFragments for place name suggestions and the trip's last known time zone
 * @param {boolean} o.locate ask for "here" straight away
 * @param {object} [o.fragment] an existing Fragment to edit
 */
function placeTimeEditor({ tripFragments, locate, fragment = null }) {
  const changed = [];
  const tz = fragment && Number.isFinite(fragment.tzOffsetMinutes) ? fragment.tzOffsetMinutes : phoneOffsetMinutes();
  const state = {
    lat: fragment ? fragment.place.lat : null,
    lng: fragment ? fragment.place.lng : null,
    tz,
    pending: null, // a location request still on its way
    lookup: null,  // a "Find on map" request still on its way: {name}
  };
  const startTime = fragment ? fragment.time : new Date().toISOString();
  // The picker shows minutes only; keep the exact time (seconds) while untouched.
  let exact = startTime;

  const names = [...new Set(tripFragments.map((f) => (f.place && f.place.name || '').trim()).filter(Boolean))];
  const listId = 'place-names';
  const name = h('input', { id: 'place-name', name: 'place-name', type: 'text', class: 'field', autocomplete: 'off', maxlength: '80', list: listId, placeholder: 'Nishiki Market' });
  if (fragment) name.value = fragment.place.name || '';
  let nameTouched = false;
  name.addEventListener('input', () => { nameTouched = true; hideSuggestion(); refreshFind(); refreshSummary(); });

  const zoneNote = h('p', { class: 'hint zone-note', id: 'zone-note', hidden: true });
  const time = h('input', { id: 'when', name: 'when', type: 'datetime-local', class: 'field', value: toLocalInputValue(startTime, tz), 'aria-describedby': 'when-hint zone-note' });
  time.addEventListener('input', refreshSummary);
  // Only said when it matters: the time is not in the phone's own time zone.
  const zoneHint = () => (state.tz === phoneOffsetMinutes() ? '' : `In the time zone it was captured in (${zoneLabel(state.tz)}).`);
  const whenHint = h('p', { class: 'hint', id: 'when-hint' }, zoneHint());
  whenHint.hidden = !whenHint.textContent;

  const placeStatus = h('p', { class: 'hint', id: 'place-status', role: 'status' });
  const removePoint = h('button', { class: 'link', type: 'button', id: 'remove-point', onclick: () => { state.lat = null; state.lng = null; showPoint(); refreshFind(); refreshSummary(); } }, 'Remove map point');
  const useHere = h('button', { class: 'link', type: 'button', id: 'use-here', onclick: () => locateNow(true) }, 'Use my current location');

  // "Find on map": only for a place name with no map point, only online, and
  // only the name is sent (R22, ADR-0004 amendment). The answer is a suggestion.
  const findButton = h('button', { class: 'link', type: 'button', id: 'find-on-map', 'aria-describedby': 'find-hint', onclick: () => findOnMap() }, 'Find on map');
  const findHint = h('p', { class: 'hint', id: 'find-hint' }, 'Sends only the place name to the AI to find its rough spot on the map. You confirm it.');
  const find = h('div', { class: 'stack-tight', hidden: true }, h('div', { class: 'links' }, findButton), findHint);
  const suggestionText = h('p', { class: 'body', id: 'suggestion-text' });
  const suggestion = h('div', { class: 'suggestion', id: 'place-suggestion', role: 'group', 'aria-labelledby': 'suggestion-text', hidden: true },
    suggestionText,
    h('div', { class: 'actions' },
      h('button', { class: 'btn btn-small', type: 'button', id: 'use-suggestion', onclick: () => useSuggestion() }, 'Use this point'),
      h('button', { class: 'link', type: 'button', id: 'reject-suggestion', onclick: () => { hideSuggestion(); placeStatus.textContent = 'Kept by its name only.'; findButton.focus(); } }, 'Not this one'),
    ),
  );
  let suggested = null; // {lat, lng, confidence, displayName}

  // Folded, place and time are one line: "Nishiki Market · 3:02 pm · Change".
  // Tapping it opens the editor below.
  const summaryPlace = h('span', { class: 'pt-place' });
  const summaryTime = h('span', { class: 'pt-time' });
  const details = h('details', { class: 'pt', open: fragment ? true : null },
    h('summary', {},
      h('span', { class: 'visually-hidden' }, 'Place and time: '),
      h('span', { class: 'pt-line' }, summaryPlace, h('span', { class: 'pt-sep', 'aria-hidden': 'true' }, ' \u00b7 '), summaryTime),
      h('span', { class: 'pt-change' }, h('span', { class: 'pt-when-closed' }, 'Change'), h('span', { class: 'pt-when-open' }, 'Done')),
    ),
    h('div', { class: 'pt-body' },
      placeStatus,
      h('div', { class: 'stack-tight' },
        h('label', { class: 'label', for: 'place-name' }, 'Place ', h('span', { class: 'label-note' }, 'optional')),
        name,
        h('datalist', { id: listId }, names.map((n) => h('option', { value: n }))),
      ),
      h('div', { class: 'links' }, useHere, removePoint),
      find,
      suggestion,
      h('div', { class: 'stack-tight' },
        h('label', { class: 'label', for: 'when' }, 'Date and time'),
        whenHint,
        zoneNote,
        time,
      ),
    ),
  );

  function setZone(minutes) {
    state.tz = minutes;
    whenHint.textContent = zoneHint();
    whenHint.hidden = !whenHint.textContent;
  }

  function showPoint() {
    removePoint.hidden = state.lat == null;
    if (state.lat != null) placeStatus.textContent = `Map point: ${state.lat.toFixed(4)}, ${state.lng.toFixed(4)}`;
  }

  // a place with no name: opening the line goes straight to typing one
  details.addEventListener('toggle', () => { if (details.open && !name.value.trim()) setTimeout(() => name.focus(), 60); });

  function refreshSummary() {
    for (const fn of changed) fn();
    summaryPlace.textContent = name.value.trim() || (state.pending ? 'Finding where you are' : 'Name this place');
    summaryPlace.classList.toggle('pt-unnamed', !name.value.trim() && !state.pending);
    const when = shortWhen(time.value, toLocalInputValue(new Date().toISOString(), state.tz));
    // today reads as the weekday and the time, as on the prototype's stamp ("Tuesday, 10:11 am")
    const d = /^(\d{4})-(\d{2})-(\d{2})/.exec(time.value || '');
    summaryTime.textContent = d && !when.includes(',') && when !== 'No time' ? `${new Date(+d[1], +d[2] - 1, +d[3]).toLocaleDateString(undefined, { weekday: 'long' })}, ${when}` : when;
  }

  function refreshFind() {
    const online = typeof navigator === 'undefined' || navigator.onLine !== false;
    find.hidden = !(online && name.value.trim() && state.lat == null && !state.pending);
    findButton.disabled = !!state.lookup;
    if (!online) hideSuggestion();
  }

  function hideSuggestion() {
    suggested = null;
    suggestion.hidden = true;
  }

  async function findOnMap() {
    const asked = name.value.trim();
    if (!asked || state.lookup) return;
    hideSuggestion();
    state.lookup = { name: asked };
    refreshFind();
    findButton.textContent = 'Finding';
    placeStatus.textContent = `Looking for ${asked} on the map`;
    let answer;
    let failed = false;
    try {
      answer = await findPlace(asked);
    } catch (err) {
      console.error(err);
      failed = true;
    }
    state.lookup = null;
    findButton.textContent = 'Find on map';
    if (!details.isConnected) return;
    refreshFind();
    if (name.value.trim() !== asked || state.lat != null) { placeStatus.textContent = ''; return; } // changed meanwhile
    if (failed) {
      placeStatus.textContent = 'The map point could not be looked up just now. The place is kept by its name.';
      return;
    }
    if (!answer) {
      placeStatus.textContent = `${asked} could not be found on the map. It is kept by its name.`;
      return;
    }
    suggested = answer;
    placeStatus.textContent = '';
    suggestionText.textContent = `Suggested: ${answer.displayName} (${answer.lat.toFixed(4)}, ${answer.lng.toFixed(4)}). ${confidenceWords(answer.confidence)}.`;
    suggestion.hidden = false;
    suggestion.querySelector('#use-suggestion').focus();
  }

  function useSuggestion() {
    if (!suggested) return;
    state.pending = null;
    state.lat = suggested.lat;
    state.lng = suggested.lng;
    hideSuggestion();
    showPoint();
    refreshFind();
    refreshSummary();
    name.focus();
  }

  function askForName(message) {
    placeStatus.textContent = message;
    details.open = true;
  }

  function locateNow(fresh) {
    placeStatus.textContent = 'Finding where you are';
    hideSuggestion();
    const p = getHere({ fresh }).then(
      (pos) => {
        if (state.pending !== p) return;
        state.lat = pos.lat;
        state.lng = pos.lng;
        state.pending = null;
        showPoint();
        suggestName();
        refreshFind();
        refreshSummary();
      },
      (err) => {
        if (state.pending !== p) return;
        state.pending = null;
        askForName(err.reason === 'denied'
          ? 'Location is turned off for this app. Type the place name instead.'
          : 'Your location could not be found. Type the place name instead.');
        refreshFind();
        refreshSummary();
      },
    );
    state.pending = p;
    refreshFind();
    refreshSummary();
  }

  /** The nearest named place in this trip, for a fresh map point with no name. */
  function suggestName() {
    if (nameTouched || name.value.trim() || state.lat == null) return;
    let best = null;
    for (const f of tripFragments) {
      if (!f.place || !f.place.name || !Number.isFinite(f.place.lat)) continue;
      const d = distanceMetres(state, f.place);
      if (d <= MOMENT_DISTANCE_METRES && (!best || d < best.d)) best = { d, name: f.place.name };
    }
    if (best) name.value = best.name;
  }

  // Show or hide "Find on map" as the connection comes and goes.
  window.addEventListener('online', refreshFind);
  window.addEventListener('offline', refreshFind);
  onLeave(() => {
    window.removeEventListener('online', refreshFind);
    window.removeEventListener('offline', refreshFind);
  });

  if (locate) locateNow(false);
  showPoint();
  refreshFind();
  refreshSummary();

  return {
    el: details,
    /**
     * Uses a photo's or recording's own date, time zone and position.
     * - A time with its zone: that time, in that zone.
     * - A clock time with no zone: kept as written and read in the trip's
     *   last known zone (not the phone's, which may still be on home time),
     *   with a note asking the person to check it. A photo that reads as
     *   "just now" in the phone's zone was just taken here: the phone's zone.
     * - Only a file date (fileTime): that moment, in the current zone.
     */
    setFromFile({ time: fileIso, clockTime, tzOffsetMinutes, fileTime, lat, lng }) {
      let iso = null;
      let note = '';
      if (fileIso && Number.isFinite(tzOffsetMinutes)) {
        setZone(tzOffsetMinutes);
        iso = fileIso;
      } else if (clockTime) {
        const phone = phoneOffsetMinutes();
        const asPhone = normaliseTime(clockTime, phone);
        if (Math.abs(Date.now() - Date.parse(asPhone)) <= JUST_TAKEN_MS) {
          setZone(phone);
          iso = asPhone;
        } else {
          const tripZone = lastKnownZone(tripFragments, phone);
          const fromTrip = tripFragments.some((f) => Number.isFinite(f.tzOffsetMinutes));
          setZone(tripZone);
          iso = normaliseTime(clockTime, tripZone);
          note = `This photo does not say which time zone it was taken in, so its clock time is read in ${fromTrip ? 'the time zone of your latest fragment on this trip' : "this phone's time zone"} (${zoneLabel(tripZone)}). Check the time.`;
        }
      } else if (fileTime) {
        iso = fileTime;
      }
      zoneNote.textContent = note;
      zoneNote.hidden = !note;
      if (note) details.open = true;
      if (iso) { exact = iso; time.value = toLocalInputValue(iso, state.tz); }
      const old = !!iso && Date.now() - Date.parse(iso) > JUST_NOW_MS;

      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        state.pending = null;
        state.lat = lat;
        state.lng = lng;
        placeStatus.textContent = '';
        hideSuggestion();
        showPoint();
        suggestName();
      } else if (old) {
        // Taken a while ago with no position in the file: "here" would be wrong.
        state.pending = null;
        state.lat = null;
        state.lng = null;
        showPoint();
        askForName('This file has no location. Type where it was, or use your current location.');
      }
      refreshFind();
      refreshSummary();
    },
    /** Calls fn whenever the place or time changes. */
    onChange(fn) { changed.push(fn); },
    /** {time, tzOffsetMinutes, place} as it stands now, without waiting for a location. */
    peek() {
      let iso = exact;
      if (time.value !== toLocalInputValue(exact, state.tz)) { try { iso = fromLocalInputValue(time.value, state.tz); } catch { iso = exact; } }
      return { time: iso, tzOffsetMinutes: state.tz, place: { lat: state.lat, lng: state.lng, name: name.value.trim() } };
    },
    /** {time, tzOffsetMinutes, place}. Waits briefly for a location still on its way. */
    async getValue() {
      if (state.pending) await within(state.pending, 4000);
      let iso;
      if (time.value === toLocalInputValue(exact, state.tz)) iso = exact;
      else {
        try {
          iso = fromLocalInputValue(time.value, state.tz);
        } catch {
          iso = exact; // an emptied date field keeps the time it had
        }
      }
      return {
        time: iso,
        tzOffsetMinutes: state.tz,
        place: { lat: state.lat, lng: state.lng, name: name.value.trim() },
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Change place or time of a saved Fragment. Saving runs the grouping rule for
// this Fragment again, so it can move to another Moment.

export async function renderEditFragment(root, trip, fragmentId) {
  const fragment = await db.getFragment(fragmentId);
  if (!fragment || fragment.tripId !== trip.id) return replaceWith(backTo(trip));
  const tripFragments = await db.listFragments(trip.id);
  const where = placeTimeEditor({ tripFragments: tripFragments.filter((f) => f.id !== fragment.id), locate: false, fragment });
  where.el.open = true;
  const error = h('p', { class: 'form-error', role: 'alert' });

  async function onsubmit(event) {
    event.preventDefault();
    const button = event.target.querySelector('button[type=submit]');
    button.disabled = true;
    error.textContent = '';
    try {
      const pt = await where.getValue();
      // Keep any fields this screen does not know about.
      const edited = { ...fragment, ...makeFragment({ ...fragment, ...pt }) };
      const saved = await saveFragment(edited);
      const moved = saved.momentId !== fragment.momentId;
      flash = !moved ? 'Saved' : cameFromPage(trip) ? 'Saved. It is now in another moment, shown here.' : 'Saved. It is now in another moment.';
      // Back to where the person came from. From a page, that is the page of
      // the Moment the Fragment is in now (the old page may no longer exist).
      replaceWith(cameFromPage(trip)
        ? `${tripHash(trip)}/page/${encodeURIComponent(saved.momentId)}`
        : backTo(trip));
    } catch (err) {
      console.error(err);
      error.textContent = messageFor(err, 'saved', 'The change');
      button.disabled = false;
    }
  }

  setScreen(root, h('main', { class: 'page' },
    h('a', { class: 'back-link', href: `#${backTo(trip)}` }, trip.name),
    h('h1', { class: 'page-title' }, 'Change place or time'),
    h('form', { class: 'sheet writing', onsubmit, novalidate: true },
      h('div', { class: 'fragment-row fragment-row-static' }, fragmentPreview(fragment)),
      where.el,
      error,
      h('div', { class: 'form-actions' },
        h('button', { class: 'btn btn-primary', type: 'submit', id: 'save-changes' }, 'Save changes'),
        h('a', { class: 'link', href: `#${backTo(trip)}` }, 'Cancel'),
      ),
    ),
  ), 'Change place or time');
}

function cap(s) { return s[0].toUpperCase() + s.slice(1); }


/** The trip's latest colours, for the hills behind the capture sheet. */
function captureMood(tripFragments) {
  const last = [...tripFragments].filter((f) => f.time).sort((a, b) => Date.parse(b.time) - Date.parse(a.time))[0];
  return moodFor(timeOfDay(localHour(last ? last.time : new Date().toISOString(), last ? last.tzOffsetMinutes : undefined)));
}
