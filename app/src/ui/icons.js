// Cut-paper icons for the five Fragment types (ticket 04b; papercraft skill,
// paper-ui.md section 4). Each is two or three layers in a 48 x 48 box, lit
// from the upper left:
//   1. the coloured pieces,
//   2. each piece's cut edge, printed inside the cut: a pale sliver on the lit
//      (upper-left) edges only and a thin dark warm line at the silhouette,
//   3. a few ink or ochre detail lines.
// No text, no outline or glow, no shadow inside the icon. Decorative only:
// the card's name says what it is.

const NS = 'http://www.w3.org/2000/svg';
const CORE = '#f8f1e2';  // the pale lit edge
const CUT = '#3a2a1f';   // the dark cut line
const LIT = 1.1;         // width of the lit sliver, in box units
const LINE = 2.2;        // stroke width; half of it is clipped away

function el(tag, attrs = {}, ...children) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  for (const c of children.flat()) if (c) e.append(c);
  return e;
}

let uid = 0;

/** One cut piece: the fill, a pale sliver on its lit edges, and its cut line. */
function piece(d, fill) {
  const id = `cut-${(uid += 1)}`;
  return el('g', {},
    el('clipPath', { id }, el('path', { d })),
    el('g', { 'clip-path': `url(#${id})` },
      el('path', { d, fill: CORE }),
      el('path', { d, fill, transform: `translate(${LIT} ${LIT})` }),
      el('path', { d, fill: 'none', stroke: CUT, 'stroke-width': LINE, 'stroke-linejoin': 'round' }),
    ),
  );
}

const detail = (d, stroke, width = 1.2, opacity = 1) =>
  el('path', { d, fill: 'none', stroke, 'stroke-width': width, 'stroke-linecap': 'round', opacity });

// Palette: the postcard prototypes' print blue, plum and ink, with a slate
// sky, a forest hill, ochre and kraft.
const C = {
  slate: '#8fa9b9', forest: '#4f6b4a', ochre: '#c4963f', kraft: '#d6c39c', kraftDark: '#b9a47e',
  print: '#3b5f9c', plum: '#6b3550', ink: '#3a2a1f', inkSoft: '#5f5040',
};

const ICONS = {
  // A small photo print: a slate sky, a forest hill cut over it, an ochre sun.
  image: () => [
    piece('M6 11 L42 10 L42.5 38 L6.5 38.5 Z', C.slate),
    piece('M6.5 38.5 L6.3 29 C12 24 17 23 22 27 C27 22 34 21 42.3 26.5 L42.5 38 Z', C.forest),
    piece('M33 13.5 a4.2 4.2 0 1 1 -0.01 0 Z', C.ochre),
  ],
  // A strip of loudness bars cut from plum paper (how a sound is drawn in the book).
  sound: () => [
    ...[[7, 9], [13, 17], [19, 27], [25, 21], [31, 30], [37, 12]].map(([x, hgt]) =>
      piece(`M${x} ${24 - hgt / 2} h4.2 v${hgt} h-4.2 Z`, C.plum)),
    detail('M5 24 H44', C.inkSoft, 0.9, 0.6),
  ],
  // A kraft slip of paper with two print-blue quotation marks cut out of card.
  quote: () => [
    piece('M5 13 L42.5 10.5 L43.5 35 L6 37.5 Z', C.kraft),
    piece('M19.5 17.5 a4 4 0 1 0 1.6 7.6 c-0.3 3 -2 5 -4.6 6.4 c4.4 -0.4 7.4 -4 7.4 -9 c0 -2.8 -1.8 -5 -4.4 -5 Z', C.print),
    piece('M30 16.8 a4 4 0 1 0 1.6 7.6 c-0.3 3 -2 5 -4.6 6.4 c4.4 -0.4 7.4 -4 7.4 -9 c0 -2.8 -1.8 -5 -4.4 -5 Z', C.print),
  ],
  // A sheet of writing paper with a folded corner and ruled print-blue lines.
  reflection: () => [
    piece('M10 6.5 H31.5 L38.5 13.5 V41.5 H10 Z', C.kraft),
    piece('M31.5 6.5 V13.5 H38.5 Z', C.kraftDark),
    detail('M14.5 19 H33.5 M14.5 25 H33.5 M14.5 31 H33.5 M14.5 37 H26', C.print, 1.1, 0.85),
  ],
  // An ochre tag on a string, like the tags sense notes become on a postcard.
  sense: () => [
    detail('M36 23 C39 17 42 14 45 9', C.inkSoft, 1.2),
    piece('M5.5 15.5 H31 L40.5 24 L31 32.5 H5.5 Z', C.ochre),
    el('circle', { cx: 33.2, cy: 24, r: 2.1, fill: '#e8dcc2', stroke: CUT, 'stroke-width': 1 }),
    detail('M10 21 H25 M10 27 H21', C.ink, 1, 0.55),
  ],
};

/** The icon for a Fragment type, as an <svg> element (hidden from screen readers). */
export function typeIcon(type) {
  const make = ICONS[type];
  return el('svg', { class: 'type-icon', viewBox: '0 0 48 48', 'aria-hidden': 'true', focusable: 'false' },
    make ? make() : null);
}
