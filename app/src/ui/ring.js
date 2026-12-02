// A second test of the trips page (#/ring), after the student's reference (a ring of project images, seconds 3-20):
// every trip's postcards stand edge-on around a paper oval seen from above, each trip on its own arc with its name
// beside it. Hovering a postcard shows it in the middle of the ring with its place and trip. Choosing one swings the
// ring in close: that trip's postcards stack deep in perspective on the right, its name, place and picture on the
// left with "Open trip"; scrolling steps through its stops. Escape goes back to the ring. #/trips is unchanged.
import * as db from '../store/db.js';
import { momentsFromFragments } from '../model/moments.js';
import { momentName } from '../model/book.js';
import { h, setScreen, go, blobUrl, onLeaveShown } from './dom.js';
import { svgUrl, landingHillsSVG, landscapeSVG, seedOf } from './paint.js';
import { rememberTrip, confirmRemove } from './app.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SLOTS = 64;   // cards around the whole ring
const STILL = /\|v(9|10|11|12|13|14|15|16|17|18|19)$/;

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
    stops.forEach((st, i) => { st.stop = i; });
    const used = new Set(moments.map((m) => { const r = records.get(m.id); return r?.thumb && STILL.test(r.thumbKey || '') ? null : m.fragments.find((f) => f.type === 'image' && f.file)?.id; }).filter(Boolean));
    const photos = fragments.filter((f) => f.type === 'image' && f.file && !used.has(f.id)).map((f) => { const i = moments.findIndex((m) => m.fragments.includes(f)); return { place: momentName(moments[i] || { fragments: [f] }), url: `url('${blobUrl(f.file)}')`, stop: Math.max(0, i) }; });
    // each picture once (no repeats): the postcards, then the photos taken there
    const count = stops.length, about = { moments: moments.length, fragments: fragments.length };
    if (!stops.length) stops.push({ place: 'No postcards yet', url: svgUrl(landscapeSVG(seedOf(t.id), 'fresh')), stop: 0, blank: true });   // a trip not started: one plain card
    return { t, count, about, first: times.length ? Math.min(...times) : null, last: times.length ? Math.max(...times) : null, stops, fill: [...stops, ...photos] };
  }))).sort((a, b) => (a.first ?? Infinity) - (b.first ?? Infinity) || String(a.t.createdAt).localeCompare(String(b.t.createdAt)));   // around the ring in the order you went; new trips last

  const when = (x) => x.first ? new Date(x.first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'not started yet';
  // each trip's share of the ring: by how many stops it has, never less than a sixth
  // one unbroken ring: every picture evenly spaced around it, the trips one after another in the order you went
  const total = info.reduce((s, x) => s + x.fill.length, 0) || 1;
  let at = 0.75;
  const arcs = info.map((x) => { const share = x.fill.length / total; const a = { x, from: at, to: at + share }; at += share; return a; });
  // fewer pictures, larger cards (up to half as large again), so a small collection still makes a full ring
  const count = info.reduce((s, x) => s + x.fill.length, 0);
  const grow = 1;   // the ring is filled by echoes, so cards keep their size
  void count;

  const ring = h('div', { class: 'ring' });
  const cards = [];
  arcs.forEach((arc) => {
    // a dense ring, as in the reference: a trip's own pictures first, then echoes of them to fill its part of the ring
    const own = arc.x.fill.length, n = Math.max(own, Math.round((arc.to - arc.from) * SLOTS));
    for (let k = 0; k < n; k++) {
      const u = arc.from + ((k + 0.5) / n) * (arc.to - arc.from), item = arc.x.fill[k % own];
      // how squarely the card faces the viewer (edge-on at the back and front of the ring): faded, and not a target
      const face = Math.abs(Math.cos(u * Math.PI * 2)), vis = Math.min(1, Math.max(0.12, (face - 0.12) / 0.4));
      const c = h('button', { type: 'button', class: 'ring-card', tabindex: k < arc.x.stops.length ? '0' : '-1', 'aria-label': `${item.place}, ${arc.x.t.name}`, style: `--u:${u};--vis:${vis.toFixed(2)};background-image:${item.url}` });
      if (vis < 0.35) c.classList.add('edge');
      if (k >= own) { c.classList.add('echo'); c.tabIndex = -1; c.setAttribute('aria-hidden', 'true'); }
      c._arc = arc; c._item = item; c._k = k % own; c._u = u;
      cards.push(c); ring.append(c);
    }
  });
  const labels = arcs.map((a) => {
    const u = (a.from + a.to) / 2, ang = u * Math.PI * 2;
    return h('button', { type: 'button', class: 'ring-label', style: `--lx:${Math.cos(ang)};--ly:${Math.sin(ang)}`, onclick: () => choose(a) }, a.x.t.name, h('sup', {}, String(a.x.count).padStart(2, '0')));
  });
  const leaders = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); leaders.setAttribute('class', 'ring-leaders'); leaders.setAttribute('aria-hidden', 'true');
  labels.forEach((lab) => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); leaders.append(l); lab._line = l; });
  const TOUCH = matchMedia('(hover: none)').matches;
  const hint = () => h('p', { class: 'ring-hint' }, TOUCH ? 'Tap a postcard to look, again to open' : 'Point at a postcard to look, click to open');
  const centre = h('div', { class: 'ring-centre', 'aria-live': 'polite' }, h('p', { class: 'ring-hello' }, 'Where you have been'), hint());
  const stage = h('div', { class: 'ring-stage' }, h('div', { class: 'ring-tilt' }, ring), leaders, centre, ...labels);
  stage.style.setProperty('--grow', grow.toFixed(2));
  const panel = h('section', { class: 'ring-panel', hidden: true, 'aria-live': 'polite' });
  const main = h('main', { class: 'start ring-page' },
    h('div', { class: 'home-hills', 'aria-hidden': 'true', style: `background-image:${svgUrl(landingHillsSVG('fresh'))}` }),
    h('p', { class: 'landing-label ring-top' }, 'Hither · your trips'),
    stage, panel,
    h('nav', { class: 'ring-foot' }, h('button', { type: 'button', class: 'landing-enter ring-start', onclick: () => go('/new') }, 'Start a trip')));
  setScreen(root, main, 'Your trips');
  // the trips page is one screen: it never scrolls (the wheel steps through stops instead)
  document.documentElement.classList.add('no-scroll'); scrollTo(0, 0); onLeaveShown(() => document.documentElement.classList.remove('no-scroll'));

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
      // where the arc meets the ring's outline; the name goes beside the ring (left or right of its outer edge, at
      // that height) or, near the top and bottom, above or below it; never over the cards
      const px = cx + ex * rx, py = cy + ey * ry, side = Math.abs(ex) > 0.3;
      let lx = side ? px + Math.sign(ex) * (Math.max(28, (ex > 0 ? R - px : px - L) + 18) + w / 2) : px, ly = side ? py : (ey > 0 ? B + 14 + hh / 2 : T - 14 - hh / 2), moved = false;
      if (side && (lx - w / 2 < 12 || lx + w / 2 > innerWidth - 12)) { moved = true; lx = px; ly = ey > 0 ? B + 14 + hh / 2 : T - 14 - hh / 2; }   // no room beside: above or below
      lx = Math.min(innerWidth - w / 2 - 12, Math.max(w / 2 + 12, lx));
      lab.style.left = `${lx - box.left}px`; lab.style.top = `${ly - box.top}px`;
      // a thin line from the ring to its name, when the name is beside it
      const ax = px + ex * 6, ay = py, bx = lx - Math.sign(ex) * (w / 2 + 6), by = ly; moved = moved || !side;
      lab._line.style.display = moved ? 'none' : ''; lab._line.setAttribute('x1', ax - box.left); lab._line.setAttribute('y1', ay - box.top); lab._line.setAttribute('x2', bx - box.left); lab._line.setAttribute('y2', by - box.top);
    });
  };
  const unclash = () => {
    const rs = labels.map((l) => l.getBoundingClientRect());
    for (let i = 0; i < labels.length; i++) for (let j = 0; j < i; j++) {
      const A = rs[i], Bx = rs[j];
      if (A.left < Bx.right + 8 && Bx.left < A.right + 8 && A.top < Bx.bottom && Bx.top < A.bottom) {
        const up = A.top < innerHeight / 2 ? -1 : 1, dy = up < 0 ? A.bottom - Bx.top + 6 : Bx.bottom - A.top + 6;
        labels[i].style.top = `${parseFloat(labels[i].style.top) + (up < 0 ? -dy : dy)}px`; labels[i]._line.style.display = 'none'; rs[i] = labels[i].getBoundingClientRect();
      }
    }
  };
  // measured after the layout settles: on load, and whenever the stage changes size
  let pending = 0; const later = () => { cancelAnimationFrame(pending); pending = requestAnimationFrame(() => requestAnimationFrame(() => { place(); unclash(); })); };
  later(); const ro = new ResizeObserver(later); ro.observe(stage); onLeaveShown(() => ro.disconnect());
  let paused = false; ring.style.setProperty('--spin', 0);   // the ring stands still; its names stay beside their arcs

  const show = (item, arc) => { centre.replaceChildren(h('p', { class: 'ring-title' }, item.place), h('span', { class: 'ring-pic', style: `background-image:${item.url}` }), h('p', { class: 'ring-trip' }, arc.x.t.name, TOUCH ? ' · tap again to open' : '')); };
  const rest = () => centre.replaceChildren(h('p', { class: 'ring-hello' }, 'Where you have been'), hint());
  ring.addEventListener('pointerover', (e) => { const c = e.target.closest('.ring-card'); if (!c || main.classList.contains('close')) return; paused = true; show(c._item, c._arc); c.classList.add('lit'); });
  ring.addEventListener('pointerout', (e) => { const c = e.target.closest('.ring-card'); if (!c) return; c.classList.remove('lit'); if (!main.classList.contains('close')) { paused = false; rest(); } });
  ring.addEventListener('focusin', (e) => { const c = e.target.closest('.ring-card'); if (c && !main.classList.contains('close')) show(c._item, c._arc); });
  let looked = null;
  ring.addEventListener('click', (e) => {
    const c = e.target.closest('.ring-card'); if (!c || main.classList.contains('close')) return;
    const touch = TOUCH || e.pointerType === 'touch';
    if (touch && looked !== c) { cards.forEach((k) => k.classList.remove('lit')); looked = c; c.classList.add('lit'); show(c._item, c._arc); return; }   // first tap: look
    looked = null; choose(c._arc, c._item.stop ?? 0);
  });

  // ---- close: the ring swings in, the trip's postcards stack on the right, its name and stop on the left ----
  let chosen = null, step = 0;
  // the stop in focus is the card at the front of the stack: the ring turns to bring it there, and the panel's
  // picture and name slide over to it in the same direction
  const FRONT = 0.23;
  const stopCard = (arc, k) => cards.find((c) => c._arc === arc && c._k === k);
  function choose(arc, k = 0) {
    chosen = arc; step = k; paused = true;
    cards.forEach((c) => c.classList.toggle('dim', c._arc !== arc));
    main.classList.add('close'); rest(); panel.hidden = false;
    const x = arc.x;
    panel.replaceChildren(
      h('p', { class: 'ring-kicker' }, h('span', {}, x.t.name), ' · ', h('span', {}, when(x))),
      h('div', { class: 'ring-title-box' }),
      h('div', { class: 'ring-pic-box' }),
      h('p', { class: 'ring-count' }),
      h('div', { class: 'ring-acts' },
        h('button', { type: 'button', class: 'ring-btn ring-open', onclick: () => enter(x) }, 'Open trip'),
        h('button', { type: 'button', class: 'link', onclick: back }, 'Back to all trips')),
      h('div', { class: 'ring-manage' },
        h('button', { type: 'button', class: 'link', onclick: () => rename(arc) }, 'Rename'),
        h('span', { 'aria-hidden': 'true' }, '·'),
        h('button', { type: 'button', class: 'link', onclick: () => confirmRemove(root, x.t, x.about, null, () => dispatchEvent(new HashChangeEvent('hashchange'))) }, 'Remove trip')));
    if (!reduced()) panel.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'ease-out' });
    show_(0);
    panel.querySelector('.ring-open')?.focus({ focusVisible: false });   // ready for Enter, without a ring drawn after a click
  }
  function show_(dir) {
    const x = chosen.x, s = x.stops[step], c = stopCard(chosen, step);
    ring.style.setProperty('--spin', FRONT - (c ? c._u : chosen.from));
    cards.forEach((k) => k.classList.toggle('focus', k === c));
    panel.querySelector('.ring-count').textContent = `No. ${String(step + 1).padStart(2, '0')} of ${String(x.stops.length).padStart(2, '0')}`;
    const swap = (box, el, dist) => {
      const old = [...box.children];
      box.append(el);
      if (reduced() || !dir) { old.forEach((o) => o.remove()); return; }
      const ease = 'cubic-bezier(.3,.7,.2,1)';
      old.forEach((o) => o.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate(${-dir * dist * .6}px, ${-dir * dist * .25}px) rotate(${-dir * 2}deg)` }], { duration: 520, easing: ease, fill: 'forwards' }).onfinish = () => o.remove());
      el.animate([{ opacity: 0, transform: `translate(${dir * dist}px, ${dir * dist * .35}px) rotate(${dir * 3}deg) scale(.94)` }, { opacity: 1, transform: 'none' }], { duration: 640, easing: ease });
    };
    swap(panel.querySelector('.ring-title-box'), h('h2', {}, s.place), 40);
    swap(panel.querySelector('.ring-pic-box'), h('span', { class: 'ring-panel-pic', style: `background-image:${s.url}` }), 120);
  }
  // rename: the trip's name in the panel becomes a field in place (dashed underline, as on the stacks page)
  function rename(arc) {
    const kick = panel.querySelector('.ring-kicker span'); if (!kick || panel.querySelector('.ring-rename')) return;
    const t = arc.x.t, input = h('input', { type: 'text', class: 'ring-rename', value: t.name, maxlength: '80', autocomplete: 'off', 'aria-label': `New name for ${t.name}` });
    let finished = false;
    const done = async (save) => {
      if (finished) return; finished = true;   // Enter, then the field losing focus: saved once
      const v = input.value.trim();
      if (save && v && v !== t.name) { try { await db.putTrip({ ...((await db.getTrip(t.id)) || t), name: v }); t.name = v; } catch (x) { console.error(x); } }
      kick.textContent = t.name; input.replaceWith(kick);
      const lab = labels[arcs.indexOf(arc)]; if (lab) { lab.firstChild.textContent = t.name; }
      cards.filter((c) => c._arc === arc).forEach((c) => c.setAttribute('aria-label', `${c._item.place}, ${t.name}`));
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done(true); } if (e.key === 'Escape') { e.stopPropagation(); done(false); } });
    input.addEventListener('blur', () => { if (input.isConnected) done(true); });
    kick.replaceWith(input); input.focus(); input.select();
  }
  const goStep = (d) => { if (!chosen) return; const next = Math.min(chosen.x.stops.length - 1, Math.max(0, step + d)); if (next === step) return; step = next; show_(d); };
  function back() { chosen = null; main.classList.remove('close'); cards.forEach((c) => c.classList.remove('dim')); panel.hidden = true; paused = false; rest(); }
  function enter(x) {
    rememberTrip(x.t.id);
    try { sessionStorage.removeItem(`hither-landed-${x.t.id}`); } catch { /* private mode */ }
    if (reduced()) return go(`/trip/${encodeURIComponent(x.t.id)}`);
    main.classList.add('leaving');
    setTimeout(() => go(`/trip/${encodeURIComponent(x.t.id)}`), 520);
  }
  let acc = 0, lockUntil = 0;
  main.addEventListener('wheel', (e) => {
    if (!chosen) return; e.preventDefault();
    const now = performance.now(); if (now < lockUntil) { acc = 0; return; }
    acc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(acc) > 60) { goStep(acc > 0 ? 1 : -1); acc = 0; lockUntil = now + 480; }
  }, { passive: false });
  // dragging over the stack (mouse, pen or finger) steps the same way: every 70 px of drag is one stop, up or left
  // for the next; the stack follows the hand while it moves
  let drag = null, dragged = false;
  main.addEventListener('pointerdown', (e) => {
    if (!chosen || e.button > 0 || e.target.closest('.ring-panel, .ring-foot')) return;   // a drag may start on the stack's own cards
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; dragged = false;
    main.setPointerCapture?.(e.pointerId); main.classList.add('dragging');
  });
  main.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = drag.x - e.clientX, dy = drag.y - e.clientY, d = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
    if (Math.abs(d) >= 70) { goStep(d > 0 ? 1 : -1); drag.x = e.clientX; drag.y = e.clientY; dragged = true; }
  });
  const endDrag = (e) => { if (!drag || e.pointerId !== drag.id) return; drag = null; main.classList.remove('dragging'); };
  main.addEventListener('pointerup', endDrag); main.addEventListener('pointercancel', endDrag);
  main.addEventListener('click', (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);   // a drag is not a click
  const key = (e) => {
    if (!chosen || e.target.closest?.('input')) return;
    if (e.key === 'Escape') back();
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); goStep(1); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); goStep(-1); }
  };
  addEventListener('keydown', key); onLeaveShown(() => removeEventListener('keydown', key));
}
