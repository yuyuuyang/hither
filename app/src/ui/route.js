// The home route (ticket 13): one trip as a painted winding route, each Moment a postcard pinned beside the path.
// Scrolling travels stop to stop. Also "Record a moment" as a fan of five cards (ticket 14) and the landing of a
// kept fragment on its postcard (ticket 15). Ported from docs/develop/prototypes/journal/.
import { momentsFromFragments } from '../model/moments.js';
import { formatInZone } from '../model/time.js';
import { timeOfDay, localHour, momentName } from '../model/book.js';
import { makeMoment } from '../model/records.js';
import { landformFor } from '../model/landform.js';
import { moodOfMoment, photoDescriptions, readOf } from '../model/look.js';
import { readWaiting, waiting, consent, setConsent } from '../ai/reading.js';
import { customPieces } from '../ai/switches.js';
import { sealDue, sealNow, markRevealed } from '../store/seal.js';
import * as db from '../store/db.js';
import { assignMissingMoments } from '../store/save.js';
import { h, setScreen, go, blobUrl, onLeave, onLeaveShown, announceLater } from './dom.js';
import { takeFlash, takeKept, rememberReturn, openCaptureSheet } from './capture.js';
import { typeIcon } from './icons.js';
import { playLanding } from './landing.js';
import { moodFor, seedOf, rng, svgUrl, landscapeSVG, smoothPath, routeStops, routeSVG, stopLand } from './paint.js';

const tripHash = (trip) => `/trip/${encodeURIComponent(trip.id)}`;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const no = (i) => `No. ${String(i + 1).padStart(2, '0')}`;
const MW = 900, GAP = 520;
const TILTS = [-3, 2.5, -2, 3, -1.5, 2, -2.5];
const WIDTHS = [150, 180, 140, 165, 190, 150, 165];

export const FAN = [
  { type: 'image', name: 'A photo' }, { type: 'sound', name: 'A sound' }, { type: 'quote', name: 'Their words' },
  { type: 'reflection', name: 'A thought' }, { type: 'sense', name: 'A sense' },
];

/** What the route shows for each Moment. */
export function describeMoment(m, i, fixed = false) {
  const tz = m.fragments[0].tzOffsetMinutes;
  const tod = timeOfDay(localHour(m.start, tz));
  const photo = m.fragments.find((f) => f.type === 'image' && f.file);
  const words = m.fragments.find((f) => f.type === 'reflection' || f.type === 'quote');
  return {
    id: m.id, i, moment: m, place: momentName(m), named: m.fragments.some((f) => (f.place?.name || '').trim()), tod, mood: moodOfMoment(m, tod),
    day: formatInZone(m.start, tz, { day: 'numeric', month: 'short' }), photo, words, form: landformFor(m, { fixed }),
  };
}

/** A fragment as its paper piece: photo print, quote slip, sense tag, ruled note or sound leaf. */
export function pieceFor(f, { small = false } = {}) {
  const cls = (k) => `piece piece-${k}${small ? ' piece-small' : ''}`;
  if (f.type === 'image') return h('span', { class: cls('photo') }, f.file ? h('img', { src: blobUrl(f.file), alt: '' }) : null);
  if (f.type === 'sound') {
    const leaf = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    leaf.setAttribute('viewBox', '0 0 60 80'); leaf.setAttribute('aria-hidden', 'true');
    leaf.innerHTML = '<path d="M30 2C55 22 56 52 30 78C4 52 5 22 30 2Z" fill="#6f8a5a"/><path d="M30 6V76M30 22l12-8M30 22l-12-8M30 34l15-8M30 34l-15-8M30 46l13-7M30 46l-13-7M30 58l9-6M30 58l-9-6" stroke="#eee6d3" stroke-width="1.3" fill="none"/>';
    return h('span', { class: cls('leaf') }, leaf);
  }
  if (f.type === 'quote') return h('span', { class: cls('slip') }, `“${f.text}”`, f.speaker ? h('small', {}, `— ${f.speaker}`) : null);
  if (f.type === 'sense') return h('span', { class: cls('tag') }, f.senseKind ? h('b', {}, f.senseKind) : null, ` ${f.text}`);
  return h('span', { class: cls('note') }, f.text);
}

export async function renderRoute(root, trip) {
  try { localStorage.setItem('hither-last-trip', trip.id); } catch { /* private mode */ }   // the app opens here next time
  await assignMissingMoments(trip.id);
  await sealDue(trip.id);   // a Moment whose last capture was more than an hour ago has ended (ADR-0007)
  const moments = momentsFromFragments(await db.listFragments(trip.id));
  const info = moments.map((m, i) => describeMoment(m, i, !!trip.demo));
  // each Moment's picture is a still of its own 3D scene, saved on its record; redone when its fragments change
  const records = new Map((await db.listMoments(trip.id)).map((x) => [x.id, x]));
  // an out-of-date picture is still shown (the cut-out too) while its new one is made, so a stop never falls back to the drawn hills
  info.forEach((m) => {
    m.key = `${m.moment.fragments.map((f) => f.id).join(',')}|read${readOf(m.moment).map((x) => `${x.version || 1}${x.outline ? "o" : ""}`).join("")}${customPieces() ? "|custom" : ""}|${m.place}|v19`;
    const rec = records.get(m.id);
    m.sealed = !!rec?.sealedAt;                       // open while the person is still there (ADR-0007)
    m.reveal = m.sealed && rec.revealed === false;    // sealed, not yet shown becoming its postcard
    m.fresh = !!rec?.thumb && rec.thumbKey === m.key;
    m.still = m.sealed && !m.reveal && /\|v(9|10|11|12|13|14|15|16|17|18|19)$/.test(rec?.thumbKey || '') ? rec.thumb : null;
    m.mask = m.still && rec.thumbMask && rec.thumbBox ? { blob: rec.thumbMask, box: rec.thumbBox } : null;   // a room: its cut-out follows the served table   // pictures from before v9 may be black   // open and unrevealed cards show no picture yet
    m.open = !m.sealed || m.reveal;                   // drawn as the blank pencil card
    m.since = formatInZone(m.moment.start, m.moment.fragments[0].tzOffsetMinutes, { hour: 'numeric', minute: '2-digit' });
  });
  const kept = takeKept();
  const stops = routeStops(MW, info.length || 1, GAP), MH = stops[stops.length - 1][1] + 360;
  const days = [...new Set(info.map((m) => m.day))];
  const subtitle = info.length ? `${info.length} ${info.length === 1 ? 'moment' : 'moments'}, ${days.length} ${days.length === 1 ? 'day' : 'days'}` : 'no moments yet';
  const d = smoothPath(stops);

  // the sheet: painted ground, the route (dashed ahead, solid where walked), a dot per stop, the walker
  const sheet = h('div', { class: 'route-sheet', style: `width:${MW}px;height:${MH}px` });
  sheet.innerHTML = routeSVG(MW, MH, stops, info.length ? info : [{ mood: 'calm', day: '' }], { title: trip.name, subtitle }) +
    `<svg class="route-lines" width="${MW}" height="${MH}" aria-hidden="true"><path class="rt-all" d="${d}" fill="none" stroke="#9f9078" stroke-width="3" stroke-dasharray="4 10" stroke-linecap="round"/><path class="rt-done" d="${d}" fill="none" stroke="#3a2a1f" stroke-width="3.2" stroke-linecap="round"/>${stops.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#3a2a1f"/>`).join('')}<circle class="rt-walker" r="9" fill="#6b3550" stroke="#f8f1e2" stroke-width="3"/></svg>`;
  const lines = sheet.querySelector('.route-lines');
  // the land around each stop, cut from the Moment's own scene picture once it has one, in the shape of its land
  const lands = info.map((m, i) => {
    const form = cutFor(m.moment, trip.demo), L = stopLand(stops[i], MW, seedOf(m.id) + 3, form);
    const bg = m.still ? `background-image:url('${blobUrl(m.still)}')` : '';
    const inner = LAYERS[form]
      ? LAYERS[form].map(([outline, k, depth], n) => { const c = stopLand(stops[i], MW, seedOf(m.id) + 3 + n * 7, outline, k).clip; return h('span', { class: `land-layer layer-${depth}` }, h('span', { class: 'land-cut', style: `clip-path:${c};-webkit-clip-path:${c};${bg}` })); })
      : h('span', { class: 'land-cut', style: `clip-path:${L.clip};-webkit-clip-path:${L.clip};${bg}` });
    const el = h('span', { class: 'stop-land', 'data-form': form, 'aria-hidden': 'true', style: `left:${L.left}px;top:${L.top}px;width:${L.width}px;height:${L.height}px`, hidden: m.still ? null : true }, ...[].concat(inner));
    el._L = L; el._side = stops[i][0] > MW / 2 ? -1 : 1; el._place = m.place; el._x = stops[i][0]; el._y = stops[i][1]; el._MW = MW;
    if (m.mask) cutAlong(el, blobUrl(m.mask.blob), m.mask.box, blobUrl(m.still));
    sheet.insertBefore(el, lines);
    return el;
  });

  const pins = info.map((m, i) => {
    const [x, y] = stops[i], side = x > MW / 2 ? -1 : 1, ox = x + side * 30, oy = y - 34;
    const w = WIDTHS[i % WIDTHS.length];
    const thread = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    Object.entries({ x1: x, y1: y, x2: ox, y2: oy, stroke: '#7a705f', 'stroke-width': 1.4 }).forEach(([k, v]) => thread.setAttribute(k, v));
    lines.prepend(thread);
    const art = m.still ? `url('${blobUrl(m.still)}')` : m.photo ? `url('${blobUrl(m.photo.file)}')` : svgUrl(landscapeSVG(seedOf(m.id), m.mood));
    m.art = art;
    const extras = m.moment.fragments.filter((f) => f !== m.photo).slice(-4);
    const face = h('span', { class: 'face' },
      m.open
        ? h('span', { class: 'art art-open' }, h('span', { class: 'pencil-place' }, m.place), h('span', { class: 'pencil-since' }, m.sealed ? 'developing\u2026' : `still here \u00b7 since ${m.since}`))
        : h('span', { class: 'art', style: `background-image:${art}` }),
      h('span', { class: 'pin-stamp', 'aria-hidden': 'true' }), h('span', { class: 'pin-pm', 'aria-hidden': 'true' }),
      h('span', { class: 'cap' }, m.place),
      extras.map((f, k) => { const p = pieceFor(f, { small: true }); p.style.setProperty('--k', k); p.classList.add('kept'); return p; }));
    const pin = h('button', {
      type: 'button', class: `pin${m.still ? ' has-still' : ''}${m.open ? ' open' : ' sealed'}`, 'data-id': m.id,
      style: `left:${ox}px;top:${oy}px;width:${w}px;--r:${TILTS[i % TILTS.length]}deg`,
      'aria-label': `${no(i)}, ${m.place}, ${m.day}, ${m.tod}${m.sealed ? '' : ', still open'}. ${m.moment.fragments.length} ${m.moment.fragments.length === 1 ? 'fragment' : 'fragments'}${photoDescriptions(m.moment).map((d) => `. Photo: ${d}`).join('')}`,
      onclick: () => lift(trip, m, pin),
    }, h('span', { class: 'no' }, no(i)), face);
    sheet.append(pin);
    return pin;
  });
  if (!info.length) {
    const [x, y] = stops[0];
    sheet.append(h('p', { class: 'route-empty', style: `left:${x}px;top:${y - 40}px` }, 'Your first moment goes here'));
  }

  const rail = h('nav', { class: 'route-rail', 'aria-label': 'Days' },
    days.map((day) => h('button', { type: 'button', 'data-day': day, 'aria-label': `Go to ${day}`, onclick: () => travelTo(info.findIndex((m) => m.day === day)) }, day)));
  const where = h('p', { class: 'route-where', 'aria-live': 'off' });
  const flash = h('p', { class: 'flash route-flash', role: 'status' });
  const record = h('button', { type: 'button', class: 'pop pop-dark route-record', 'data-shape': 'stamp', id: 'record', 'aria-expanded': 'false' }, info.length ? 'Record a moment' : 'Record your first moment');
  const stage = h('div', { class: 'route-stage' }, sheet, airLayer(), h('div', { class: 'route-dof route-dof-top' }), h('div', { class: 'route-dof route-dof-bottom' }), h('div', { class: 'route-grain' }));
  const spacer = h('div', { class: 'route-spacer' });

  setScreen(root, h('main', { class: 'route' },
    h('header', { class: 'route-top' },
      h('a', { class: 'route-trips', href: '#/trips' }, 'Trips'),
      h('h1', { class: 'route-title' }, trip.name),
    ),
    stage, spacer, info.length > 1 ? rail : null, info.length ? where : null, flash, record,
  ), trip.name);
  announceLater(flash, takeFlash());
  const month = info.length ? formatInZone(info[0].moment.start, info[0].moment.fragments[0].tzOffsetMinutes, { month: 'long' }) : '';
  // the landing shows the postcards (scene pictures), never the raw photos; pictures still being made swap in as they arrive
  const landing = kept ? null : playLanding(trip, info.map((m) => ({ art: m.still ? `url('${blobUrl(m.still)}')` : svgUrl(landscapeSVG(seedOf(m.id), m.mood)), place: m.place })), subtitle, info[0]?.mood, month);
  onLeaveShown(() => landing?.finish());
  // the stop on screen first, then outward from it
  const here = Math.max(0, kept ? info.findIndex((m) => m.id === kept.momentId) : (renderRoute.lastAt?.[trip.id] ?? info.length - 1));
  const reveals = makeReveals(info, pins, lands, sheet, travelTo, flash, kept);
  const stills = makeStills(trip, info.filter((m) => m.sealed && !m.fresh).sort((a, b) => (b.reveal - a.reveal) || Math.abs(a.i - here) - Math.abs(b.i - here)), pins, info, lands, sheet, reveals);
  info.filter((m) => m.reveal && m.fresh).forEach((m) => reveals.ready(m.id, null));
  startReading(trip, moments, kept);
  onLeaveShown(() => stills.stop());
  record.addEventListener('click', () => (fan ? closeFan() : openFan(trip, record)));
  onLeaveShown(() => { closeFan(); dropLift(); closeScene(); });

  // ---- travelling: scroll moves the view along the route, easing between stops ----
  const all = lines.querySelector('.rt-all'), done = lines.querySelector('.rt-done'), walker = lines.querySelector('.rt-walker');
  const L = all.getTotalLength() || 1;
  const at = stops.map(([sx, sy]) => { let best = 0, bd = Infinity; for (let s = 0; s <= L; s += L / 600) { const q = all.getPointAtLength(s), dd = (q.x - sx) ** 2 + (q.y - sy) ** 2; if (dd < bd) { bd = dd; best = s; } } return best; });
  const n = stops.length, stepPx = Math.round(Math.max(innerHeight, screen.height || 0) * 0.85);
  spacer.style.height = `${(n - 1) * stepPx + innerHeight}px`;
  done.style.strokeDasharray = `${L}`;
  const cur = { x: stops[0][0], y: stops[0][1], z: 1 };
  let last = -1, loop = 0, alive = true;
  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  function travelTo(i, instant = false) { if (i < 0) return; scrollTo({ top: n > 1 ? (i / (n - 1)) * maxScroll() : 0, behavior: instant || reduced() ? 'auto' : 'smooth' }); }
  function frame(snap = false) {
    const prog = Math.min(1, Math.max(0, scrollY / maxScroll())) * (n - 1);
    const i0 = Math.floor(prog), i1 = Math.min(n - 1, i0 + 1), f = prog - i0, ease = f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2;
    const len = at[i0] + (at[i1] - at[i0]) * ease, pt = all.getPointAtLength(len), near = Math.round(prog);
    const zoom = 1.05 - Math.sin(f * Math.PI) * 0.35, k = snap || reduced() ? 1 : 0.16;
    cur.x += (pt.x - cur.x) * k; cur.y += (pt.y - cur.y) * k; cur.z += (zoom - cur.z) * (snap || reduced() ? 1 : 0.12);
    const vw = innerWidth, vh = document.documentElement.clientHeight || innerHeight, base = Math.min(vw / 620, vh / 760);
    const zz = Math.max(base * cur.z, vw / MW, vh / MH);
    const tx = Math.min(0, Math.max(vw - MW * zz, vw / 2 - cur.x * zz)), ty = Math.min(0, Math.max(vh - MH * zz, vh * 0.52 - cur.y * zz));
    sheet.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${zz.toFixed(4)})`;
    done.style.strokeDashoffset = `${(L - len).toFixed(1)}`;
    walker.setAttribute('cx', pt.x.toFixed(1)); walker.setAttribute('cy', pt.y.toFixed(1));
    if (near !== last && info[near]) {
      last = near; const m = info[near];
      pins.forEach((p, j) => p.classList.toggle('here', j === near));
      where.replaceChildren(h('b', {}, String(near + 1).padStart(2, '0')), ` ${m.place} · ${m.day}, ${m.tod}`);
      rail.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.day === m.day));
    }
  }
  const tick = () => { if (!alive) return; frame(); loop = requestAnimationFrame(tick); };
  onLeaveShown(() => { alive = false; cancelAnimationFrame(loop); });

  // open at the kept fragment's moment, else where the person was, else the latest moment
  const target = kept ? info.findIndex((m) => m.id === kept.momentId) : -1;
  const startAt = target >= 0 ? target : (renderRoute.lastAt?.[trip.id] ?? info.length - 1);
  requestAnimationFrame(() => {
    travelTo(Math.max(0, startAt), true);
    frame(true); loop = requestAnimationFrame(tick);
    if (target >= 0) landKept(kept, info[target], pins[target]);
  });
  const remember = () => { (renderRoute.lastAt ||= {})[trip.id] = Math.round(Math.min(1, scrollY / maxScroll()) * (n - 1)); };
  addEventListener('scroll', remember, { passive: true });
  onLeaveShown(() => removeEventListener('scroll', remember));

  // ---- a kept fragment lands on its postcard (ticket 15) ----
  function landKept(k, m, pin) {
    const f = m.moment.fragments.find((x) => x.id === k.fragmentId);
    const msg = k.isNew ? `Kept. Starts ${no(m.i)}, a new moment` : `Kept. Joins ${no(m.i)}, ${m.place}`;
    const face = pin.querySelector('.face');
    const existing = face.querySelector(`.kept[data-fid="${CSS.escape(k.fragmentId)}"]`) || [...face.querySelectorAll('.kept')].pop();
    const land = () => {
      if (existing) { existing.classList.add('reading'); setTimeout(() => existing.classList.remove('reading'), 900); }
      if (!reduced()) pin.animate([{ translate: '0 0', scale: 1 }, { translate: '0 5px', scale: 0.97, offset: 0.35 }, { translate: '0 -3px', offset: 0.7 }, { translate: '0 0', scale: 1 }], { duration: 420, easing: 'ease-out' });
      announceLater(flash, msg, 50);
    };
    if (!f || f === m.photo || reduced() || !existing) { land(); return; }
    existing.style.visibility = 'hidden';
    const fly = pieceFor(f); fly.classList.add('piece-flying'); fly.setAttribute('aria-hidden', 'true');
    document.body.append(fly);
    requestAnimationFrame(() => {
      const a = fly.getBoundingClientRect(), b = existing.getBoundingClientRect();
      const x0 = innerWidth / 2 - a.width / 2, y0 = innerHeight * 0.6 - a.height / 2;
      fly.style.left = `${x0}px`; fly.style.top = `${y0}px`;
      const dx = b.left + b.width / 2 - (x0 + a.width / 2), dy = b.top + b.height / 2 - (y0 + a.height / 2), s1 = Math.max(0.15, b.width / a.width);
      fly.animate([
        { transform: 'translate(0,0) rotate(-3deg) scale(1)', opacity: 0 },
        { transform: 'translate(0,-10px) rotate(-3deg) scale(1)', opacity: 1, offset: 0.2 },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 70}px) rotate(8deg) scale(${(1 + s1) / 2})`, offset: 0.62 },
        { transform: `translate(${dx}px, ${dy}px) rotate(4deg) scale(${s1})`, opacity: 1 },
      ], { duration: 1000, delay: 150, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' }).onfinish = () => { fly.remove(); existing.style.visibility = ''; land(); };
    });
  }
  pins.forEach((p, i) => p.querySelectorAll('.kept').forEach((el, k) => { const f = info[i].moment.fragments.filter((x) => x !== info[i].photo).slice(-4)[k]; if (f) el.dataset.fid = f.id; }));
}

// ---- lift a postcard forward ----
let lifted = null;
function lift(trip, m, from) {
  dropLift();
  const veil = h('div', { class: 'route-veil' });
  const art = from.querySelector('.art').style.backgroundImage || 'none';
  const words = m.words ? (m.words.type === 'quote' ? `“${m.words.text}”` : m.words.text) : '';
  const card = h('div', { class: 'route-lift', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'lift-title' },
    h('div', { class: 'face' },
      m.open ? h('div', { class: 'art art-open' }, h('span', { class: 'pencil-place' }, m.place), h('span', { class: 'pencil-since' }, 'still here')) : h('div', { class: 'art', style: `background-image:${art}` }),
      h('div', { class: 'body' },
        h('span', { class: 'label' }, `${no(m.i)} · ${m.day} · ${m.tod}`),
        h('h2', { id: 'lift-title' }, m.place),
        words ? h('p', {}, words.length > 140 ? `${words.slice(0, 140)}…` : words) : null,
        m.named ? null : h('form', { class: 'lift-name', onsubmit: async (e) => {
          e.preventDefault();
          const v = e.target.querySelector('input').value.trim(); if (!v) return;
          for (const f of m.moment.fragments) { const fresh = await db.getFragment(f.id); if (fresh) await db.putFragment({ ...fresh, place: { ...fresh.place, name: v } }); }
          dropLift(); dispatchEvent(new HashChangeEvent('hashchange'));
        } },
          h('label', { for: 'lift-name-input', class: 'visually-hidden' }, 'Name this place'),
          h('input', { id: 'lift-name-input', type: 'text', maxlength: '80', autocomplete: 'off', placeholder: 'Name this place' }),
          h('button', { type: 'submit', class: 'link' }, 'Save')),
        m.open ? h('p', { class: 'lift-open' }, m.sealed ? 'Its postcard is being made.' : `Still here since ${m.since}. This postcard is made when you move on.`) : null,
        fragmentList(trip, m),
        h('div', { class: 'acts' },
          h('button', { type: 'button', class: 'link', onclick: dropLift }, 'Back to all'),
          m.open
            ? (m.sealed ? null : h('button', { type: 'button', class: 'pop', 'data-shape': 'stamp', id: 'seal-now', onclick: async () => { dropLift(); await sealNow(trip.id, m.id); dispatchEvent(new HashChangeEvent('hashchange')); } }, 'Seal it now'))
            : h('button', { type: 'button', class: 'pop pop-green', 'data-shape': 'envelope', id: 'open-memory', onclick: () => { const pin = lifted?.from; dropLift(); openScene(trip, m, pin); } }, 'Open memory'),
        ),
      ),
    ));
  document.body.append(veil, card);
  requestAnimationFrame(() => veil.classList.add('on'));
  if (!reduced()) {
    const a = from.getBoundingClientRect(), b = card.getBoundingClientRect();
    card.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})`, opacity: 0.9 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  from.style.visibility = 'hidden';
  const key = (e) => { if (e.key === 'Escape') dropLift(); };
  veil.addEventListener('click', dropLift); addEventListener('keydown', key);
  lifted = { veil, card, from, key };
  (card.querySelector('#open-memory') || card.querySelector('#seal-now') || card.querySelector('.link')).focus();
}
function dropLift() {
  if (!lifted) return;
  const { veil, card, from, key } = lifted; lifted = null;
  if (card._changed) setTimeout(() => dispatchEvent(new HashChangeEvent('hashchange')), 0);   // something was removed: the route is drawn again
  removeEventListener('keydown', key); from.style.visibility = '';
  veil.remove(); card.remove(); from.focus({ preventScroll: true });
}

// ---- what a Moment holds: every Fragment in it, to look at again or remove ----
const KIND = (f) => f.type === 'image' ? (f.imageKind === 'object' ? 'Object photo' : 'Photo') : f.type === 'sound' ? 'Sound' : f.type === 'quote' ? 'Their words' : f.type === 'reflection' ? 'Thought' : `Sense${f.senseKind ? ` · ${f.senseKind}` : ''}`;
const WHAT = (f) => ({ image: 'photo', sound: 'sound', quote: 'quote', reflection: 'thought', sense: 'sense' })[f.type] || 'fragment';
function fragmentList(trip, m) {
  const frags = m.moment.fragments;
  const list = h('ol', { class: 'lift-frags', id: `frags-${m.id}`, hidden: true });
  const toggle = h('button', { type: 'button', class: 'link lift-frags-toggle', 'aria-expanded': 'false', 'aria-controls': list.id, onclick: () => {
    const open = list.hidden; list.hidden = !open; toggle.setAttribute('aria-expanded', String(open));
    toggle.closest('.route-lift').classList.toggle('listing', open);
  } }, `Its fragments (${frags.length})`);
  const changed = () => { const card = list.closest('.route-lift'); if (card) card._changed = true; };
  // asks once, in place: "Remove this photo? Keep / Remove"
  const ask = (row, question, label, run, many = false) => {
    const old = row.querySelector('.frag-ask'); if (old) { old.remove(); return; }
    const err = h('span', { class: 'form-error', role: 'alert' });
    const box = h('div', { class: 'frag-ask', role: 'group', 'aria-label': question },
      h('span', {}, question, many ? ' They are kept only on this device, so this cannot be undone.' : ' It is kept only on this device, so this cannot be undone.'), err,
      h('span', { class: 'frag-ask-acts' },
        h('button', { type: 'button', class: 'link', onclick: () => box.remove() }, 'Keep'),
        h('button', { type: 'button', class: 'link frag-remove-yes', onclick: async (e) => { e.currentTarget.disabled = true; try { await run(); } catch (x) { console.error(x); err.textContent = 'It could not be removed. Try again.'; e.currentTarget.disabled = false; } } }, label)));
    row.append(box); box.querySelector('.frag-remove-yes').focus();
  };
  const removeMoment = () => db.removeFragments(trip.id, frags.map((f) => f.id), m.id).then(() => { changed(); dropLift(); });
  frags.forEach((f) => {
    const when = formatInZone(f.time, f.tzOffsetMinutes, { hour: 'numeric', minute: '2-digit' });
    const look = f.type === 'image' && f.file ? h('img', { class: 'frag-thumb', src: blobUrl(f.file), alt: f.aiResult?.description || 'Your photo' })
      : f.type === 'sound' && f.file ? h('audio', { class: 'frag-audio', controls: '', preload: 'none', src: blobUrl(f.file) })
      : h('p', { class: 'frag-text' }, f.type === 'quote' ? `“${f.text}”${f.speaker ? ` · ${f.speaker}` : ''}` : f.text || '');
    const row = h('li', { class: 'frag-row' },
      h('span', { class: 'frag-head' }, h('span', { class: 'frag-kind' }, `${KIND(f)} · ${when}`),
        h('button', { type: 'button', class: 'link frag-remove', 'aria-label': `Remove this ${WHAT(f)}`, onclick: () => ask(row, `Remove this ${WHAT(f)}?`, 'Remove', async () => {
          if (frags.length === 1) return removeMoment();   // the last one: the Moment goes with it
          await db.removeFragments(trip.id, [f.id]); changed();
          frags.splice(frags.indexOf(f), 1); row.remove(); toggle.textContent = `Its fragments (${frags.length})`;
          list.querySelector('.frag-remove, .lift-remove-moment')?.focus();
        }) }, 'Remove')),
      look);
    list.append(row);
  });
  const all = h('li', { class: 'frag-row frag-all' },
    h('button', { type: 'button', class: 'link lift-remove-moment', onclick: () => ask(all, `Remove ${m.place} and its ${frags.length} ${frags.length === 1 ? 'fragment' : 'fragments'}?`, `Remove ${m.place}`, removeMoment, frags.length > 1) }, 'Remove this moment'));
  list.append(all);
  return h('div', { class: 'lift-frags-wrap' }, toggle, list);
}

// ---- "Record a moment": five cards fan out (ticket 14) ----
let fan = null;
function openFan(trip, button) {
  button.setAttribute('aria-expanded', 'true'); button.classList.add('open'); button.textContent = 'Close';
  const veil = h('div', { class: 'fan-veil' });
  document.body.append(veil); requestAnimationFrame(() => veil.classList.add('on'));
  const cards = FAN.map((t, i) => {
    const c = h('button', { type: 'button', class: 'fan-card', id: `fan-${t.type}`, 'aria-label': `Record ${t.name.toLowerCase()}`,
      onclick: () => {
        // as in the prototype: the chosen card lifts and fades while the writing sheet rises over the route
        rememberReturn(trip.id, tripHash(trip));
        const r = c.getBoundingClientRect(), ghost = c.cloneNode(true);
        ghost.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;z-index:45;transform:none;pointer-events:none`;
        document.body.append(ghost); c.style.visibility = 'hidden';
        ghost.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-16px) scale(1.06)', opacity: 0 }], { duration: reduced() ? 1 : 260, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }).onfinish = () => ghost.remove();
        closeFan();
        openCaptureSheet(trip, t.type, { onClosed: (saved) => { if (saved) dispatchEvent(new HashChangeEvent('hashchange')); else document.getElementById('record')?.focus(); } });
      } },
    typeIcon(t.type), h('span', {}, t.name));
    document.body.append(c);
    const n = FAN.length, j = i - (n - 1) / 2, step = Math.min(78, (innerWidth - 96) / (n - 1)), x = j * step, y = 150 - j * j * 12;
    c.animate([{ transform: 'translate(0, 40px) rotate(0deg) scale(.6)', opacity: 0 }, { transform: `translate(${x.toFixed(1)}px, ${(-y).toFixed(1)}px) rotate(${j * 7}deg)`, opacity: 1 }],
      { duration: reduced() ? 1 : 420, delay: reduced() ? 0 : i * 45, easing: 'cubic-bezier(.34,1.3,.5,1)', fill: 'forwards' });
    return c;
  });
  const key = (e) => { if (e.key === 'Escape') { closeFan(); button.focus(); } };
  veil.addEventListener('click', () => closeFan()); addEventListener('keydown', key);
  fan = { veil, cards, button, key };
  cards[3].focus();
}
function closeFan() {
  if (!fan) return;
  const { veil, cards, button, key } = fan; fan = null;
  removeEventListener('keydown', key);
  button.setAttribute('aria-expanded', 'false'); button.classList.remove('open'); button.textContent = 'Record a moment';
  cards.forEach((c, i) => { const a = c.animate([{ opacity: 1 }, { transform: 'translate(0, 40px) scale(.6)', opacity: 0 }], { duration: reduced() ? 1 : 240, delay: reduced() ? 0 : (cards.length - i) * 25, easing: 'ease-in', fill: 'forwards' }); a.onfinish = () => c.remove(); });
  veil.classList.remove('on'); setTimeout(() => veil.remove(), 300);
}

// ---- open a Moment's 3D scene (ticket 17) ----
// The scene is its own page (scene.html) in a frame over the route, so the 3D world and everything it listens to
// is gone when it closes. Without WebGL, the Moment's page opens instead (spec R30).
const hasWebGL = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
let sceneFrame = null;
export function openScene(trip, m, from) {
  if (!hasWebGL()) { go(`${tripHash(trip)}/page/${encodeURIComponent(m.id)}`); return; }
  closeScene();
  const frame = h('iframe', { class: 'scene-frame', title: `${no(m.i)}, ${m.place}`, src: `scene.html?trip=${encodeURIComponent(trip.id)}&moment=${encodeURIComponent(m.id)}`, allow: 'autoplay' });
  const shade = h('div', { class: 'scene-shade' });
  document.body.append(shade, frame);
  document.documentElement.style.overflow = 'hidden';
  const r = from?.getBoundingClientRect();
  if (r && !reduced()) {
    // the postcard opens out to fill the screen
    shade.animate([{ clipPath: `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px)` }, { clipPath: 'inset(0 0 0 0)' }], { duration: 700, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
    frame.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], { duration: 1100, fill: 'forwards' });
  }
  const onMessage = (e) => { if (e.origin === location.origin && e.data?.hither === 'close-scene') closeScene(); };
  addEventListener('message', onMessage);
  sceneFrame = { frame, shade, from, onMessage };
  frame.addEventListener('load', () => frame.focus());
}
export function closeScene() {
  if (!sceneFrame) return;
  const { frame, shade, from, onMessage } = sceneFrame; sceneFrame = null;
  removeEventListener('message', onMessage);
  document.documentElement.style.overflow = '';
  const done = () => { frame.remove(); shade.remove(); from?.focus({ preventScroll: true }); };
  if (reduced()) return done();
  const a = frame.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }); shade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }); a.onfinish = done;
}

// ---- the living air over the route, as in the scene: a small flock now and then, a few drifting specks ----
// Each bird and speck moves on its own layer (transform only), so the painted sheet is never redrawn.
function airLayer() {
  const air = h('div', { class: 'route-air', 'aria-hidden': 'true' });
  for (let i = 0; i < 4; i++) {
    const bird = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    bird.setAttribute('viewBox', '0 0 20 8'); bird.setAttribute('class', 'route-bird');
    bird.innerHTML = '<path d="M1,6 Q5,0 10,5 Q15,0 19,6" fill="none" stroke="#4a4038" stroke-width="1.4" stroke-linecap="round"/>';
    bird.style.cssText = `--y:${12 + i * 4 + (i % 2) * 3}vh;--d:${-i * 0.9}s;--s:${0.8 + (i % 3) * 0.2}`;
    air.append(bird);
  }
  for (let i = 0; i < 14; i++) air.append(h('i', { class: 'route-mote', style: `left:${(i * 37) % 100}%;top:${(i * 53) % 100}%;--d:${-i * 1.7}s;--x:${(i % 2 ? 1 : -1) * (20 + (i * 7) % 30)}px` }));
  return air;
}

// The shape a stop's land is cut in on the route: its land form; a misty place with mountains is cut in layers of
// ranges (misty peaks at the back, a middle range, low hills in front), each its own piece of paper
const cutFor = (moment, fixed = false) => { const f0 = landformFor(moment, { fixed }), f = f0 === 'water' ? 'plain-mountains' : f0; if (f === 'hills') return 'layered-hills'; return f === 'plain-mountains' && /\b(mist|misty|fog|foggy|haze|hazy)\b/i.test(`${momentName(moment)} ${moment.fragments.map((x) => x.text || '').join(' ')}`) ? 'layered' : f; };
const LAYERS = {   // outline, height, depth (0 = back)
  layered: [['mountains', 1, 0], ['mountains', 0.72, 1], ['hills', 0.42, 2]],
  'layered-hills': [['hills', 1, 0], ['hills', 0.74, 1], ['hills', 0.48, 2]],   // soft rolling hills, one behind another
};

// A stop cut along what its scene sent with the picture: a room around its served table. Other land keeps its drawn
// outline (rolling hills stay soft humps: a traced skyline was too flat for open sky, the student chose the humps).
function cutAlong(land, maskUrl, box, still) {
  if (land.dataset.form !== 'indoors') return;
  if (box[5] === 1) return townCut(land, box, still);   // a restaurant: a little paper town, the place lit on its corner
  shapeCut(land, maskUrl, box);
}

// A restaurant on the route: a short street cut from its own picture, like the other stops' land (no drawn detail):
// a misty row of rooftops behind, and in front the place's own outline (a flat roof with its cornice, its sign
// standing out at the side), the room around its served table showing in the paper.
function townCut(land, box, still) {
  const L = land._L, W = 520, Hh = 270;
  // the stop's pin sits on a neighbour's roof (as it sits on the crest of the other stops' hills), the place itself on
  // the open side away from the postcard; kept on the page
  const side = land._side || 1, left = Math.max(8, Math.min((land._MW || 1e4) - W - 8, land._x - W * (side < 0 ? 0.795 : 0.205)));
  Object.assign(land.style, { left: `${left}px`, top: `${land._y - Hh * 0.45 + 6}px`, width: `${W}px`, height: `${Hh}px` });
  land.dataset.town = '';
  const r = rng(Math.round(box[0] * 1e4) + 5), j = (v, a = 0.6) => (v + (r() - 0.5) * a).toFixed(1);
  const poly = (pts) => `polygon(${pts.map(([x, y]) => `${j(x)}% ${j(y)}%`).join(', ')})`;
  // the rooftops behind: a pitched roof, a stepped parapet, a low flat roof, a tall one, another pitched roof
  const back = poly([[2, 100], [2, 60], [6, 60], [10, 51], [14, 60], [18, 60], [18, 50], [23, 50], [23, 45], [27, 45], [27, 50], [33, 50], [33, 42], [44, 42], [44, 50], [56, 50], [56, 40], [66, 40], [66, 49], [72, 49], [72, 44], [78, 44], [78, 52], [82, 52], [87, 43], [92, 52], [95, 52], [95, 58], [98, 58], [98, 100]]);
  // a building either side of the place, nearer than the rooftops: a pitched roof on the left, a stepped parapet on the right
  const mid = [poly([[12, 100], [12, 55], [10.5, 55], [20, 41], [29.5, 55], [28, 55], [28, 100]]), poly([[71, 100], [71, 50], [76, 50], [76, 45], [82, 45], [82, 50], [88, 50], [88, 100]])];
  // the place in front: walls, a cornice that overhangs them, the sign as a narrow tab on the left wall
  const front = poly([[36, 100], [36, 72], [33.5, 72], [33.5, 50], [36, 50], [36, 40], [34, 40], [34, 35], [66, 35], [66, 40], [64, 40], [64, 100]]);
  // the room picture: the served table near the bottom middle of the front piece
  const [bx0, by0, bx1, by1, ar] = box, bgW = 420, bgH = bgW / ar;
  const px = W * 0.5 - ((bx0 + bx1) / 2) * bgW, py = Hh * 0.74 - (by0 + (by1 - by0) * 0.75) * bgH;
  const piece = (clip, depth, pos) => h('span', { class: `land-layer layer-${depth}` }, h('span', { class: 'land-cut', style: `clip-path:${clip};-webkit-clip-path:${clip};background-image:url('${still}');${pos || ''}` }));
  const at = `background-size:${bgW.toFixed(0)}px ${bgH.toFixed(0)}px;background-position:${px.toFixed(0)}px ${py.toFixed(0)}px`;
  land.replaceChildren(piece(back, 0), ...mid.map((c) => piece(c, 1)), piece(front, 2, at));
  land.hidden = false;
}

// A room's cut-out on the route: a large torn-paper piece of its picture around the served table set (the box the
// scene sent with the picture), with the wall behind it and the floor in front, so it reads as the room itself.
function shapeCut(land, maskUrl, box) {
  void maskUrl;
  const L = land._L, [bx0, by0, bx1, by1, ar] = box, bw = bx1 - bx0, bh = by1 - by0;
  const x0 = Math.max(0, bx0 - bw * 0.3), x1 = Math.min(1, bx1 + bw * 0.3), y0 = Math.max(0, by0 - bh * 0.06), y1 = Math.min(1, by1 + bh * 0.6);
  let hgt = 330, bgH = hgt / (y1 - y0), bgW = bgH * ar, w = (x1 - x0) * bgW;
  if (w > 470) { const k = 470 / w; hgt *= k; bgH *= k; bgW *= k; w = 470; }   // a wide, low table set: no wider than a stop's land
  // set further from the stop than the hills, clear of its postcard pin
  Object.assign(land.style, { left: `${L.left + L.width / 2 - w / 2 + (land._side || 1) * 70}px`, top: `${L.top + L.height - hgt + 40}px`, width: `${w}px`, height: `${hgt}px` });
  // a torn top that rises over the lamp in the middle and falls to the sides, torn sides, the bottom faded into the paper
  const r = rng(Math.round(bx0 * 1e4)), edge = ['0% 100%'], n = 28;
  for (let k = 0; k <= n; k++) { const t = k / n; edge.push(`${(t * 100).toFixed(1)}% ${((1 - Math.sin(Math.PI * t) ** 0.55) * 30 + r() * 1.8).toFixed(1)}%`); }
  edge.push('100% 100%');
  const clip = `polygon(${edge.join(', ')})`, size = `${bgW}px ${bgH}px`, pos = `${-x0 * bgW}px ${-y0 * bgH}px`, fade = 'linear-gradient(#000 55%, transparent 96%)';
  Object.assign(land.querySelector('.land-cut').style, { clipPath: clip, webkitClipPath: clip, maskImage: fade, webkitMaskImage: fade, backgroundSize: size, backgroundPosition: pos });
}

// ---- each Moment's picture: a still of its 3D scene (made one at a time while the route is idle) ----
function makeStills(trip, todo, pins, info, lands, sheet, reveals) {
  let frame = null, stopped = false, timer = 0;
  const onMessage = async (e) => {
    if (e.origin === location.origin && e.data?.hither === 'snapshot-failed') { frame?.remove(); frame = null; next(); return; }
    if (e.origin !== location.origin || e.data?.hither !== 'snapshot' || !(e.data.blob instanceof Blob)) return;
    const { moment: id, key, blob, mask, box } = e.data;
    frame?.remove(); frame = null;
    try {
      const rec = (await db.getMoment(id)) || makeMoment({ tripId: trip.id, id });
      const shaped = mask instanceof Blob && Array.isArray(box);
      await db.putMoment({ ...rec, thumb: blob, thumbKey: key, thumbMask: shaped ? mask : null, thumbBox: shaped ? box : null });
      const i = info.findIndex((m) => m.id === id), art = pins[i]?.querySelector('.art');
      if (shaped && lands[i]) cutAlong(lands[i], URL.createObjectURL(mask), box, URL.createObjectURL(blob));
      if (info[i]?.reveal) { reveals.ready(id, URL.createObjectURL(blob)); next(); return; }   // a newly sealed postcard: shown by its reveal
      if (art) {
        const url = URL.createObjectURL(blob), fresh = h('span', { class: 'art art-still', style: `background-image:url('${url}')` });
        art.after(fresh); fresh.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced() ? 1 : 900, fill: 'forwards' }).onfinish = () => { art.remove(); };
        info[i].art = `url('${url}')`;
        document.querySelectorAll(`.landing-tile[data-m="${i}"]`).forEach((tile) => { tile.style.backgroundImage = `url('${url}')`; });
        pins[i].classList.add('has-still');
        // the drawn hills around the stop give way to a piece of the scene itself
        const land = lands[i], cut = land?.querySelector('.land-cut');
        if (cut) { land.querySelectorAll('.land-cut').forEach((c) => { c.style.backgroundImage = `url('${url}')`; }); land.hidden = false; land.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced() ? 1 : 900 }); }
        const drawn = sheet.querySelector(`.stop-hills[data-stop="${i}"]`); if (drawn) drawn.style.display = 'none';
      }
    } catch (err) { console.error(err); }
    next();
  };
  function next() {
    if (stopped || !todo.length) return;
    const m = todo.shift();
    const idle = window.requestIdleCallback ? (fn) => window.requestIdleCallback(fn, { timeout: 600 }) : (fn) => setTimeout(fn, 200);
    timer = idle(() => {
      if (stopped) return;
      const mine = h('iframe', { class: 'still-maker', 'aria-hidden': 'true', tabindex: '-1', src: `scene.html?snapshot&trip=${encodeURIComponent(trip.id)}&moment=${encodeURIComponent(m.id)}` });
      frame = mine; document.body.append(mine);
      setTimeout(() => { if (frame === mine && !stopped) { mine.remove(); frame = null; next(); } }, 20000);   // give up on one that never answers
    });
  }
  if (todo.length && hasWebGL()) { addEventListener('message', onMessage); setTimeout(next, 300); }
  return { stop() { stopped = true; frame?.remove(); (window.cancelIdleCallback || clearTimeout)(timer); removeEventListener('message', onMessage); } };
}

// ---- the AI reading (ticket 10): ask once what may leave the phone, then read waiting fragments in the background ----
let asked = false;
function startReading(trip, moments, kept) {
  const all = moments.flatMap((m) => m.fragments);
  if (!waiting(all).length) return;
  if (consent() === null) { if (!asked && !kept) { asked = true; setTimeout(() => askToRead(trip), 2500); } return; }
  if (consent() !== 'yes') return;
  readWaiting(trip.id).then((n) => {
    // new readings change the colours and the land: draw the route again once nothing is open on top of it
    if (!n) return;
    const redraw = () => { if (!document.querySelector('main.route')) return; if (document.querySelector('.fan-card, .route-lift, .scene-frame, .landing, .reading-note, .capture-layer')) return setTimeout(redraw, 1500); dispatchEvent(new HashChangeEvent('hashchange')); };
    redraw();
  }).catch((err) => console.error(err));
}
/** R21: before the first send, say in plain words what is sent and what is not. */
function askToRead(trip) {
  if (consent() !== null || document.querySelector('.reading-note') || !document.querySelector('main.route')) return;   // only over the route
  const close = (v) => {
    setConsent(v); veil.remove(); note.remove();
    if (v === 'yes') readWaiting(trip.id).then((n) => { if (n) dispatchEvent(new HashChangeEvent('hashchange')); }).catch((err) => console.error(err));
  };
  const veil = h('div', { class: 'route-veil on' });
  const note = h('section', { class: 'reading-note', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'reading-title' },
    h('h2', { id: 'reading-title' }, 'Let the AI read your moments?'),
    h('p', {}, 'Hither can send your words and photos to an AI (Claude, by Anthropic) to read their mood and the kind of place, so each postcard takes its colours and land from what you wrote and saw.'),
    h('ul', {},
      h('li', {}, h('b', {}, 'Sent: '), 'the text of thoughts, quotes and sense notes, and a smaller copy of each photo.'),
      h('li', {}, h('b', {}, 'Never sent: '), 'sounds, your Replies, photos marked “Keep this one private”, and where or when anything happened.'),
      h('li', {}, h('b', {}, 'Nothing is kept: '), 'each one is read and forgotten; the reading is saved only on this phone.'),
    ),
    h('p', { class: 'hint-on-paper' }, 'Without it, postcards use colours from the time of day.'),
    h('div', { class: 'acts' },
      h('button', { type: 'button', class: 'link', onclick: () => close('no') }, 'Not now'),
      h('button', { type: 'button', class: 'pop pop-dark', 'data-shape': 'stamp', onclick: () => close('yes') }, 'Read my moments'),
    ));
  document.body.append(veil, note);
  note.querySelector('.pop').focus();
}

// ---- a sealed Moment becomes its postcard on the route (ADR-0007): the pencil card fills with the painted picture,
// the land around the stop appears, the stamp and postmark strike, and "ready" is said. One after another. ----
function makeReveals(info, pins, lands, sheet, travelTo, flash, kept) {
  const waiting = new Set(info.filter((m) => m.reveal).map((m) => m.id));
  const queue = [];
  let playing = false, told = false;
  const startAfter = kept ? 2600 : 1400;
  const t0 = performance.now();
  function ready(id, url) {
    if (!waiting.has(id)) return;
    waiting.delete(id); queue.push({ id, url });
    if (!told && queue.length + waiting.size > 1) { told = true; announceLater(flash, `${queue.length + waiting.size} postcards are ready`, 50); }
    if (!playing) setTimeout(play, Math.max(0, startAfter - (performance.now() - t0)));
  }
  async function play() {
    if (playing || !queue.length) return;
    playing = true;
    const { id, url } = queue.shift();
    const i = info.findIndex((m) => m.id === id), m = info[i], pin = pins[i];
    if (!pin || !pin.isConnected) { playing = false; return; }
    let src = url;
    if (!src) { const rec = await db.getMoment(id); src = rec?.thumb ? URL.createObjectURL(rec.thumb) : null; }
    travelTo(i);
    await new Promise((r) => setTimeout(r, reduced() ? 0 : 900));
    const blank = pin.querySelector('.art-open');
    const art = h('span', { class: 'art art-still', style: src ? `background-image:url('${src}')` : '' });
    if (blank) blank.replaceWith(art);
    pin.classList.remove('open'); pin.classList.add('sealed', 'has-still');
    if (src) m.art = `url('${src}')`;
    const land = lands[i], cut = land?.querySelector('.land-cut');
    if (cut && src) { land.querySelectorAll('.land-cut').forEach((c) => { c.style.backgroundImage = `url('${src}')`; }); land.hidden = false; }
    const drawn = sheet.querySelector(`.stop-hills[data-stop="${i}"]`); if (drawn && src) drawn.style.display = 'none';
    if (!reduced()) {
      art.animate([{ opacity: 0, filter: 'grayscale(1) contrast(.7)' }, { opacity: 1, filter: 'none' }], { duration: 1400, easing: 'ease-out' });
      land?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1400 });
      pin.querySelector('.pin-stamp')?.animate([{ transform: 'scale(1.8) rotate(-14deg)', opacity: 0 }, { transform: 'scale(.92) rotate(4deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: 900, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' });
      pin.querySelector('.pin-pm')?.animate([{ transform: 'scale(1.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 1350, easing: 'ease-out', fill: 'backwards' });
      pin.animate([{ translate: '0 0' }, { translate: '0 4px', offset: 0.6 }, { translate: '0 0' }], { duration: 300, delay: 1350 });
    }
    announceLater(flash, `Your postcard from ${m.place} is ready`, reduced() ? 0 : 1200);
    m.reveal = false; m.open = false;
    await markRevealed(id);
    setTimeout(() => { playing = false; play(); }, reduced() ? 300 : 3200);
  }
  return { ready };
}
