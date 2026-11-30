// The book, the Trip keepsake (ticket 04, spec R6, R7, R26). Three screens:
//   #/trip/<id>               the closed cover, in the trip's colours
//   #/trip/<id>/map           the map endpaper and the numbered contents
//   #/trip/<id>/page/<mid>    the pages, one per Moment in Route order
// Capture stays one tap away on every one of them.
// Pages are plain placeholders until ticket 05 makes them postcards.
import { momentsFromFragments } from '../model/moments.js';
import { formatInZone } from '../model/time.js';
import { coverColours, layoutMap, routePath, timeOfDay, localHour, placeLabel, hasCoords } from '../model/book.js';
import * as db from '../store/db.js';
import { assignMissingMoments } from '../store/save.js';
import { h, setScreen, go, replaceWith, count, announceLater } from './dom.js';
import { fragmentPreview } from './app.js';
import { takeFlash, rememberReturn } from './capture.js';

// The map's drawing size (SVG units); it is scaled to the page width.
const MAP_W = 320;
const MAP_H = 240;
const MAP_PAD = 30;
// Places closer than this (in drawing units) are nudged apart so each keeps
// its 44 px tap target. The map is drawn at least about 300 px wide on a
// phone, where one unit is a little under 1 px, so 48 units is at least 44 px.
const MAP_PIN_GAP = 48;

const tripHash = (trip) => `/trip/${encodeURIComponent(trip.id)}`;
const pageHash = (trip, moment) => `${tripHash(trip)}/page/${encodeURIComponent(moment.id)}`;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The trip's Moments in Route order (the order they happened). */
async function loadMoments(trip) {
  await assignMissingMoments(trip.id); // fragments saved before moments were stored
  return momentsFromFragments(await db.listFragments(trip.id));
}

function captureButton(trip) {
  return h('button', {
    class: 'btn btn-primary btn-capture', type: 'button', id: 'capture',
    onclick: () => {
      // Come back to this cover, map or page after saving.
      rememberReturn(trip.id, location.hash);
      go(`${tripHash(trip)}/capture`);
    },
  }, 'Capture');
}

/**
 * The "Saved" note after capturing or changing a Fragment. It is an empty
 * live region when the screen is drawn and is filled a moment later, so
 * screen readers announce it.
 */
function flashNote() {
  const el = h('p', { class: 'flash', role: 'status' });
  announceLater(el, takeFlash());
  return el;
}

/** "3 April, afternoon", in the Moment's own time zone. */
function whenShort(moment) {
  const tz = moment.fragments[0].tzOffsetMinutes;
  const day = formatInZone(moment.start, tz, { day: 'numeric', month: 'long' });
  return `${day}, ${timeOfDay(localHour(moment.start, tz))}`;
}

/** "3 April 2026, 14:00 to 14:20". */
function whenLong(moment) {
  const first = moment.fragments[0];
  const last = moment.fragments[moment.fragments.length - 1];
  const day = formatInZone(moment.start, first.tzOffsetMinutes, { day: 'numeric', month: 'long', year: 'numeric' });
  const clock = (f) => formatInZone(f.time, f.tzOffsetMinutes, { hour: '2-digit', minute: '2-digit', hour12: false });
  return moment.start === moment.end ? `${day}, ${clock(first)}` : `${day}, ${clock(first)} to ${clock(last)}`;
}

// ---------------------------------------------------------------------------
// The cover

export async function renderCover(root, trip) {
  const moments = await loadMoments(trip);
  const fragmentCount = moments.reduce((s, m) => s + m.fragments.length, 0);
  const colours = coverColours(trip.id);

  setScreen(root, h('main', { class: 'page book' },
    h('a', { class: 'back-link', href: '#/' }, 'All trips'),
    flashNote(),
    // The closed book, bound in the trip's cloth, its title on a printed
    // label pasted on the front. The whole cover opens it.
    h('div', {
      class: 'cover',
      style: `--cover:${colours.cover};--band:${colours.band}`,
    },
      h('div', { class: 'cover-label' },
        h('h1', { class: 'cover-title' }, trip.name),
        h('p', { class: 'cover-sub' }, fragmentCount
          ? `${count(moments.length, 'moment')}, ${count(fragmentCount, 'fragment')}`
          : 'No moments yet'),
      ),
      h('a', { class: 'cover-open', href: `#${tripHash(trip)}/map` }, 'Open the book'),
    ),
    fragmentCount ? null : h('p', { class: 'body' }, 'No fragments yet. Tap Capture when something strikes you.'),
    captureButton(trip),
  ), trip.name);
}

// ---------------------------------------------------------------------------
// The map endpaper and the contents

export async function renderEndpaper(root, trip) {
  const moments = await loadMoments(trip);
  const map = layoutMap(moments, { width: MAP_W, height: MAP_H, padding: MAP_PAD, minGap: MAP_PIN_GAP });

  setScreen(root, h('main', { class: 'page book' },
    h('a', { class: 'back-link', href: `#${tripHash(trip)}` }, 'Cover'),
    flashNote(),
    h('div', { class: 'sheet endpaper' },
      h('h1', { class: 'endpaper-title' }, trip.name),
      moments.length
        ? [
            map.places.length ? mapFigure(trip, moments, map) : h('p', { class: 'small-print' }, 'None of these moments has a map position, so there is no map yet.'),
            map.places.length && map.unmapped.length
              ? h('p', { class: 'small-print' },
                  `${count(map.unmapped.length, 'moment')} ${map.unmapped.length === 1 ? 'has' : 'have'} no map position, so ${map.unmapped.length === 1 ? 'it is' : 'they are'} in the contents but not on the map.`)
              : null,
            h('h2', { class: 'endpaper-heading', id: 'contents-heading' }, 'Contents'),
            h('ol', { class: 'contents', 'aria-labelledby': 'contents-heading' },
              moments.map((m, i) => h('li', {},
                h('a', { class: 'contents-row', href: `#${pageHash(trip, m)}` },
                  h('span', { class: 'contents-num' }, String(i + 1)),
                  h('span', { class: 'contents-place' }, placeLabel(m.place)),
                  h('span', { class: 'contents-when' },
                    whenShort(m),
                    hasCoords(m.place) ? null : h('span', { class: 'contents-note' }, ' · not on the map')),
                ),
              )),
            ),
          ]
        : h('p', { class: 'small-print' }, 'No moments yet. Each moment you capture becomes a numbered place on this map.'),
    ),
    captureButton(trip),
  ), `${trip.name}: map and contents`);
}

/** An SVG element (the h() helper makes HTML elements only). */
function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  for (const c of children.flat()) if (c) el.append(c);
  return el;
}

function mapFigure(trip, moments, map) {
  const pct = (p) => `left:${(p.x / MAP_W) * 100}%;top:${(p.y / MAP_H) * 100}%`;
  const panel = h('div', { class: 'stack-panel', id: 'stack-panel', hidden: true });
  let openButton = null;

  function closePanel(returnFocus) {
    if (!openButton) return;
    openButton.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    panel.replaceChildren();
    if (returnFocus) openButton.focus();
    openButton = null;
  }

  function openPanel(button, place) {
    const was = openButton;
    closePanel(false);
    if (was === button) return; // a second tap closes it
    openButton = button;
    button.setAttribute('aria-expanded', 'true');
    const name = placeLabel(moments[place.indexes[0]].place);
    panel.replaceChildren(
      h('p', { class: 'stack-title', id: 'stack-title' }, `${name}: ${place.indexes.length} visits`),
      h('ul', { class: 'stack-cards', 'aria-labelledby': 'stack-title' },
        place.indexes.map((i, k) => h('li', { style: `--k:${k}` },
          h('a', { class: 'stack-card', href: `#${pageHash(trip, moments[i])}` },
            h('span', { class: 'contents-num' }, String(i + 1)),
            h('span', {}, whenShort(moments[i])),
          ),
        )),
      ),
      h('button', { class: 'link', type: 'button', onclick: () => closePanel(true) }, 'Close'),
    );
    panel.hidden = false;
  }
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(true); });

  const pins = map.places.map((p) => {
    const first = moments[p.indexes[0]];
    if (!p.stack) {
      const i = p.indexes[0];
      return h('a', {
        class: 'map-pin', href: `#${pageHash(trip, first)}`, style: pct(p),
        'aria-label': `${i + 1}: ${placeLabel(first.place)}, ${whenShort(first)}`,
      }, h('span', { class: 'pin-dot', 'aria-hidden': 'true' }, String(i + 1)));
    }
    const nums = p.indexes.map((i) => i + 1);
    const button = h('button', {
      class: 'map-pin map-stack', type: 'button', style: pct(p),
      'aria-expanded': 'false', 'aria-controls': 'stack-panel',
      'aria-label': `${nums.join(', ')}: ${placeLabel(first.place)}, visited ${p.indexes.length} times`,
    },
      p.indexes.slice(0, 3).map((_, k) => h('span', { class: 'stack-mini', style: `--k:${k}`, 'aria-hidden': 'true' })),
      h('span', { class: 'stack-label', 'aria-hidden': 'true' }, nums.join('·')),
    );
    button.addEventListener('click', () => openPanel(button, p));
    button.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(true); });
    return button;
  });

  const routeLine = map.route.length > 1
    ? svg('path', { class: 'map-route', d: routePath(map.route) })
    : null;

  return h('figure', { class: 'map' },
    h('div', { class: 'map-area' },
      svg('svg', { class: 'map-svg', viewBox: `0 0 ${MAP_W} ${MAP_H}`, 'aria-hidden': 'true', focusable: 'false' },
        svg('rect', { class: 'map-frame', x: 6, y: 6, width: MAP_W - 12, height: MAP_H - 12 }),
        svg('rect', { class: 'map-frame map-frame-inner', x: 9, y: 9, width: MAP_W - 18, height: MAP_H - 18 }),
        routeLine,
        svg('g', { class: 'map-compass', transform: `translate(${MAP_W - 22} 30)` },
          svg('line', { x1: 0, y1: 8, x2: 0, y2: -8 }),
          svg('text', { x: 0, y: -11, 'text-anchor': 'middle' }, 'N'),
        ),
      ),
      pins,
    ),
    h('figcaption', { class: 'small-print' },
      `Map of the trip: ${count(moments.length - map.unmapped.length, 'moment')} at ${count(map.places.length, 'place')}, joined by a dashed line in the order they happened.`),
    panel,
  );
}

// ---------------------------------------------------------------------------
// The pages

export async function renderPages(root, trip, momentId) {
  const moments = await loadMoments(trip);
  if (!moments.length) return replaceWith(`${tripHash(trip)}/map`);
  let index = Math.max(0, moments.findIndex((m) => m.id === momentId));

  const counter = h('p', { class: 'page-count', role: 'status' });
  const prev = h('button', { class: 'link link-on-table page-prev', type: 'button', id: 'prev-page' }, 'Previous');
  const next = h('button', { class: 'link link-on-table page-next', type: 'button', id: 'next-page' }, 'Next');
  const pages = moments.map((m, i) => bookPage(trip, m, i, moments.length));
  const track = h('div', { class: 'page-track', role: 'region', 'aria-label': 'Pages, in the order they happened' }, pages);

  function show(i, { focus = false, smooth = false } = {}) {
    index = Math.max(0, Math.min(moments.length - 1, i));
    const left = index * track.clientWidth;
    if (Math.abs(track.scrollLeft - left) > 1) {
      track.scrollTo({ left, behavior: smooth && !reducedMotion() ? 'smooth' : 'instant' });
    }
    update();
    if (focus) pages[index].querySelector('h2').focus({ preventScroll: true });
  }

  function update() {
    counter.textContent = `Page ${index + 1} of ${moments.length}`;
    prev.disabled = index === 0;
    next.disabled = index === moments.length - 1;
    // Pages out of view cannot be tabbed into or read out; Previous and Next reach them.
    pages.forEach((p, i) => { p.inert = i !== index; });
    // Keep the address in step without drawing the screen again.
    const hash = `#${pageHash(trip, moments[index])}`;
    if (location.hash !== hash) history.replaceState(history.state, '', hash);
  }

  prev.addEventListener('click', () => show(index - 1, { focus: true, smooth: true }));
  next.addEventListener('click', () => show(index + 1, { focus: true, smooth: true }));

  // Swiping: when the scroll settles, the page in view becomes the current one.
  let settle = null;
  const onSettled = () => {
    const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    if (i !== index) { index = i; update(); }
  };
  track.addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(onSettled, 120); }, { passive: true });
  // Turning the phone: stay on the same page.
  new ResizeObserver(() => { track.scrollTo({ left: index * track.clientWidth, behavior: 'instant' }); }).observe(track);

  setScreen(root, h('main', { class: 'page book book-pages' },
    h('a', { class: 'back-link', href: `#${tripHash(trip)}/map` }, 'Map and contents'),
    flashNote(),
    h('h1', { class: 'pages-title' }, trip.name),
    track,
    h('div', { class: 'page-nav' }, prev, counter, next),
    captureButton(trip),
  ), trip.name);

  show(index, { focus: true });
}

/** One page: a plain placeholder until ticket 05 makes it a postcard. */
function bookPage(trip, moment, i, total) {
  const headingId = `page-heading-${i}`;
  return h('section', { class: 'book-page', 'aria-labelledby': headingId, 'aria-roledescription': 'page' },
    h('div', { class: 'sheet book-sheet' },
      h('p', { class: 'sheet-num' }, `${i + 1} of ${total}`),
      h('h2', { class: 'sheet-place', id: headingId, tabindex: '-1' }, placeLabel(moment.place)),
      h('p', { class: 'sheet-when' }, `${whenLong(moment)} · ${count(moment.fragments.length, 'fragment')}`),
      h('ul', { class: 'fragment-list sheet-fragments', 'aria-label': `Fragments at ${placeLabel(moment.place)}` },
        moment.fragments.map((f) => h('li', {},
          h('a', {
            class: 'fragment-row', href: `#${tripHash(trip)}/fragment/${encodeURIComponent(f.id)}`,
            onclick: () => rememberReturn(trip.id, pageHash(trip, moment)),
          },
            fragmentPreview(f),
            h('span', { class: 'fragment-edit' }, 'Change place or time'),
          ),
        )),
      ),
    ),
  );
}
