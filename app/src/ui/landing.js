// The landing (ticket 16), from the prototype's intro(): the trip's pictures drift around its title at different
// depths; "Enter the trip" or scrolling settles them, one Moment after another, into a winding route, then the
// landing fades to the home route. Scrolling during it speeds it up (up to 8x). Plays once per visit per trip.
import { h } from './dom.js';
import { svgUrl, landingHillsSVG } from './paint.js';

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const seen = (id) => { try { return sessionStorage.getItem(`hither-landed-${id}`) === '1'; } catch { return false; } };
const mark = (id) => { try { sessionStorage.setItem(`hither-landed-${id}`, '1'); } catch { /* private mode: plays again next time */ } };

/**
 * @param {object} trip
 * @param {{art: string, place: string}[]} stops one per Moment: a CSS background-image value and the place name
 * @param {string} subtitle e.g. "7 moments, 5 days"
 */
export function playLanding(trip, stops, subtitle, mood = 'calm', month = '') {
  if (!stops.length || seen(trip.id)) return;
  mark(trip.id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = innerWidth, H = innerHeight, cx = W / 2, cy = H / 2, portrait = H > W, tiles = [];
  const enter = h('button', { type: 'button', class: 'landing-enter', id: 'landing-enter' }, 'Enter the trip');
  // as in the journal prototype: "Japan, October" with the month in italic, then "Seven memories, five days"
  const words = (text) => text.replace(/\d+/g, (d) => NUMBERS[+d] ?? d).replace(/^./, (c) => c.toUpperCase());
  const title = h('div', { class: 'landing-title' },
    h('span', { class: 'landing-label' }, 'Hither \u00b7 a trip'),
    h('h1', {}, trip.name, month ? [', ', h('em', {}, month)] : null),
    h('p', {}, words(subtitle)),
    enter);
  const box = h('div', { class: 'landing', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${trip.name}, opening` },
    h('div', { class: 'landing-hills', 'aria-hidden': 'true', style: `background-image:${svgUrl(landingHillsSVG(mood))}` }),
    title, h('div', { class: 'landing-grain', 'aria-hidden': 'true' }));
  document.body.append(box);

  const clearRX = Math.min(W * 0.46, 300), clearRY = Math.min(H * 0.17, 150), per = portrait ? 4 : 5;
  stops.forEach((s, mi) => {
    for (let k = 0; k < per; k++) {
      const d = Math.random(), w = Math.round(34 + d * d * 110), ar = [0.75, 1, 1.33, 1.5][(mi + k) % 4];
      const t = h('div', { class: `landing-tile${d < 0.3 ? ' far' : d > 0.86 ? ' near' : ''}`, 'data-m': mi, style: `width:${w}px;height:${Math.round(w / ar)}px;background-image:${s.art};z-index:${Math.round(d * 100)};opacity:${d < 0.3 ? 0.72 : 1}` });
      box.append(t);
      let x, y; do { x = Math.random() * W; y = Math.random() * H; } while (((x - cx) / clearRX) ** 2 + ((y - cy) / clearRY) ** 2 < 1.3);
      const sp = 0.08 + d * 0.32, ang = Math.random() * Math.PI * 2;
      tiles.push({ t, w, h: w / ar, mi, k, d, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp * 0.7, ph: Math.random() * 6, rot: (Math.random() - 0.5) * 8 });
    }
  });
  const place = (o) => { o.t.style.transform = `translate3d(${(o.x - o.w / 2).toFixed(1)}px, ${(o.y - o.h / 2).toFixed(1)}px, 0) rotate(${o.rot.toFixed(1)}deg)`; };
  let raf, running = true, last = performance.now(), time = 0;
  const drift = (now) => {
    if (!running) return;
    const dt = Math.min(48, now - last) / 16.7; last = now; time += dt;
    for (const o of tiles) {
      o.x += (o.vx + Math.sin(time / 140 + o.ph) * 0.06) * dt; o.y += (o.vy + Math.cos(time / 170 + o.ph) * 0.05) * dt;
      const ex = (o.x - cx) / clearRX, ey = (o.y - cy) / clearRY, e = ex * ex + ey * ey;
      if (e < 1.25) { const push = (1.25 - e) * 0.9 * dt; o.x += ex * push * 6; o.y += ey * push * 6; }
      const m = 80; if (o.x < -m) o.x = W + m; if (o.x > W + m) o.x = -m; if (o.y < -m) o.y = H + m; if (o.y > H + m) o.y = -m;
      place(o);
    }
    raf = requestAnimationFrame(drift);
  };
  tiles.forEach(place);
  if (!reduced) raf = requestAnimationFrame(drift);

  // no page scroll underneath; scrolling on the title starts the journey
  let pushed = 0;
  const hold = (e) => { e.preventDefault(); pushed += e.type === 'wheel' ? Math.abs(e.deltaY) : 30; if (pushed > 60 && !enter.disabled) assemble(); };
  const keys = (e) => { if (e.key === 'Escape') assemble(); };
  document.documentElement.style.overflow = 'hidden';
  addEventListener('wheel', hold, { passive: false }); addEventListener('touchmove', hold, { passive: false }); addEventListener('keydown', keys);

  const route = (u) => portrait
    ? [W * (0.5 + 0.34 * Math.sin(u * Math.PI * 2.6 - 0.7)), H * (0.14 + 0.74 * u)]
    : [W * (0.08 + 0.84 * u), H * (0.52 + 0.27 * Math.sin(u * Math.PI * 2.3 + 0.5))];
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  line.setAttribute('class', 'landing-line'); line.setAttribute('viewBox', `0 0 ${W} ${H}`); line.setAttribute('aria-hidden', 'true');
  const pts = Array.from({ length: 80 }, (_, i) => route(i / 79));
  line.innerHTML = `<path d="M${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' L')}" fill="none" stroke="#9f9078" stroke-width="1.2" stroke-dasharray="3 6"/>`;

  function assemble() {
    if (enter.disabled) return;
    running = false; cancelAnimationFrame(raf);
    removeEventListener('wheel', hold); removeEventListener('touchmove', hold);
    enter.disabled = true; title.style.opacity = '0';
    box.prepend(line);
    const anims = [], n = tiles.length, step = reduced ? 0 : Math.min(140, 3600 / n);
    // the route wipes in along its main direction (composited), not redrawn every frame
    anims.push(line.animate([{ clipPath: portrait ? 'inset(0 0 100% 0)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: reduced ? 1 : step * n + 600, easing: 'linear', fill: 'forwards' }));
    const order = tiles.slice().sort((a, b) => a.mi - b.mi || a.k - b.k);
    order.forEach((o, i) => {
      const u = (o.mi + 0.5) / stops.length, [sx, sy] = route(u), fan = o.k - (per - 1) / 2;
      const ahead = route(Math.min(1, u + 0.02)), ang = Math.atan2(ahead[1] - sy, ahead[0] - sx);
      const tx = sx + Math.cos(ang) * fan * 26 - Math.sin(ang) * fan * 6, ty = sy + Math.sin(ang) * fan * 26 + Math.cos(ang) * fan * 6;
      const sc = (portrait ? 58 : 66) / o.w;
      o.t.style.zIndex = String(200 + i);
      const f0 = o.t.classList.contains('near') ? 'blur(2.4px)' : o.t.classList.contains('far') ? 'blur(2.8px)' : 'blur(0px)';
      anims.push(o.t.animate([
        { transform: o.t.style.transform, filter: f0, opacity: o.t.style.opacity || 1 },
        { transform: `translate3d(${(tx - o.w / 2).toFixed(1)}px, ${(ty - o.h / 2).toFixed(1)}px, 0) scale(${sc.toFixed(3)}) rotate(${(fan * 5).toFixed(1)}deg)`, filter: 'blur(0px)', opacity: 1 },
      ], { duration: reduced ? 1 : 950, delay: i * step, easing: 'cubic-bezier(.34,1.25,.5,1)', fill: 'forwards' }));
      if (o.k === 0) {
        const lab = h('span', { class: 'landing-stop', style: `left:${sx}px;top:${sy + (portrait ? 0 : 66)}px` }, stops[o.mi].place);
        const below = portrait ? (Math.sin(u * Math.PI * 2.6 - 0.7) > 0 ? -1 : 1) : 1;
        lab.style.transform = portrait ? `translate(${below > 0 ? '78px' : 'calc(-100% - 78px)'}, -50%)` : 'translateX(-50%)';
        box.append(lab);
        anims.push(lab.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced ? 1 : 600, delay: reduced ? 0 : i * step + 650, fill: 'forwards' }));
      }
    });
    const done = reduced ? 0 : step * n + 1100;
    const out = box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduced ? 1 : 800, delay: done + (reduced ? 300 : 1600), fill: 'forwards' });
    anims.push(out);
    out.onfinish = finish;
    // scrolling fast-forwards the settling, applied at most once per frame; it eases back when scrolling stops
    let rate = 1, applied = 1, queued = 0, calm = null, lastY = null;
    const setRate = (r) => { rate = r; if (queued) return; queued = requestAnimationFrame(() => { queued = 0; if (Math.abs(rate - applied) < 0.05) return; applied = rate; anims.forEach((a) => { try { a.updatePlaybackRate(rate); } catch { a.playbackRate = rate; } }); }); };
    function boost(e) {
      e.preventDefault();
      const dy = e.type === 'wheel' ? Math.abs(e.deltaY) : (() => { const y = e.touches[0].clientY, d = lastY == null ? 0 : Math.abs(y - lastY); lastY = y; return d * 2; })();
      setRate(Math.min(8, rate + 0.15 + dy / 120));
      clearTimeout(calm); calm = setTimeout(function ease() { if (rate <= 1.05) { setRate(1); lastY = null; return; } setRate(1 + (rate - 1) * 0.7); calm = setTimeout(ease, 60); }, 220);
    }
    addEventListener('wheel', boost, { passive: false }); addEventListener('touchmove', boost, { passive: false });
    box._boost = boost;
  }
  function finish() {
    removeEventListener('wheel', box._boost); removeEventListener('touchmove', box._boost); removeEventListener('keydown', keys);
    document.documentElement.style.overflow = '';
    box.remove();
    document.getElementById('record')?.focus({ preventScroll: true });
  }
  enter.addEventListener('click', assemble);
  enter.focus();
  return { assemble, finish };
}
