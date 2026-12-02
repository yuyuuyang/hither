// A second test of the trips page (#/ring), after the student's reference (a ring of project images, seconds 3-20):
// every trip's postcards stand edge-on around a paper oval seen from above, each trip on its own arc with its name
// beside it. Hovering a postcard shows it in the middle of the ring with its place and trip. Choosing one swings the
// ring in close: that trip's postcards stack deep in perspective on the right, its name, place and picture on the
// left with "Open trip"; scrolling steps through its stops. Escape goes back to the ring. #/trips is unchanged.
import * as db from '../store/db.js';
import { momentsFromFragments } from '../model/moments.js';
import { momentName } from '../model/book.js';
import { h, setScreen, go, blobUrl, onLeave } from './dom.js';
import { svgUrl, landingHillsSVG, landscapeSVG, seedOf } from './paint.js';
import { rememberTrip } from './app.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const STILL = /\|v(9|10|11|12|13|14|15|16|17|18|19)$/;
const SLOTS = 72;   // cards around the ring; a trip's arc repeats its own pictures to fill its share

export async function renderRing(root) {
  const trips = await db.listTrips();
  const info = (await Promise.all(trips.map(async (t) => {
    const fragments = await db.listFragments(t.id);
    const moments = momentsFromFragments(fragments);
    const records = new Map((await db.listMoments(t.id)).map((m) => [m.id, m]));
    const times = fragments.map((f) => Date.parse(f.time)).filter(Number.isFinite);
    // its stops: each postcard (the scene's picture, else a photo), with its place
    const stops = moments.map((m) => { const r = records.get(m.id); const pic = (r?.thumb && STILL.test(r.thumbKey || '') ? r.thumb : null) || m.fragments.find((f) => f.type === 'image' && f.file)?.file; return { place: momentName(m), url: pic ? `url('${blobUrl(pic)}')` : svgUrl(landscapeSVG(seedOf(m.id), 'calm')) }; });
    // what fills its arc: the postcards and the photos taken there
    const photos = fragments.filter((f) => f.type === 'image' && f.file).map((f) => ({ place: momentName(moments.find((m) => m.fragments.includes(f)) || { fragments: [f] }), url: `url('${blobUrl(f.file)}')` }));
    return { t, first: times.length ? Math.min(...times) : null, last: times.length ? Math.max(...times) : null, stops, fill: [...stops, ...photos] };
  }))).filter((x) => x.stops.length).sort((a, b) => (a.first ?? 0) - (b.first ?? 0));   // around the ring in the order you went

  const when = (x) => x.first ? new Date(x.first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : '';
  // each trip's share of the ring: by how many stops it has, never less than a sixth
  const total = info.reduce((s, x) => s + Math.max(x.stops.length, 3), 0) || 1;
  let at = 0;
  const arcs = info.map((x) => { const share = Math.max(Math.max(x.stops.length, 3) / total, info.length > 1 ? 1 / 6 : 1); const a = { x, from: at, to: at + share }; at += share; return a; });
  const scale = 1 / (at || 1); arcs.forEach((a) => { a.from *= scale; a.to *= scale; });

  const ring = h('div', { class: 'ring' });
  const cards = [];
  arcs.forEach((arc) => {
    const n = Math.max(arc.x.fill.length, Math.round((arc.to - arc.from) * SLOTS) - 1);
    for (let k = 0; k < n; k++) {
      const u = arc.from + ((k + 0.5) / (n + 0.6)) * (arc.to - arc.from), item = arc.x.fill[k % arc.x.fill.length];
      const c = h('button', { type: 'button', class: 'ring-card', tabindex: k < arc.x.stops.length ? '0' : '-1', 'aria-label': `${item.place}, ${arc.x.t.name}`, style: `--u:${u};background-image:${item.url}` });
      c._arc = arc; c._item = item; c._k = k;
      cards.push(c); ring.append(c);
    }
  });
  const labels = arcs.map((a) => {
    const u = (a.from + a.to) / 2, ang = u * Math.PI * 2;
    return h('button', { type: 'button', class: 'ring-label', style: `--lx:${Math.cos(ang)};--ly:${Math.sin(ang)}`, onclick: () => choose(a) }, a.x.t.name, h('sup', {}, String(a.x.stops.length).padStart(2, '0')));
  });
  const centre = h('div', { class: 'ring-centre', 'aria-live': 'polite' }, h('p', { class: 'ring-hello' }, 'Where you have been'));
  const stage = h('div', { class: 'ring-stage' }, h('div', { class: 'ring-tilt' }, ring), centre, ...labels);
  const panel = h('section', { class: 'ring-panel', hidden: true, 'aria-live': 'polite' });
  const main = h('main', { class: 'start ring-page' },
    h('div', { class: 'home-hills', 'aria-hidden': 'true', style: `background-image:${svgUrl(landingHillsSVG('fresh'))}` }),
    h('p', { class: 'landing-label ring-top' }, 'Hither · your trips'),
    stage, panel,
    h('nav', { class: 'ring-foot' }, h('button', { type: 'button', class: 'link', onclick: () => go('/new') }, 'Start a trip')));
  setScreen(root, main, 'Your trips');

  // each trip's name sits just outside its arc, where the ring actually is on the screen (measured, so it holds at any size)
  const place = () => {
    // the ring's outline on screen (all its cards), then each name just outside it, in the direction of its arc
    const box = stage.getBoundingClientRect(), rs = cards.map((c) => c.getBoundingClientRect());
    const L = Math.min(...rs.map((r) => r.left)), R = Math.max(...rs.map((r) => r.right)), T = Math.min(...rs.map((r) => r.top)), B = Math.max(...rs.map((r) => r.bottom));
    const cx = (L + R) / 2, cy = (T + B) / 2, rx = (R - L) / 2, ry = (B - T) / 2;
    labels.forEach((lab, i) => {
      const mine = cards.filter((c) => c._arc === arcs[i]); if (!mine.length) return;
      const r = mine[Math.floor(mine.length / 2)].getBoundingClientRect();
      let ex = (r.left + r.width / 2 - cx) / rx, ey = (r.top + r.height / 2 - cy) / ry; const d = Math.hypot(ex, ey) || 1; ex /= d; ey /= d;
      const w = lab.offsetWidth, hh = lab.offsetHeight;
      lab.style.left = `${cx + ex * (rx + 16 + w / 2) - box.left}px`; lab.style.top = `${cy + ey * (ry + 14 + hh / 2) - box.top}px`;
    });
  };
  // measured after the layout settles: on load, and whenever the stage changes size
  let pending = 0; const later = () => { cancelAnimationFrame(pending); pending = requestAnimationFrame(() => requestAnimationFrame(place)); };
  later(); const ro = new ResizeObserver(later); ro.observe(stage); onLeave(() => ro.disconnect());
  let paused = false; ring.style.setProperty('--spin', 0);   // the ring stands still; its names stay beside their arcs

  const show = (item, arc) => { centre.replaceChildren(h('p', { class: 'ring-title' }, item.place), h('span', { class: 'ring-pic', style: `background-image:${item.url}` }), h('p', { class: 'ring-trip' }, arc.x.t.name)); };
  const rest = () => centre.replaceChildren(h('p', { class: 'ring-hello' }, 'Where you have been'));
  ring.addEventListener('pointerover', (e) => { const c = e.target.closest('.ring-card'); if (!c || main.classList.contains('close')) return; paused = true; show(c._item, c._arc); c.classList.add('lit'); });
  ring.addEventListener('pointerout', (e) => { const c = e.target.closest('.ring-card'); if (!c) return; c.classList.remove('lit'); if (!main.classList.contains('close')) { paused = false; rest(); } });
  ring.addEventListener('focusin', (e) => { const c = e.target.closest('.ring-card'); if (c && !main.classList.contains('close')) show(c._item, c._arc); });
  ring.addEventListener('click', (e) => { const c = e.target.closest('.ring-card'); if (c) choose(c._arc, c._k % c._arc.x.stops.length); });

  // ---- close: the ring swings in, the trip's postcards stack on the right, its name and stop on the left ----
  let chosen = null, step = 0;
  function choose(arc, k = 0) {
    chosen = arc; step = k; paused = true;
    // turn the ring so the trip's arc runs from the front to the right side, then come in close
    ring.style.setProperty('--spin', 0.25 - arc.from - 0.02);
    cards.forEach((c) => c.classList.toggle('dim', c._arc !== arc));
    main.classList.add('close'); rest(); panel.hidden = false; paint();
    panel.querySelector('.ring-open')?.focus({ focusVisible: false });   // ready for Enter, without a ring drawn after a click
  }
  function paint() {
    const x = chosen.x, s = x.stops[step];
    panel.replaceChildren(
      h('p', { class: 'ring-kicker' }, h('span', {}, x.t.name), ' · ', h('span', {}, when(x))),
      h('h2', {}, s.place),
      h('span', { class: 'ring-panel-pic', style: `background-image:${s.url}` }),
      h('p', { class: 'ring-count' }, `No. ${String(step + 1).padStart(2, '0')} of ${String(x.stops.length).padStart(2, '0')}`),
      h('div', { class: 'ring-acts' },
        h('button', { type: 'button', class: 'link ring-open', onclick: () => enter(x) }, 'Open trip +'),
        h('button', { type: 'button', class: 'link', onclick: back }, 'Back to all trips')));
    if (!reduced()) panel.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'ease-out' });
  }
  function back() { chosen = null; main.classList.remove('close'); cards.forEach((c) => c.classList.remove('dim')); panel.hidden = true; paused = false; rest(); }
  function enter(x) {
    rememberTrip(x.t.id);
    try { sessionStorage.removeItem(`hither-landed-${x.t.id}`); } catch { /* private mode */ }
    if (reduced()) return go(`/trip/${encodeURIComponent(x.t.id)}`);
    main.classList.add('leaving');
    setTimeout(() => go(`/trip/${encodeURIComponent(x.t.id)}`), 520);
  }
  const wheel = (e) => { const n = chosen.x.stops.length; if (Math.abs(e.deltaY) < 8) return; const d = e.deltaY > 0 ? 1 : -1; const next = Math.min(n - 1, Math.max(0, step + d)); if (next !== step) { step = next; paint(); } };
  let wheelLock = 0;
  main.addEventListener('wheel', (e) => { if (!chosen) return; e.preventDefault(); const now = performance.now(); if (now - wheelLock < 420) return; wheelLock = now; wheel(e); }, { passive: false });
  const key = (e) => {
    if (!chosen) return;
    if (e.key === 'Escape') back();
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { step = Math.min(chosen.x.stops.length - 1, step + 1); paint(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { step = Math.max(0, step - 1); paint(); }
  };
  addEventListener('keydown', key); onLeave(() => removeEventListener('keydown', key));
}
