// A test of another trips page (#/shelf), after a reference the student chose (a shelf of editions, seconds 3-20):
// each trip stands as a stack of its postcards on a paper ledge, with a small index of trips along the bottom.
// Hovering a stack lifts it; choosing one brings its top postcard forward over the hazed shelf, with the trip's name,
// days and places beside it; the postcard turns over to its back (a stamp, a postmark, the stops); Open grows it to
// the page and the trip's own landing plays. The current trips page (#/trips) is unchanged.
import * as db from '../store/db.js';
import { momentsFromFragments } from '../model/moments.js';
import { momentName } from '../model/book.js';
import { h, setScreen, go, blobUrl, onLeaveShown } from './dom.js';
import { svgUrl, landingHillsSVG, landscapeSVG, seedOf } from './paint.js';
import { rememberTrip } from './app.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const STILL = /\|v(9|10|11|12|13|14|15|16|17|18|19)$/;
const month = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
const days = (a, b) => {
  const A = new Date(a), B = new Date(b), same = A.toDateString() === B.toDateString();
  const m = (d) => d.toLocaleDateString(undefined, { month: 'long' });
  if (same) return `${m(A)} ${A.getDate()}, ${A.getFullYear()}`;
  return A.getMonth() === B.getMonth() ? `${m(A)} ${A.getDate()}–${B.getDate()}, ${B.getFullYear()}` : `${m(A)} ${A.getDate()} – ${m(B)} ${B.getDate()}, ${B.getFullYear()}`;
};
// cut at a whole word, with an ellipsis
const clip = (t, n) => (t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '')}…`);
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

export async function renderShelf(root) {
  const trips = await db.listTrips();
  const info = await Promise.all(trips.map(async (t) => {
    const fragments = await db.listFragments(t.id);
    const moments = momentsFromFragments(fragments);
    const records = new Map((await db.listMoments(t.id)).map((m) => [m.id, m]));
    const times = fragments.map((f) => Date.parse(f.time)).filter(Number.isFinite);
    const pics = moments.map((m) => { const r = records.get(m.id); return (r?.thumb && STILL.test(r.thumbKey || '') ? r.thumb : null) || m.fragments.find((f) => f.type === 'image' && f.file)?.file; });
    const words = fragments.find((f) => f.type === 'reflection' || f.type === 'quote');
    return { t, first: times.length ? Math.min(...times) : null, last: times.length ? Math.max(...times) : null, places: moments.map(momentName), pics, words };
  }));
  info.sort((a, b) => (b.first ?? Infinity) - (a.first ?? Infinity));   // newest first, as on the trips page

  const art = (x, k) => x.pics[k] ? `url('${blobUrl(x.pics[k])}')` : svgUrl(landscapeSVG(seedOf(x.t.id) + k, ['fresh', 'calm', 'warm'][k % 3]));
  const PER = innerWidth < 700 ? 2 : 4;
  const rows = []; for (let i = 0; i < Math.max(1, info.length); i += PER) rows.push(info.slice(i, i + PER));

  const stackOf = (x) => {
    const n = Math.min(3, Math.max(1, x.pics.filter(Boolean).length));
    return h('button', { type: 'button', class: 'shelf-stack', 'aria-label': `${x.t.name}${x.first ? `, ${month(x.first)}` : ''}. ${x.places.length} ${x.places.length === 1 ? 'postcard' : 'postcards'}`, onclick: (e) => choose(x, e.currentTarget) },
      ...Array.from({ length: n }, (_, k) => h('span', { class: 'shelf-card', style: `--k:${k};--n:${n};background-image:${art(x, x.pics.length - n + k >= 0 ? x.pics.length - n + k : k)}` })));
  };
  const main = h('main', { class: 'start shelf-page' },
    h('div', { class: 'home-hills', 'aria-hidden': 'true', style: `background-image:${svgUrl(landingHillsSVG('fresh'))}` }),
    h('p', { class: 'landing-label shelf-label' }, 'Hither · your trips'),
    h('div', { class: 'shelves' }, rows.map((row) => h('div', { class: 'shelf-row' },
      h('div', { class: 'shelf-items' }, row.map(stackOf), row.length < PER && row === rows[rows.length - 1] ? h('button', { type: 'button', class: 'shelf-new', onclick: () => go('/new') }, 'a new trip') : null),
      h('div', { class: 'shelf-ledge', 'aria-hidden': 'true' })))),
    // the index of trips along the bottom, like the reference: when, then the name
    h('nav', { class: 'shelf-index', 'aria-label': 'All trips' }, info.map((x) => h('button', { type: 'button', class: 'shelf-index-item', onclick: () => choose(x, main.querySelectorAll('.shelf-stack')[info.indexOf(x)]) },
      h('span', {}, x.first ? month(x.first) : 'not started'), h('b', {}, x.t.name)))),
  );
  setScreen(root, main, 'Your trips');

  // ---- a trip chosen: its top postcard comes forward ----
  let open = null;
  function choose(x, from) {
    if (open) return;
    const top = from.querySelector('.shelf-card:last-child'), a = top.getBoundingClientRect();
    const veil = h('div', { class: 'shelf-veil' });
    const stops = x.places.slice(0, 7);
    const back = h('div', { class: 'shelf-face shelf-back', 'aria-hidden': 'true' },
      h('div', { class: 'pc-left' }, h('p', { class: 'pc-words' }, x.words ? clip(x.words.type === 'quote' ? `“${x.words.text}”` : x.words.text, 170) : `${x.t.name}, kept.`)),
      h('div', { class: 'pc-right' },
        h('span', { class: 'pc-stamp', style: `background-image:${art(x, 0)}` }),
        h('span', { class: 'pc-postmark' }, h('b', {}, x.t.name.toUpperCase().slice(0, 14)), x.first ? month(x.first).toUpperCase() : ''),
        h('ol', { class: 'pc-stops' }, stops.map((p) => h('li', {}, p)))));
    const front = h('div', { class: 'shelf-face shelf-front', style: `background-image:${top.style.backgroundImage}` });
    const card = h('div', { class: 'shelf-hero' }, h('div', { class: 'shelf-flip' }, front, back));
    const count = x.places.length;
    const text = h('div', { class: 'shelf-about' },
      h('h2', { id: 'shelf-name' }, x.t.name),
      h('p', { class: 'shelf-days' }, x.first ? days(x.first, x.last) : 'Not started yet'),
      h('p', { class: 'shelf-places' }, `${NUM[count] ?? count} ${count === 1 ? 'postcard' : 'postcards'}${count ? `: ${x.places.slice(0, 4).join(', ')}${count > 4 ? '…' : ''}` : ''}`));
    const turn = h('button', { type: 'button', class: 'link shelf-turn', 'aria-pressed': 'false', onclick: () => { const on = card.classList.toggle('turned'); turn.setAttribute('aria-pressed', String(on)); turn.textContent = on ? 'Turn back' : 'Turn over'; } }, 'Turn over');
    const enter = h('button', { type: 'button', class: 'pop pop-green shelf-open', 'data-shape': 'envelope', onclick: () => go_(x, card) }, 'Open');
    const layer = h('div', { class: 'shelf-layer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'shelf-name' }, text, card, h('div', { class: 'shelf-acts' }, turn, enter));
    document.body.append(veil, layer);
    from.classList.add('chosen');
    requestAnimationFrame(() => { veil.classList.add('on'); main.classList.add('hazed'); });
    const b = card.getBoundingClientRect();
    if (!reduced()) {
      card.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}) rotate(4deg)` }, { transform: 'translate(0, -14px) scale(1.02) rotate(-1deg)', offset: 0.7 }, { transform: 'none' }], { duration: 720, easing: 'cubic-bezier(.2,.7,.2,1)' });
      text.animate([{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 260, easing: 'ease-out', fill: 'backwards' });
    }
    const key = (e) => { if (e.key === 'Escape') close(); };
    veil.addEventListener('click', close); layer.addEventListener('click', (e) => { if (e.target === layer) close(); });
    addEventListener('keydown', key);
    open = { veil, layer, card, from, a, key };
    enter.focus();
  }
  function close() {
    if (!open) return;
    const { veil, layer, card, from, key } = open; open = null;
    removeEventListener('keydown', key);
    const a = from.querySelector('.shelf-card:last-child').getBoundingClientRect(), b = card.getBoundingClientRect();
    main.classList.remove('hazed'); veil.classList.remove('on');
    const done = () => { veil.remove(); layer.remove(); from.classList.remove('chosen'); from.focus({ preventScroll: true }); };
    if (reduced()) return done();
    layer.querySelector('.shelf-about').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    layer.querySelector('.shelf-acts').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    card.animate([{ transform: card.classList.contains('turned') ? 'rotateY(0)' : 'none' }, { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}) rotate(4deg)` }], { duration: 480, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).onfinish = done;
  }
  // Open: the postcard grows to the page, the paper takes over, and the trip's landing plays
  function go_(x, card) {
    rememberTrip(x.t.id);
    try { sessionStorage.removeItem(`hither-landed-${x.t.id}`); } catch { /* private mode */ }
    const leave = () => { open?.veil.remove(); open?.layer.remove(); open = null; go(`/trip/${encodeURIComponent(x.t.id)}`); };
    if (reduced()) return leave();
    card.classList.remove('turned');
    const b = card.getBoundingClientRect(), s = Math.max(innerWidth / b.width, innerHeight / b.height) * 1.15;
    open.layer.querySelectorAll('.shelf-about, .shelf-acts').forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }));
    const wash = h('div', { class: 'shelf-wash' }); document.body.append(wash);
    card.animate([{ transform: 'none' }, { transform: `translate(${innerWidth / 2 - b.left - b.width / 2}px, ${innerHeight / 2 - b.top - b.height / 2}px) scale(${s})` }], { duration: 620, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
    wash.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: 380, fill: 'forwards' }).onfinish = () => { leave(); wash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 150, fill: 'forwards' }).onfinish = () => wash.remove(); };
  }
  onLeaveShown(() => { if (open) { removeEventListener('keydown', open.key); open.veil.remove(); open.layer.remove(); open = null; } });
}
