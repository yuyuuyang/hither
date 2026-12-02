// One Moment as a 3D pop-up scene (ticket 17). Opened by the app in a frame: scene.html?trip=<id>&moment=<id>.
// Layout and interactions follow the journal prototype's scene (docs/develop/prototypes/journal/): the place chip and
// Write back / Sound / Fold it back along the top, the Moment's own postcard lying in the scene, scroll or swipe to
// walk sideways, a pull tab for evening. The world is the home route's paper: the Moment's sky, three torn-paper
// ridges and the dashed route printed on the ground, all in the Moment's palette. Every piece comes from a fragment:
// photos stand as prints, quotes as slips with initials, senses as tags, sounds as leaves whose veins follow the
// recording's loudness, and the words are printed on the ground.
// 3D with the papercraft kit (MIT, xikhar/papercraft): src/lib/papercraft/.
import { TEXT_FONT, fontsReady } from '../fonts.js';
import '../style.css';
import './scene.css';
import * as P2 from '../lib/papercraft/paperkit-2d.js';
import { createHarness, MOODS } from '../lib/papercraft/harness.js';
import { FeltPianoPlayer } from '../lib/papercraft/paper-music.js';
import { createLife } from '../lib/papercraft/paper-life.js';
import { momentsFromFragments } from '../model/moments.js';
import { formatInZone } from '../model/time.js';
import { timeOfDay, localHour, momentName } from '../model/book.js';
import { makeReply } from '../model/records.js';
import { landformFor } from '../model/landform.js';
import { moodOfMoment, photoDescriptions, readOf } from '../model/look.js';
import * as db from '../store/db.js';
import { PAL, moodFor, seedOf, rng } from '../ui/paint.js';
import { scoreFor } from './music.js';
import { addPieces } from './pieces.js';
import { customPieces } from '../ai/switches.js';
import { startAmbience } from './ambience.js';

const Q = new URLSearchParams(location.search);
await fontsReady();   // words are printed into the paper, so the fonts must be there first
// ?snapshot: build the scene unseen, let the pieces rise, save one frame as the Moment's picture for the route
const SNAP = Q.has('snapshot');
const reduced = SNAP || matchMedia('(prefers-reduced-motion: reduce)').matches;
const close = () => parent.postMessage({ hither: 'close-scene' }, location.origin);
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else e.setAttribute(k, v); } e.append(...kids.flat().filter((x) => x != null)); return e; };

const fragments = (await db.listFragments(Q.get('trip'))).filter((f) => !f.hidden);
const moments = momentsFromFragments(fragments);
const index = moments.findIndex((m) => m.id === Q.get('moment'));
if (index < 0) { close(); throw new Error('Moment not found'); }
const M = moments[index];
const tz = M.fragments[0].tzOffsetMinutes;
const tod = timeOfDay(localHour(M.start, tz)), mood = moodOfMoment(M, tod);   // from the AI reading when there is one
// what the AI read across the Moment: its feeling (for the music), its colours (to paint with), what it shows (pieces)
const reads = readOf(M);
const feel = reads.length ? { warmth: reads.reduce((s, x) => s + (x.warmth ?? 0.5), 0) / reads.length, energy: reads.reduce((s, x) => s + (x.energy ?? 0.5), 0) / reads.length } : null;
const aiColours = reads.flatMap((x) => x.palette || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
const ELEMENTS = [...new Set(reads.flatMap((x) => x.elements || []))].slice(0, 5);
// the AI's colours tint the Moment's palette (blended, so the paper stays soft): sky and sun from the lightest and warmest
// a sunset (or golden hour) outdoors: the photo's own light, a golden sky and an orange sun over dark olive land
// It is decided by what the Moment is about, never by how warm a reading comes back: the AI saw a sunset in a photo,
// or the person's own words name one ("a red sun", "the evening light"). Outdoors only.
const SUNSET = /\b(sunset|sunrise|sundown|golden hour|golden light|dusk|dawn|red sun|setting sun|evening light)\b/i;
const GOLDEN = !['indoors', 'city'].includes(landformFor(M)) && (SUNSET.test(reads.map((x) => `${x.description || ''} ${x.mood || ''}`).join(' ')) || SUNSET.test(M.fragments.map((f) => f.text || '').join(' ')));
const P = (() => {
  const base = PAL[mood];
  if (aiColours.length < 2 && !GOLDEN) return base;
  const cs = aiColours.length >= 2 ? aiColours : ['#f2b25a', '#e8742a', '#6c7442'];   // a sunset without a reading: its own colours
  const lum = (c) => { const n = parseInt(c.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); };
  const byLight = [...cs].sort((a, b) => lum(b) - lum(a));
  const warmest = [...cs].sort((a, b) => (parseInt(b.slice(1, 3), 16) - parseInt(b.slice(5, 7), 16)) - (parseInt(a.slice(1, 3), 16) - parseInt(a.slice(5, 7), 16)))[0];
  if (GOLDEN) {   // designed as a value ramp (light far, dark near); the photo's colours only nudge it
    const dark = byLight[byLight.length - 1];
    return { ...base,
      sky: [P2.mix('#fbe3ae', byLight[0], 0.15), P2.mix('#f2bd86', warmest, 0.12)],
      sun: P2.mix('#f08a3a', warmest, 0.2),
      hills: ['#f1c79a', '#dc9c78', P2.mix('#ad9a5e', dark, 0.08), P2.mix('#6c7442', dark, 0.1)],
      rim: '#fcefd8', river: ['#9a7a7e', '#fde7b4'] };
  }
  return { ...base,
    sky: [P2.mix(base.sky[0], byLight[0], 0.35), P2.mix(base.sky[1], byLight[0], 0.3)],
    sun: P2.mix(base.sun, warmest, 0.6),
    hills: base.hills.map((h, k) => P2.mix(h, byLight[Math.min(byLight.length - 1, 1 + k)], 0.28)) };
})();
const CLASSIC = !!(await db.getTrip(Q.get('trip')).catch(() => null))?.demo;   // the Savannah demo (see below)
const form = landformFor(M, { fixed: CLASSIC });   // the shape of the land: mountains, hills, plain, water or town, or indoors (a room)
const INDOOR = form === 'indoors', BEACH = form === 'beach', CITY = form === 'city';
// the layout follows what the photos and words show: what the AI saw in each photo, the person's words, the place's name
// the Savannah demo keeps the pieces it was rehearsed with (the student's choice, 2026-12-02); other trips follow their photos
const SAID = `${momentName(M)} ${M.fragments.map((f) => f.text || '').join(' ')} ${reads.map((x) => x.description || '').join(' ')}`.toLowerCase();
// still water (a lake, a pond) is a wide lake with its far shore; other water is the river; dry land has no water at all
const LAKE = !CLASSIC && form === 'water' && /\b(lake|pond|lagoon|reservoir|loch|tarn)\b/.test(SAID) && !/\b(river|stream|creek|riverbank)\b/.test(momentName(M).toLowerCase());
const STREAM = form === 'water' && !LAKE;   // Savannah too: the river bank keeps its stream, the plain and open sky have none (the student's choice)
const WILLOW = !CLASSIC && !INDOOR && /\b(willow|branch|branches|overhanging|canopy|bough|boughs)\b/.test(SAID);   // branches framing the view
const BENCH = !CLASSIC && !INDOOR && /\bbench\b/.test(SAID);
const PAGODA = !CLASSIC && !INDOOR && /\b(pagoda|temple|shrine)\b/.test(SAID);
const SAVANNA = !CLASSIC && form === 'plain-mountains' && /\b(savann?ah|acacia|zebras?|safari|serengeti|maasai|masai|giraffes?|buffalo|wildebeest|antelopes?|elephants?|lions?|grassland|bushland)\b/.test(SAID);
// dry land: the ridges stand further back, leaving open ground in front where the river would have run
const BACK = !INDOOR && !BEACH && !CITY && !STREAM && !LAKE ? 6 : 0;
const place = momentName(M), day = formatInZone(M.start, tz, { day: 'numeric', month: 'short' });
const no = `No. ${String(index + 1).padStart(2, '0')}`;
const byType = (t) => M.fragments.filter((f) => f.type === t);
const words = byType('reflection'), quotes = byType('quote'), senses = byType('sense'), sounds = byType('sound');
const photos = await Promise.all(byType('image').filter((f) => f.file).map(async (f) => ({ f, img: await createImageBitmap(f.file).catch(() => null) })));
// indoors, the room is made from the place's own photo: the first scene photo hangs as the back wall, and the room
// takes its colours (the AI's palette): a dark warm wall, a deep wooden floor, a cloth striped in its brightest colours
const lum = (c) => { const n = parseInt(c.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); };
const sat = (c) => { const n = parseInt(c.slice(1), 16), v = [n >> 16, (n >> 8) & 255, n & 255]; return Math.max(...v) - Math.min(...v); };
const ROOM = (() => {
  const cs = [...new Set(aiColours.map((c) => c.toLowerCase()))];
  const dark = [...cs].sort((a, b) => lum(a) - lum(b))[0] || '#5e3c25';
  const bright = [...cs].sort((a, b) => sat(b) - sat(a)).slice(0, 3);
  return { wall: P2.mix('#e8d9bd', dark, cs.length ? 0.72 : 0.1), wood: P2.mix('#a87a50', dark, cs.length ? 0.55 : 0), cloth: bright.length ? bright : ['#8a3a2c', '#c4963f', '#3f4c6b'] };
})();
const wallPhoto = photos.find((x) => x.img && x.f.imageKind !== 'object');
// a meal out: an indoor moment about food or a restaurant gets dining tables and chairs, and its dish is served on one
const DINING = form === 'indoors' && (/\b(dinner|lunch|breakfast|brunch|meal|steak|menu|dish|plate|restaurant|caf[eé]|bistro|diner|food|ate|eat|tasted?|waiter|served)\b/i.test(`${place} ${M.fragments.map((f) => f.text || '').join(' ')}`) || photos.some((x) => x.f.imageKind === 'object' && /\b(food|dish|plate|meal|meat|steak|pan|bowl of|served|grilled|soup|rice|noodles|curry|dessert|cake|pizza|burger)\b/i.test(x.f.aiResult?.description || '')));   // an object photo counts only when the AI saw food in it
// any other room (a classroom, a studio, a hostel): a quiet room around one long table, its object photos standing on it
const QUIET = form === 'indoors' && !DINING;
const NIGHT_IN = tod === 'evening' || tod === 'night';
const ON_TABLE = QUIET ? photos.filter((x) => x.img && x.f.imageKind === 'object').slice(0, 3) : [];
const PRINT = [[0.05, 0.05], [0.95, 0.05], [0.95, 0.95], [0.05, 0.95]];   // an object not traced yet stands as a print
const TABLES = [[-20, -6.5], [0, -6.5], [20, -6.5]];   // x, z of each dining table; the dish goes on the middle one
// the dish served on the middle table: its photo cut along the AI's outline, standing on the tabletop
// without the AI's trace yet (offline, or not read), a dish is cut as an oval around the middle of its photo: plates are round
const OVAL = Array.from({ length: 28 }, (_, i) => [0.5 + 0.44 * Math.cos(i / 28 * Math.PI * 2), 0.56 + 0.3 * Math.sin(i / 28 * Math.PI * 2)]);
const dishPhoto = (() => {
  if (!DINING) return null;
  const x = photos.find((p) => p.img && p.f.imageKind === 'object');
  if (!x) return null;
  const traced = Array.isArray(x.f.aiResult?.outline) && x.f.aiResult.outline.length >= 8;
  return { ...x, f: { ...x.f, aiResult: { ...(x.f.aiResult || {}), outline: traced ? x.f.aiResult.outline : OVAL } }, orig: x.f };
})();
document.title = `${place} - Hither`;

// ------------------------------------------------------------------------------------------------- the world
const INK = '#3a2a1f', CREAM = '#fbf7ef';
// soft, even daylight on cream paper, like the home route; the pull tab blends it into dusk
const PAPER_LIGHT = {
  key: '#fff6e6', ki: 2.9, dir: [-0.62, 0.72, 0.5], fill: '#dfe5ee', fi: 1.5, sky: '#fdf9ef', skyG: '#d9d0bd', si: 1.15, leak: '#efe4cf',
  post: { exposure: 1.12, tint: [1.0, 1.0, 1.0], saturation: 0.96, contrast: 1.04, haze: P.sky[0], hazeStart: 30, hazeEnd: 90, hazeAmount: 0.3, vignette: 0.02, vignetteColor: '#cfc6b4', shadowTint: '#6c6a80' },
};
const GOLD_LIGHT = {
  key: '#ffd8a6', ki: 3.0, dir: [-0.8, 0.42, 0.45], fill: '#d9c3d2', fi: 1.35, sky: '#fdeed6', skyG: '#d6b9a4', si: 1.1, leak: '#f3d2a8',
  post: { exposure: 1.1, tint: [1.03, 0.99, 0.95], saturation: 1.02, contrast: 1.05, haze: '#f7d8a8', hazeStart: 26, hazeEnd: 85, hazeAmount: 0.16, vignette: 0.05, vignetteColor: '#c79878', shadowTint: '#7a5870' },
};
const DINE_LIGHT = {
  key: '#ffcf96', ki: 2.4, dir: [-0.35, 0.85, 0.45], fill: '#6e5a72', fi: 1.0, sky: '#f6d8ae', skyG: '#4a3426', si: 0.85, leak: '#e8b070', glow: 0.9, lamp: 5,
  post: { exposure: 1.08, tint: [1.04, 0.98, 0.92], saturation: 1.02, contrast: 1.06, haze: '#3a2a22', hazeStart: 40, hazeEnd: 110, hazeAmount: 0.12, vignette: 0.16, vignetteColor: '#24160f', shadowTint: '#3e2434' },
};
const ROOM_DAY = {
  key: '#fff1da', ki: 2.8, dir: [-0.75, 0.62, 0.45], fill: '#d6dbe6', fi: 1.4, sky: '#fbf5ea', skyG: '#d8cab2', si: 1.1, leak: '#f2e2c6',
  post: { exposure: 1.1, tint: [1.02, 1.0, 0.97], saturation: 0.98, contrast: 1.04, haze: '#efe5d3', hazeStart: 40, hazeEnd: 110, hazeAmount: 0.12, vignette: 0.06, vignetteColor: '#b9a68a', shadowTint: '#6c6a80' },
};
const H = createHarness({
  ground: P.rim, autoOpen: false, stock: '#fbf7ef', moods: { ...MOODS, paper: DINING || (QUIET && NIGHT_IN) ? DINE_LIGHT : QUIET ? ROOM_DAY : GOLDEN ? GOLD_LIGHT : PAPER_LIGHT }, mood: 'paper',
  view: { pitch: 22, dist: 44, target: [0, 3, -6] },
  bounds: { x0: -64, x1: 64, z0: -46, z1: 30 },
});
const D = P2.draw2;
let r = rng(seedOf(M.id));

function printText(Pc, lines, { x, y, size, color = INK, italic = false, align = 'left', lineGap = 1.35 }) {
  const { g, box } = Pc, ppu = 1 / Pc.px;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  g.font = `${italic ? 'italic ' : ''}${Math.round(size * ppu)}px ${TEXT_FONT}`;
  lines.forEach((s, i) => g.fillText(s, (x - box.x0) * ppu, (box.y1 - (y - i * size * lineGap)) * ppu));
  g.restore();
}
const wrap = (text, max) => { const out = []; let line = ''; for (const w of String(text).split(/\s+/)) { if ((line + ' ' + w).trim().length > max) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); } if (line) out.push(line); return out; };

// where the river runs (z for each x): a slow meander between the foreground and the nearest hills
const RIVER_Z = (x) => -10.6 + Math.sin(x / 11 + 0.8) * 0.9;

// the ground: the Moment's paper, the route's dashed line winding through, the words printed beside it
H.printGround(({ g, ppu, X, Z, washes, drifts, rnd }) => {
  if (INDOOR) {
    // a wooden floor of printed boards, warm, with a soft rug under the pieces
    const wood = DINING ? '#6a4630' : QUIET ? (NIGHT_IN ? '#8a6446' : '#b48a5e') : ROOM.wood;   // a restaurant's boards are dark, whatever the photo's colours
    g.fillStyle = wood; g.fillRect(X(-70), Z(-20), X(70) - X(-70), Z(30) - Z(-20));
    for (let z = -20, k = 0; z < 30; z += 1.6, k++) {
      g.fillStyle = P2.rgba(P2.shade(wood, k % 2 ? -0.08 : 0.05), 0.9); g.fillRect(X(-70), Z(z), X(70) - X(-70), 1.5 * ppu);
      g.strokeStyle = P2.rgba('#6b4a33', 0.35); g.lineWidth = 0.05 * ppu; g.beginPath(); g.moveTo(X(-70), Z(z)); g.lineTo(X(70), Z(z)); g.stroke();
      for (let x = -70 + (k % 3) * 4; x < 70; x += 9 + rnd() * 6) { g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x), Z(z + 1.6)); g.stroke(); }
    }
    if (DINING) {   // a cowhide on the boards, as in the restaurant
      const blob = (cx, cz, rx, rz, n, j) => { g.beginPath(); for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, k = 1 + (rnd() - 0.5) * j; g.lineTo(X(cx + Math.cos(t) * rx * k), Z(cz + Math.sin(t) * rz * k)); } g.closePath(); g.fill(); };
      g.fillStyle = '#ece0c8'; blob(-4, -1.2, 5.6, 2.4, 26, 0.18);
      g.fillStyle = P2.rgba('#4a2f20', 0.85); for (const [cx, cz, rx, rz] of [[-7, -1.6, 1.3, 0.8], [-3.2, -0.2, 1, 0.6], [-0.8, -2, 1.1, 0.7]]) blob(cx, cz, rx, rz, 14, 0.3);
    } else if (QUIET) {   // a plain woven rug under the table, in a soft colour of the photo, with a thin border
      const rug = P2.mix(ROOM.cloth[0] || '#8a7a5a', '#e9dcc4', 0.7);
      g.fillStyle = rug; g.fillRect(X(-13), Z(-12), X(13) - X(-13), Z(-3) - Z(-12));
      g.strokeStyle = P2.rgba(P2.shade(rug, -0.25), 0.7); g.lineWidth = 0.14 * ppu; g.strokeRect(X(-12.4), Z(-11.4), X(12.4) - X(-12.4), Z(-3.6) - Z(-11.4));
      g.strokeStyle = P2.rgba('#fbf7ef', 0.25); g.lineWidth = 0.04 * ppu; for (let z = -11.8; z < -3.2; z += 0.35) { g.beginPath(); g.moveTo(X(-12.8), Z(z)); g.lineTo(X(12.8), Z(z)); g.stroke(); }
    } else for (let k = 0, z = -6; z < 6; z += 0.9, k++) { g.fillStyle = P2.rgba(ROOM.cloth[k % ROOM.cloth.length], 0.85); g.fillRect(X(-24), Z(z), X(24) - X(-24), 0.9 * ppu); }
    if (!DINING && !QUIET) g.strokeStyle = P2.rgba('#fbf7ef', 0.35), g.lineWidth = 0.06 * ppu; if (!DINING && !QUIET) for (let x = -24; x <= 24; x += 0.6) { g.beginPath(); g.moveTo(X(x), Z(-6)); g.lineTo(X(x), Z(6)); g.stroke(); }
  } else if (BEACH || CITY) {
    const base = BEACH ? '#e9d7ae' : '#b9b1a3';
    washes(BEACH ? ['#efe0bc', '#e4cfa2', '#efe0bc', '#f3e8cc'] : ['#bdb5a6', '#aea596', '#c4bcae', '#b2aa9b']);
    drifts((x, y) => { g.fillStyle = rnd() < 0.5 ? P2.rgba(P2.shade(base, -0.15), 0.3) : P2.rgba('#ffffff', 0.25); g.beginPath(); g.ellipse(x, y, 0.6 + rnd(), 0.4 + rnd() * 0.6, rnd() * 3, 0, 7); g.fill(); }, { n: 5000 });
    if (CITY) { g.strokeStyle = P2.rgba('#6f675b', 0.35); g.lineWidth = 0.06 * ppu; for (let z = -16; z < 30; z += 2.2) { g.beginPath(); g.moveTo(X(-70), Z(z)); g.lineTo(X(70), Z(z)); g.stroke(); } }
  } else {
  washes([P.rim, P.hills[0], P.rim, P.sky[1]]);
  // soft field patches, like a printed map of the land around the stop
  for (let i = 0; i < 70; i++) {
    const cx = X(-64 + rnd() * 128), cy = Z(-12 + rnd() * 40), w = (4 + rnd() * 9) * ppu, hgt = (2 + rnd() * 4) * ppu, a = (rnd() - 0.5) * 0.5;
    g.save(); g.translate(cx, cy); g.rotate(a); g.fillStyle = P2.rgba(P.hills[rnd() < 0.6 ? 0 : 1], 0.22 + rnd() * 0.2);
    g.beginPath(); for (let k = 0; k < 9; k++) { const t = (k / 9) * Math.PI * 2, rr = 0.78 + rnd() * 0.3; g.lineTo(Math.cos(t) * w / 2 * rr, Math.sin(t) * hgt / 2 * rr); } g.closePath(); g.fill(); g.restore();
  }
  // grass marks
  g.strokeStyle = P2.rgba(P.hills[2], 0.35); g.lineWidth = 0.05 * ppu;
  for (let i = 0; i < 2600; i++) { const x = X(-64 + rnd() * 128), y = Z(-10 + rnd() * 38), l = (0.25 + rnd() * 0.4) * ppu; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 0.15 * ppu, y - l); g.stroke(); }
  // the riverbank: a pale band the river runs along (only where there is a river)
  if (STREAM) { g.fillStyle = P2.rgba(P.rim, 0.95); g.beginPath();
  for (let x = -64; x <= 64; x += 1) g.lineTo(X(x), Z(RIVER_Z(x) - 3.2)); for (let x = 64; x >= -64; x -= 1) g.lineTo(X(x), Z(RIVER_Z(x) + 3.2)); g.closePath(); g.fill(); }
  }
  drifts((x, y) => { g.fillStyle = rnd() < 0.5 ? P2.rgba(P.hills[1], 0.25) : P2.rgba('#ffffff', 0.25); g.beginPath(); g.ellipse(x, y, 1.4 + rnd() * 2, 1 + rnd() * 1.2, rnd() * 3, 0, 7); g.fill(); }, { n: 2600 });
  if (!INDOOR) {
  g.strokeStyle = P2.rgba('#9f9078', 0.9); g.lineWidth = 0.22 * ppu; g.setLineDash([0.4 * ppu, 1.0 * ppu]); g.lineCap = 'round';
  g.beginPath(); for (let x = -62; x <= 62; x += 1) { const z = -2 + Math.sin(x / 9) * 3.2; x === -62 ? g.moveTo(X(x), Z(z)) : g.lineTo(X(x), Z(z)); } g.stroke(); g.setLineDash([]);
  }
  const lines = words.length ? wrap(words[0].text, 46).slice(0, 7) : [];
  g.fillStyle = P2.rgba(INK, 0.8); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `italic ${Math.round(0.6 * ppu)}px ${TEXT_FONT}`;
  lines.forEach((s, i) => g.fillText(s, X(-11), Z(3.2 + i * 0.92)));
  // the postmark: this Moment's place and day
  const sx = X(12), sy = Z(6.4), R = 1.9 * ppu;
  g.strokeStyle = P2.rgba('#6b3550', 0.65); g.lineWidth = 0.12 * ppu;
  g.beginPath(); g.arc(sx, sy, R, 0, 7); g.stroke(); g.beginPath(); g.arc(sx, sy, R * 0.74, 0, 7); g.stroke();
  g.fillStyle = P2.rgba('#6b3550', 0.7); g.textAlign = 'center';
  g.font = `600 ${Math.round(0.3 * ppu)}px ${TEXT_FONT}`; g.fillText(place.toUpperCase().slice(0, 16), sx, sy - 0.25 * ppu);
  g.font = `${Math.round(0.32 * ppu)}px ${TEXT_FONT}`; g.fillText(day.toUpperCase(), sx, sy + 0.35 * ppu);
});

// the sky, a wide card at the back, with the sun printed on it
if (!INDOOR) H.popup(P2.shape.rect(170, 60), (Pc) => {
  Pc.gradient(P.sky[1], P.sky[0], Math.PI / 2);
  if (GOLDEN) {
    const sx = -10 + r() * 20, sy = 33;
    Pc.layer((g) => { g.beginPath(); g.ellipse(sx, sy, 11, 11, 0, 0, 7); g.fill(); }, P2.mix(P.sky[0], '#ffffff', 0.35), { depth: 0.3, shadow: 0.15 });
    Pc.layer((g) => { g.beginPath(); g.ellipse(sx, sy, 7.5, 7.5, 0, 0, 7); g.fill(); }, '#fde9b8', { depth: 0.4, shadow: 0.2 });
    Pc.layer((g) => { g.beginPath(); g.ellipse(sx, sy, 5, 5, 0, 0, 7); g.fill(); }, P.sun, { depth: 0.5, shadow: 0.3 });
    const cr = rng(seedOf(M.id) + 31);
    Pc.layer((g) => { for (let i = 0; i < 5; i++) { const cx = -60 + cr() * 120, cy = 34 + cr() * 14, w = 10 + cr() * 18; g.beginPath(); g.ellipse(cx, cy, w, 0.5 + cr() * 0.5, 0, 0, 7); g.fill(); } }, '#eaa98e', { depth: 0.3, shadow: 0.2 });
  } else Pc.layer((g) => { g.beginPath(); g.ellipse(-16 + r() * 32, 42, 3.4, 3.4, 0, 0, 7); g.fill(); }, P.sun, { depth: 0.5, shadow: 0.4 });
  Pc.marks('dot', { color: '#ffffff', alpha: 0.25, size: 0.02, density: 0.3 });
}, { x: 0, z: -48, res: 0.4 });

// outdoors, the ridges and the trees on them: their skyline is the top edge of the cut-out on the route
const SKYLINE = [];
// the ridge profiles for each kind of land (height as a share of the ridge's height, along its length t = 0..1)
const tri = (u) => 1 - Math.abs(((u % 1) + 1) % 1 * 2 - 1);   // a repeating peak, 0..1
const PROFILE = {
  mountains: (t, ph) => 0.25 + 0.75 * tri(t * 6 + ph[0] / 6) ** 1.1 * (0.75 + 0.25 * Math.sin(t * 3 + ph[1])),
  hills: (t, ph) => 0.5 + 0.32 * Math.sin(t * 5.2 + ph[0]) + 0.14 * Math.sin(t * 11.3 + ph[1]) + 0.04 * Math.sin(t * 23 + ph[2]),
  plain: (t, ph) => 0.3 + 0.06 * Math.sin(t * 7 + ph[0]) + 0.02 * Math.sin(t * 31 + ph[1]),
  water: (t, ph) => 0.32 + 0.12 * Math.sin(t * 4 + ph[0]) + 0.04 * Math.sin(t * 13 + ph[1]),
  town: (t, ph, rr) => { const block = Math.floor(t * 34 + ph[0]); const r2 = Math.abs(Math.sin(block * 12.9898 + ph[1]) * 43758.5453) % 1; return 0.35 + 0.45 * r2; },
};
const HEIGHT = { mountains: 1.35, hills: 1, plain: 0.55, water: 0.6, town: 0.7 }[form] ?? 1;
// a plain with mountains on its horizon: rolling rows inside (its pale upper part shows as misty peaks on the route; the look the student picked)
const rowForm = (n) => form === 'plain-mountains' ? 'hills' : form === 'town' && n < 4 ? 'plain' : BEACH ? 'hills' : CITY ? 'town' : form;
const rowHeight = (n) => form === 'plain-mountains' ? 1 : form === 'town' && n < 4 ? 0.7 : CITY ? 1.25 - n * 0.08 : BEACH ? 1 : HEIGHT;
// three torn-paper ridges in the Moment's colours, the same as around its stop on the home route
const ridgeOf = (f, w, h, seed) => {
  const rr = rng(seed), ph = [rr() * 6, rr() * 6, rr() * 6], prof = PROFILE[f] || PROFILE.hills;
  return P2.fromDrawing((g) => {
    const pts = [[-w / 2, 0]];
    for (let i = 0; i <= 180; i++) { const t = i / 180; pts.push([-w / 2 + t * w, Math.max(0.3, h * prof(t, ph, rr))]); }
    pts.push([w / 2, 0]); D.poly(g, pts);
  }, { w: w + 1, h: h * 1.05, res: 5, name: 'ridge' });
};
(INDOOR ? [] : BEACH ? [[-40, 9, 0, 150, 0.16], [-36, 6, 1, 140, 0.08]] : LAKE ? [[-45, 15, 0, 170, 0.22], [-40.5, 10, 1, 160, 0.12]] : [[-40, 26, 0, 150, 0.16], [-32, 21, 0, 140, 0.04], [-25, 17, 1, 128, 0], [-19, 12.5, 2, 124, 0], [-13.6, 8, 3, 120, 0]]).forEach(([z0, hgt, k, w, lift], n) => { const z = z0 - (z0 > -30 ? BACK : BACK / 2);
  // in a town only the nearest row is rooftops; the rows behind stay low hills
  const ridge = H.popup(ridgeOf(rowForm(n), w, hgt * rowHeight(n), seedOf(M.id) + n + 1), (Pc) => {
    const c = CITY ? P2.mix(['#5b6178', '#4c5168', '#424760', '#383c52', '#2f3346'][n], P.hills[k], 0.15) : P.hills[k];
    Pc.gradient(P2.shade(c, 0.08 + lift), P2.shade(c, -0.1 + lift), Math.PI / 2);
    Pc.marks('dot', { color: P2.shade(c, -0.3), alpha: 0.25, size: 0.025, density: 0.4 });
    if (CITY) {   // lit windows, more of them in the nearer rows
      const wr = rng(seedOf(M.id) + 200 + n), { box } = Pc;
      Pc.layer((g) => { for (let x = box.x0 + 1; x < box.x1 - 1; x += 1.1) for (let y = 1; y < box.h * 0.85; y += 1.3) if (wr() < 0.22 + n * 0.05) g.fillRect(x, y, 0.45, 0.6); }, '#f6d58a', { depth: 0.3, shadow: 0 });
    }
    Pc.rim({ color: P.rim });
  }, { x: 0, z, res: z < -30 ? 0.4 : 0.6 });
  if (n >= 2) SKYLINE.push(ridge.group);   // the nearer ranges: the curve you see (the far pale ones run off the top)
});
// small cut-paper trees on the nearest ridge line, as on the home route
r = rng(seedOf(M.id) + 9);
const tree = (s) => P2.fromDrawing((g) => { D.poly(g, [[-0.5 * s, 0], [0.5 * s, 0], [0, 2.3 * s]]); D.rect(g, -0.06 * s, 0, 0.12 * s, 0.4 * s); }, { w: s * 1.2, h: s * 2.4, name: 'tree' });
if (LAKE) for (let i = 0; i < 70; i++) {   // the far shore: a dark line of trees along the water
  const s = 0.7 + r() * 0.9, x = -72 + i * 2.1 + (r() - 0.5) * 1.2;
  H.popup(tree(s), (Pc) => { Pc.fill(P2.shade(P.hills[3], -0.18)); }, { x, z: -37.2 - r() * 1.2, res: 0.4 });
}
const acacia = (s) => P2.fromDrawing((g) => { D.rect(g, -0.1 * s, 0, 0.2 * s, 1.5 * s); D.poly(g, [[-0.1 * s, 1.1 * s], [-0.7 * s, 1.75 * s], [-0.55 * s, 1.8 * s], [0, 1.3 * s]]); D.ell(g, 0, 1.85 * s, 1.7 * s, 0.38 * s); }, { w: s * 3.6, h: s * 2.4, name: 'acacia' });
if (SAVANNA) for (let i = 0; i < 9; i++) {   // the savannah: a few flat-topped acacias standing far apart on the open plain
  const far = i >= 5, s = far ? 1.3 + r() * 0.6 : 2 + r() * 0.9, x = far ? -50 + (i - 5) * 26 + (r() - 0.5) * 8 : -46 + i * 24 + (r() - 0.5) * 8;
  H.popup(acacia(s), (Pc) => { Pc.gradient(P2.shade(P.hills[3], 0.04), P2.shade(P.hills[3], -0.16), 0); Pc.rim(); }, { x, z: (far ? -21 - r() * 3 : -12 - r() * 3) - BACK / 2, sway: 0.2 });
}
for (let i = 0; i < (INDOOR || BEACH || CITY || LAKE || SAVANNA ? 0 : 22); i++) {
  const far = i >= 14, s = far ? 0.9 + r() * 0.8 : 1.2 + r() * 1.6, x = -60 + (far ? (i - 14) * 16 : i * 9) + (r() - 0.5) * 6;
  const z = (far ? -22 - r() * 2 : -13 - r() * 2.5) - BACK;
  SKYLINE.push(...[].concat(H.popup(tree(s), (Pc) => { Pc.gradient(P2.shade(P.hills[3], 0.06), P2.shade(P.hills[3], -0.12), 0); Pc.rim(); }, { x, z, cross: true, sway: 0.3 })).map((h) => h.group));
}
for (const x of INDOOR || BEACH || CITY || LAKE || SAVANNA ? [] : [-44, -37, 38, 46]) H.popup(tree(1.6 + r() * 0.8), (Pc) => { Pc.gradient(P2.shade(P.hills[3], 0.04), P2.shade(P.hills[3], -0.14), 0); Pc.rim(); }, { x, z: 2 + r() * 3, cross: true, sway: 0.35 });
// what the photos show, in paper: willow branches framing the view, a bench facing the water, a pagoda on the far shore
const willow = (dir, reach, seed) => { const wr = rng(seed); return P2.fromDrawing((g) => {
  D.poly(g, [[-0.7, 0], [0.7, 0], [0.5, 8.5], [dir * 2.5, 12.6], [dir * reach, 14.2], [dir * reach, 14.7], [dir * 2.5, 13.3], [-0.4 * dir, 9.4], [-0.6, 0]]);   // trunk and its long arching branch
  // hanging fronds: chains of small leaves, longer towards the middle of the branch, swaying a little as they fall
  for (let x = 1.4; x < reach - 0.3; x += 0.7 + wr() * 0.5) {
    const top = 12.9 + (x / reach) * 1.5, len = 2.5 + Math.sin((x / reach) * Math.PI) * 5 + wr() * 2.5, bend = (wr() - 0.5) * 0.8;
    for (let y = 0, k = 0; y < len; y += 0.38, k++) { const t = y / len, w = 0.42 * (1 - t * 0.45); D.ell(g, dir * x + bend * t * t + (k % 2 ? 0.22 : -0.22) * (1 - t * 0.5), top - y, w, 0.5); }
  }
}, { w: reach * 2 + 3, h: 16, name: 'willow' }); };
if (WILLOW) {
  H.popup(willow(1, 17, seedOf(M.id) + 41), (Pc) => { Pc.gradient(P2.mix(P.hills[2], '#9aab5a', 0.35), P2.shade(P.hills[3], -0.12), Math.PI / 2); }, { x: -30, z: -3, sway: 0.25 });
  H.popup(willow(-1, 10, seedOf(M.id) + 43), (Pc) => { Pc.gradient(P2.mix(P.hills[2], '#9aab5a', 0.3), P2.shade(P.hills[3], -0.1), Math.PI / 2); }, { x: 31, z: -5, sway: 0.25 });
}
if (BENCH) H.popup(P2.fromDrawing((g) => { D.rect(g, -2.4, 1, 4.8, 0.28); D.rect(g, -2.4, 1.75, 4.8, 0.3); D.rect(g, -2.4, 2.35, 4.8, 0.3); for (const x of [-2.1, 1.9]) { D.rect(g, x, 0, 0.22, 2.7); } }, { w: 5, h: 2.8, name: 'bench' }),
  (Pc) => { Pc.gradient('#6a5440', '#4e3c2c', 0); Pc.rim(); }, { x: 17, z: LAKE ? -10 : -3, yaw: 0.08 });
if (PAGODA) H.popup(P2.fromDrawing((g) => { for (let i = 0; i < 4; i++) { const y = i * 1.5, w = 2.6 - i * 0.45; D.rect(g, -w * 0.55, y, w * 1.1, 1.1); D.poly(g, [[-w - 0.5, y + 1], [w + 0.5, y + 1], [w * 0.6, y + 1.55], [-w * 0.6, y + 1.55]]); } D.rect(g, -0.08, 6, 0.16, 1.4); }, { w: 7, h: 7.6, name: 'pagoda' }),
  (Pc) => { Pc.fill(P2.mix(P.hills[1], P.sky[0], 0.45)); }, { x: -24, z: LAKE ? -38.6 : -30, res: 0.4 });

// a restaurant's back wall at night, after the place's photo: dark paint, yellow-on-black wax-print panels, a tufted
// banquette along the bottom, a band of blue printed cloth, a fringe of thatch at the top, and the photo framed in the middle
function diningWall(Pc) {
  const { g } = Pc;
  Pc.gradient('#2f2a24', '#24201b', Math.PI / 2);
  Pc.marks('dot', { color: '#14110e', alpha: 0.25, size: 0.02, density: 0.3 });
  Pc.layer((gg) => { gg.fillRect(-75, 0, 150, 5.6); }, '#3c4238', { depth: 1.2, shadow: 0.5 });   // the banquette
  Pc.draw(() => {
    g.strokeStyle = 'rgba(20,22,18,0.55)'; g.lineWidth = 0.06;
    for (let x = -75; x < 75; x += 1.6) { g.beginPath(); g.moveTo(x, 0.4); g.lineTo(x + 1.6, 5.2); g.moveTo(x + 1.6, 0.4); g.lineTo(x, 5.2); g.stroke(); }
    g.fillStyle = 'rgba(14,15,12,0.7)'; for (let x = -75; x < 75; x += 1.6) for (const y of [0.4, 2.8, 5.2]) { g.beginPath(); g.ellipse(x, y, 0.09, 0.09, 0, 0, 7); g.fill(); }
  });
  Pc.layer((gg) => { gg.fillRect(-75, 5.6, 150, 0.45); }, '#6b4a33', { depth: 0.6 });
  const panels = [-40, -26, -13, 13, 26, 40];   // either side of the photo
  for (const px of panels) {
    Pc.layer((gg) => { gg.fillRect(px - 4.5, 7, 9, 13); }, '#191714', { depth: 0.7 });
    Pc.draw(() => {   // the wax print: ochre swirls in rows
      g.strokeStyle = 'rgba(176,140,62,0.5)'; g.lineWidth = 0.1; g.lineCap = 'round';
      for (let y = 7.8, k = 0; y < 19.8; y += 1.2, k++) for (let x = px - 3.9 + (k % 2) * 0.6; x < px + 4.1; x += 1.2) { g.beginPath(); g.arc(x, y, 0.42, 0.3, Math.PI * 1.7); g.stroke(); g.beginPath(); g.arc(x, y, 0.16, 0, Math.PI * 1.4); g.stroke(); }
    });
  }
  Pc.layer((gg) => { gg.fillRect(-75, 20.6, 150, 1.6); }, '#2d4a8c', { depth: 0.6 });   // printed cloth
  Pc.draw(() => { for (let x = -74.5, k = 0; x < 75; x += 1.4, k++) { g.fillStyle = k % 2 ? '#e0782a' : '#f2c230'; g.beginPath(); g.ellipse(x, 21.4, 0.42, 0.42, 0, 0, 7); g.fill(); g.fillStyle = '#2d4a8c'; g.beginPath(); g.ellipse(x, 21.4, 0.16, 0.16, 0, 0, 7); g.fill(); } });
  Pc.layer((gg) => { gg.beginPath(); gg.moveTo(-75, 24); gg.lineTo(75, 24); gg.lineTo(75, 22.6); for (let x = 75; x >= -75; x -= 0.7) gg.lineTo(x, 22.2 - ((x * 7.3) % 1 + 1) % 1 * 0.9); gg.closePath(); gg.fill(); }, '#a8834f', { depth: 1, shadow: 0.5 });   // thatch
  if (wallPhoto) {
    const img = wallPhoto.img, H2 = 12, W2 = Math.min(30, H2 * img.width / img.height), x0 = -W2 / 2, y0 = 7.4;
    Pc.layer((gg) => { gg.fillRect(x0 - 0.7, y0 - 0.7, W2 + 1.4, H2 + 1.4); }, '#4a3020', { depth: 1 });
    Pc.draw(() => { g.save(); g.translate(x0, y0 + H2); g.scale(1, -1); g.drawImage(img, 0, 0, W2, H2); g.restore(); });
  }
  Pc.innerShade('#100b08', { alpha: 0.35, blurPx: 22 });
}
// the pieces whose outline is this Moment's cut-out on the home route (a restaurant: the served table, its chairs, its lamp)
const OUTSIDE = [];
// a quiet room's back wall: soft plaster in the photo's colours over a painted wainscot, one tall window with the sky of
// the hour (the land outside by day, a moon by night) and a curtain, the place's own photo framed, a shelf of books
function quietWall(Pc) {
  const { g } = Pc, plaster = P2.mix('#efe5d3', ROOM.wall, 0.18), wain = P2.mix('#7d8a72', ROOM.cloth[0] || '#7d8a72', 0.25), frame = '#8a6446';
  Pc.gradient(P2.shade(plaster, 0.03), P2.shade(plaster, -0.06), Math.PI / 2);
  Pc.marks('dot', { color: P2.shade(plaster, -0.2), alpha: 0.14, size: 0.02, density: 0.3 });
  Pc.layer((gg) => { gg.fillRect(-75, 0, 150, 6); }, wain, { depth: 1, shadow: 0.4 });
  Pc.layer((gg) => { gg.fillRect(-75, 6, 150, 0.4); }, frame, { depth: 0.6 });
  const wx = -15, wy = 8, ww = 13, wh = 12;
  Pc.layer((gg) => { gg.fillRect(wx - 0.6, wy - 0.6, ww + 1.2, wh + 1.2); }, frame, { depth: 1 });
  Pc.draw(() => {
    const sky = g.createLinearGradient(0, wy + wh, 0, wy);
    if (NIGHT_IN) { sky.addColorStop(0, '#24345c'); sky.addColorStop(1, '#4a5984'); } else { sky.addColorStop(0, P2.mix(P.sky[1], '#ffffff', 0.25)); sky.addColorStop(1, P.sky[0]); }
    g.fillStyle = sky; g.fillRect(wx, wy, ww, wh);
    if (NIGHT_IN) {
      g.fillStyle = '#f1e2b6'; g.beginPath(); g.arc(wx + ww * 0.7, wy + wh * 0.74, 1.1, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,246,216,.85)'; for (const [a, b] of [[0.2, 0.82], [0.36, 0.6], [0.5, 0.9], [0.86, 0.45], [0.14, 0.42]]) { g.beginPath(); g.arc(wx + ww * a, wy + wh * b, 0.09, 0, 7); g.fill(); }
    } else for (const [k, hgt] of [[1, 3.2], [2, 2.2]]) {   // the land outside, two soft ridges
      g.fillStyle = P.hills[k]; g.beginPath(); g.moveTo(wx, wy); for (let t = 0; t <= ww; t += 0.5) g.lineTo(wx + t, wy + hgt + Math.sin(t * 0.45 + k) * 0.8); g.lineTo(wx + ww, wy); g.fill();
    }
    g.fillStyle = frame; g.fillRect(wx + ww / 2 - 0.12, wy, 0.24, wh); g.fillRect(wx, wy + wh * 0.55, ww, 0.24);
  });
  const curtain = P2.mix(ROOM.cloth[1] || '#c4963f', '#efe5d3', 0.45);
  Pc.layer((gg) => { gg.beginPath(); gg.moveTo(wx - 2.6, wy + wh + 1); gg.lineTo(wx - 0.3, wy + wh + 1); gg.quadraticCurveTo(wx - 1.4, wy + wh * 0.5, wx - 0.2, wy - 0.6); gg.lineTo(wx - 2.8, wy - 0.6); gg.closePath(); gg.fill(); }, curtain, { depth: 1.2, shadow: 0.5 });
  if (wallPhoto) {
    const img = wallPhoto.img, H2 = 8, W2 = Math.min(14, H2 * img.width / img.height), x0 = 5, y0 = 9;
    Pc.layer((gg) => { gg.fillRect(x0 - 0.6, y0 - 0.6, W2 + 1.2, H2 + 1.2); }, '#4a3020', { depth: 1 });
    Pc.draw(() => { g.save(); g.translate(x0, y0 + H2); g.scale(1, -1); g.drawImage(img, 0, 0, W2, H2); g.restore(); });
  }
  const sx = wallPhoto ? 24 : 6, sy = 12, books = ['#6b3550', '#3f4c6b', '#c4963f', '#5f6e4a', '#8a3a2c', '#3f4c6b', '#c4963f'];
  Pc.layer((gg) => { gg.fillRect(sx, sy, 9, 0.4); }, frame, { depth: 1, shadow: 0.5 });
  let bx = sx + 0.6;
  books.forEach((c, k) => { const w = 0.5 + ((k * 37) % 5) * 0.08, hgt = 1.6 + ((k * 53) % 7) * 0.12, x = bx; Pc.layer((gg) => { gg.fillRect(x, sy + 0.4, w, hgt); }, c, { depth: 0.6, shadow: 0.3 }); bx += w + 0.08; });
  Pc.innerShade(NIGHT_IN ? '#2a1a12' : '#6b5a44', { alpha: NIGHT_IN ? 0.35 : 0.2, blurPx: 20 });
}
// indoors: a room. A cream back wall with a window onto soft hills, a shelf of pots, a table and a warm lamp.
if (INDOOR) {
  const wall = ROOM.wall;
  H.popup(P2.shape.rect(150, 24), (Pc) => {
    const { g } = Pc;
    if (DINING) { diningWall(Pc); return; }
    if (QUIET) { quietWall(Pc); return; }
    Pc.gradient(P2.shade(wall, 0.04), P2.shade(wall, -0.08), Math.PI / 2);
    Pc.marks('dot', { color: P2.shade(wall, -0.25), alpha: 0.18, size: 0.02, density: 0.3 });
    if (wallPhoto) {
      // the place's own photo, hung large in a dark wooden frame in the middle of the wall
      const img = wallPhoto.img, H2 = 15, W2 = Math.min(40, H2 * img.width / img.height), x0 = -W2 / 2, y0 = 5.5;
      Pc.layer((gg) => { gg.fillRect(x0 - 0.9, y0 - 0.9, W2 + 1.8, H2 + 1.8); }, P2.shade(ROOM.wood, -0.35), { depth: 1 });
      Pc.draw(() => {
        g.save(); g.translate(x0, y0 + H2); g.scale(1, -1);   // the card's units are y-up: draw the photo the right way up
        g.drawImage(img, 0, 0, W2, H2); g.restore();
      });
    }
    for (const wx of wallPhoto ? [-52, 52] : [-30, 0, 30]) {   // windows onto the Moment's own hills (to the sides when the photo hangs in the middle)
      Pc.layer((gg) => { gg.fillRect(wx - 6.5, 8, 13, 11); }, '#7a5236', { depth: 0.8 });
      Pc.draw(() => {
        const sky = g.createLinearGradient(0, 19, 0, 9); sky.addColorStop(0, P.sky[0]); sky.addColorStop(1, P.sky[1]);
        g.fillStyle = sky; g.fillRect(wx - 6, 8.5, 12, 10);
        g.fillStyle = P.hills[1]; g.beginPath(); g.moveTo(wx - 6, 8.5); for (let t = 0; t <= 12; t += 0.5) g.lineTo(wx - 6 + t, 11.5 + Math.sin(t * 0.7 + wx) * 1.1); g.lineTo(wx + 6, 8.5); g.fill();
        g.fillStyle = P.hills[3]; g.beginPath(); g.moveTo(wx - 6, 8.5); for (let t = 0; t <= 12; t += 0.5) g.lineTo(wx - 6 + t, 10 + Math.sin(t * 1.1 + wx * 2) * 0.6); g.lineTo(wx + 6, 8.5); g.fill();
        g.fillStyle = '#7a5236'; g.fillRect(wx - 0.12, 8.5, 0.24, 10); g.fillRect(wx - 6, 13.4, 12, 0.24);
      });
    }
    Pc.innerShade('#6b5a44', { alpha: 0.25, blurPx: 18 });
  }, { x: 0, z: -18, res: 0.5 });
  // a shelf of pots against the wall
  const shelfPts = P2.fromDrawing((g) => {
    D.rect(g, -9, 0, 0.3, 9); D.rect(g, 8.7, 0, 0.3, 9); D.rect(g, -9, 0, 18, 0.3); D.rect(g, -9, 4.4, 18, 0.3); D.rect(g, -9, 8.7, 18, 0.3);
    for (const [bx, y, bw, bh] of [[-7, 0.3, 0.7, 1.4], [-4.6, 0.3, 0.9, 1.1], [-2, 0.3, 0.6, 1.8], [1.2, 0.3, 1, 1.2], [4.4, 0.3, 0.7, 1.6], [7, 0.3, 0.6, 1.1], [-6, 4.7, 0.8, 1.3], [-2.8, 4.7, 0.6, 2], [0.6, 4.7, 1, 1], [3.8, 4.7, 0.7, 1.5], [6.6, 4.7, 0.8, 1.2]])
      D.poly(g, [[bx - bw * 0.7, y], [bx + bw * 0.7, y], [bx + bw, y + bh * 0.6], [bx + bw * 0.5, y + bh], [bx - bw * 0.5, y + bh], [bx - bw, y + bh * 0.6]]);
  }, { w: 18.4, h: 9.3, name: 'shelf' });
  if (!DINING && !QUIET) H.popup(shelfPts, (Pc) => { Pc.fill('#8a5a3a'); Pc.marks('hatch', { color: '#5e3c25', alpha: 0.3, size: 0.05 }); Pc.rim(); }, { x: -34, z: -15.5 });
  if (DINING) {
    // dining tables: a tabletop with a cloth hanging down in the photo's colours, a woven hem, legs below; a chair
    // either side. The middle table carries the dish (one connected cut-out: the plate stands on the tabletop).
    const TOP = 3.6, HEM = 0.9, Wt = 3.7;
    const PLATES = [-1.7, 1.7], CANDLE = 2.9;   // side tables: two places set; every table: a candle in a bottle
    const plate = (g, px) => { D.ell(g, px, TOP + 0.08, 1.15, 0.22); D.ell(g, px, TOP + 0.22, 0.85, 0.2); };
    const candle = (g, cx) => { D.poly(g, [[cx - 0.28, TOP - 0.05], [cx + 0.28, TOP - 0.05], [cx + 0.28, TOP + 1.0], [cx + 0.11, TOP + 1.35], [cx + 0.11, TOP + 1.6], [cx - 0.11, TOP + 1.6], [cx - 0.11, TOP + 1.35], [cx - 0.28, TOP + 1.0]]); D.rect(g, cx - 0.13, TOP + 1.55, 0.26, 0.85); D.ell(g, cx, TOP + 2.68, 0.2, 0.32); };
    const table = (g, set = true) => { D.poly(g, [[-Wt, TOP], [Wt, TOP], [Wt + 0.25, HEM], [-Wt - 0.25, HEM]]); D.rect(g, -3.2, 0, 0.3, HEM + 0.1); D.rect(g, 2.9, 0, 0.3, HEM + 0.1); if (set) PLATES.forEach((px) => plate(g, px)); candle(g, set ? CANDLE : -CANDLE); };
    let dish = null;
    if (dishPhoto) {
      const o = dishPhoto.f.aiResult.outline, img = dishPhoto.img, xs = o.map((p) => p[0]), ys = o.map((p) => p[1]);
      const bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
      const ar = ((bx1 - bx0) * img.width) / ((by1 - by0) * img.height), dw = Math.min(5.2, 3.2 * Math.sqrt(ar)), dh = dw / ar;
      const poly = o.map(([x, y]) => [((x - bx0) / (bx1 - bx0) - 0.5) * dw, TOP - 0.25 + (1 - (y - by0) / (by1 - by0)) * dh]);
      dish = { poly, img, sW: dw / (bx1 - bx0), sH: dh / (by1 - by0), bx0, by0, dw, dh };
    }
    const clothPaint = (withDish) => (Pc) => {
      const { g } = Pc;
      Pc.fill('#5e3c25');
      const clothPath = (gg) => { gg.beginPath(); gg.moveTo(-Wt, TOP); gg.lineTo(Wt, TOP); gg.lineTo(Wt + 0.25, HEM); gg.lineTo(-Wt - 0.25, HEM); gg.closePath(); };
      Pc.layer((gg) => { clothPath(gg); gg.fill(); }, '#b8303a', { depth: 0.9 });
      Pc.draw(() => {   // red and black gingham
        g.save(); clothPath(g); g.clip();
        g.fillStyle = 'rgba(30,14,16,0.42)'; for (let x = -Wt - 0.3; x < Wt + 0.3; x += 0.5) g.fillRect(x, HEM, 0.25, TOP - HEM);
        for (let y = HEM; y < TOP; y += 0.5) g.fillRect(-Wt - 0.3, y, Wt * 2 + 0.6, 0.25);
        g.fillStyle = 'rgba(250,244,236,0.35)'; for (let x = -Wt - 0.3; x < Wt + 0.3; x += 1) g.fillRect(x + 0.6, HEM, 0.04, TOP - HEM);
        g.restore();
      });
      // the places set on top: woven mats, black plates, a candle in a green bottle
      const sideTable = !withDish;
      for (const px of sideTable ? PLATES : []) {
        Pc.layer((gg) => { gg.beginPath(); gg.ellipse(px, TOP + 0.08, 1.15, 0.22, 0, 0, 7); gg.fill(); }, '#c9a46a', { depth: 0.4, shadow: 0.2 });
        Pc.layer((gg) => { gg.beginPath(); gg.ellipse(px, TOP + 0.22, 0.85, 0.2, 0, 0, 7); gg.fill(); }, '#232120', { depth: 0.5, shadow: 0.3 });
      }
      const cx = sideTable ? CANDLE : -CANDLE;
      Pc.layer((gg) => { gg.fillRect(cx - 0.3, TOP - 0.05, 0.6, 1.66); }, '#7f9a8c', { depth: 0.5, shadow: 0.2 });
      Pc.layer((gg) => { gg.fillRect(cx - 0.14, TOP + 1.55, 0.28, 0.86); }, '#f6efe0', { depth: 0.4, shadow: 0.1 });
      Pc.layer((gg) => { gg.beginPath(); gg.ellipse(cx, TOP + 2.68, 0.2, 0.32, 0, 0, 7); gg.fill(); }, '#f7b53c', { depth: 0.3, shadow: 0 });
      Pc.layer((gg) => { gg.beginPath(); gg.ellipse(cx, TOP + 2.62, 0.09, 0.17, 0, 0, 7); gg.fill(); }, '#fff0b8', { depth: 0.2, shadow: 0 });
      if (withDish && dish) Pc.draw(() => {
        g.save(); g.beginPath(); dish.poly.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip();
        g.translate(-dish.dw / 2 - dish.bx0 * dish.sW, TOP - 0.25 + dish.dh + dish.by0 * dish.sH); g.scale(1, -1);
        g.drawImage(dish.img, 0, 0, dish.sW, dish.sH); g.restore();
      });
      Pc.rim();
    };
    const tableShape = P2.fromDrawing(table, { w: 8.2, h: TOP + 3.1, name: 'dining table' });
    const servedShape = dish ? P2.fromDrawing((g) => { table(g, false); D.poly(g, dish.poly); }, { w: Math.max(8.2, dish.dw + 0.4), h: TOP + Math.max(dish.dh, 2.9) + 0.2, name: 'table with the dish' }) : tableShape;
    // a chair seen from the side: the back post on the side away from the table, a seat, a front leg
    // a bentwood chair from the side: splayed legs, a seat, the back post curving up into a round top rail
    const chair = (flip) => P2.fromDrawing((g) => {
      const s = flip ? -1 : 1, P = (pts) => D.poly(g, pts.map(([x, y]) => [x * s, y]));
      P([[-1.05, 0], [-0.82, 0], [-0.7, 2.05], [-0.95, 2.05]]); P([[0.82, 0], [1.05, 0], [0.95, 2.05], [0.7, 2.05]]);   // legs
      D.rect(g, -1.15, 2, 2.3, 0.28);                                                                                     // seat
      P([[-1.12, 2.1], [-0.88, 2.1], [-1.05, 4.2], [-1.32, 4.2]]);                                                         // back post
      D.ell(g, -0.95 * s, 4.35, 0.75, 0.26);                                                                             // top rail
      P([[-1.0, 2.9], [-0.15, 2.9], [-0.15, 3.05], [-1.0, 3.05]]);                                                          // a stretcher
    }, { w: 2.8, h: 4.8, name: 'bentwood chair' });
    const wood = (Pc) => { Pc.gradient('#d4a46a', '#a3703f', 0.3); Pc.rim(); }, white = (Pc) => { Pc.gradient('#f4efe6', '#d8d0c2', 0.3); Pc.rim(); };
    // a woven straw pendant lamp above each table: a cord, a wide shade with a fringed hem
    const HANG = 9;   // the shade's hem, high above the table; the cord runs up out of view
    const pendant = P2.fromDrawing((g) => { D.rect(g, -0.04, HANG + 1.6, 0.08, 7); g.beginPath(); g.moveTo(-0.5, HANG + 1.75); g.quadraticCurveTo(-2.3, HANG + 1.4, -2.6, HANG + 0.2); for (let x = -2.6; x <= 2.6; x += 0.26) g.lineTo(x, HANG + ((Math.round((x + 2.6) / 0.26) % 2) ? -0.25 : 0.1)); g.lineTo(2.6, HANG + 0.2); g.quadraticCurveTo(2.3, HANG + 1.4, 0.5, HANG + 1.75); g.closePath(); g.fill(); }, { w: 5.6, h: HANG + 8.8, name: 'straw pendant' });
    const straw = (Pc) => { Pc.gradient('#d8b475', '#a8834f', Math.PI / 2); Pc.marks('hatch', { color: '#7a5a34', alpha: 0.35, size: 0.05 }); Pc.rim(); };
    TABLES.forEach(([x, z], k) => {
      const keep = (h) => { if (k === 1) OUTSIDE.push(...[].concat(h).map((x) => x.group).filter(Boolean)); };   // the served table is the stop's cut-out on the route
      keep(H.popup(chair(false), k === 0 ? white : wood, { x: x - 4.9, z: z - 0.6, yaw: 0 }));
      keep(H.popup(k === 1 ? servedShape : tableShape, clothPaint(k === 1), { x, z, yaw: 0 }));
      keep(H.popup(chair(true), wood, { x: x + 4.9, z: z - 0.6, yaw: 0 }));
      keep(H.popup(pendant, straw, { x, z: z - 1.4, sway: 0.15 }));
      H.lamp(x + (k === 1 ? -CANDLE : CANDLE), TOP + 2.7, z + 0.4);   // the candle's light on the cloth
    });
  }
  if (QUIET) {
    const TOP = 3.4, Wt = 6.5, TZ = -9.5, LX = Wt - 1.3;
    // each object photo stands on the tabletop, cut along the AI's outline (or as a print until it is read)
    const objs = ON_TABLE.map((x, k, all) => {
      const img = x.img, traced = Array.isArray(x.f.aiResult?.outline) && x.f.aiResult.outline.length >= 8, o = traced ? x.f.aiResult.outline : PRINT;
      const xs = o.map((q) => q[0]), ys = o.map((q) => q[1]), bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
      const ar = ((bx1 - bx0) * img.width) / ((by1 - by0) * img.height);
      let dh = 2.8, dw = dh * ar; if (dw > 4) { dw = 4; dh = dw / ar; }
      const cx = all.length === 1 ? -1.2 : -Wt + 2.2 + k * ((2 * Wt - 6) / (all.length - 1));
      const poly = o.map(([px, py]) => [cx + ((px - bx0) / (bx1 - bx0) - 0.5) * dw, TOP - 0.05 + (1 - (py - by0) / (by1 - by0)) * dh]);
      return { poly, img, sW: dw / (bx1 - bx0), sH: dh / (by1 - by0), bx0, by0, dw, dh, cx, print: !traced };
    });
    const lamp = (g) => {   // a desk lamp at the table's end: base, two arms, a shade tipped toward the table
      D.ell(g, LX, TOP + 0.12, 0.7, 0.16);
      D.poly(g, [[LX - 0.08, TOP + 0.1], [LX + 0.08, TOP + 0.1], [LX - 0.9, TOP + 2.4], [LX - 1.06, TOP + 2.32]]);
      D.poly(g, [[LX - 1.06, TOP + 2.32], [LX - 0.9, TOP + 2.4], [LX - 1.9, TOP + 3.3], [LX - 2.04, TOP + 3.2]]);
      D.poly(g, [[LX - 2.3, TOP + 3.5], [LX - 1.4, TOP + 3.0], [LX - 1.9, TOP + 2.1], [LX - 2.9, TOP + 2.6]]);
    };
    const tableShape = P2.fromDrawing((g) => {
      D.rect(g, -Wt, TOP - 0.4, 2 * Wt, 0.4); D.rect(g, -Wt + 0.4, 0, 0.32, TOP - 0.38); D.rect(g, Wt - 0.72, 0, 0.32, TOP - 0.38); D.rect(g, -Wt + 0.4, TOP - 1.0, 2 * Wt - 0.8, 0.22);
      lamp(g); objs.forEach((o) => D.poly(g, o.poly));
    }, { w: 2 * Wt + 0.4, h: TOP + 3.9, res: 50, name: 'room table' });
    const tablePaint = (Pc) => {
      const { g } = Pc;
      Pc.gradient('#b88a5c', '#8a6446', Math.PI / 2);
      Pc.marks('hatch', { color: '#6b4a33', alpha: 0.16, size: 0.05 });
      Pc.layer((gg) => { gg.fillRect(-Wt, TOP - 0.4, 2 * Wt, 0.4); }, '#c99a6a', { depth: 0.5, shadow: 0.2 });
      Pc.layer((gg) => lamp(gg), '#2f3a33', { depth: 0.6, shadow: 0.3 });
      objs.forEach((o) => Pc.draw(() => {
        g.save(); g.beginPath(); o.poly.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip();
        if (o.print) { g.fillStyle = '#fbf7ef'; g.fill(); }
        g.translate(o.cx - o.dw / 2 - o.bx0 * o.sW, TOP - 0.05 + o.dh + o.by0 * o.sH); g.scale(1, -1);
        g.drawImage(o.img, 0, 0, o.sW, o.sH); g.restore();
      }));
      Pc.rim();
    };
    const chair = (flip) => P2.fromDrawing((g) => {
      const s = flip ? -1 : 1, Q = (pts) => D.poly(g, pts.map(([x, y]) => [x * s, y]));
      Q([[-1.05, 0], [-0.82, 0], [-0.7, 2.05], [-0.95, 2.05]]); Q([[0.82, 0], [1.05, 0], [0.95, 2.05], [0.7, 2.05]]);
      D.rect(g, -1.15, 2, 2.3, 0.28); Q([[-1.12, 2.1], [-0.88, 2.1], [-1.05, 4.3], [-1.3, 4.3]]); Q([[-1.32, 3.7], [-0.6, 3.7], [-0.6, 4.3], [-1.32, 4.3]]);
    }, { w: 2.8, h: 4.6, name: 'chair' });
    const wood = (Pc) => { Pc.gradient('#c89c6c', '#9a7048', 0.3); Pc.rim(); };
    OUTSIDE.push(...[
      H.popup(tableShape, tablePaint, { x: 0, z: TZ, yaw: 0 }),
      H.popup(chair(false), wood, { x: -Wt - 1.7, z: TZ - 0.5, yaw: 0 }),
      H.popup(chair(true), wood, { x: Wt + 1.7, z: TZ - 0.5, yaw: 0 }),
    ].flatMap((h) => [].concat(h).map((x) => x.group)).filter(Boolean));
    H.lamp(LX - 2.2, TOP + 2.6, TZ + 0.5);   // the desk lamp, lit in the evening
  }
}

// the fragments, spread along the walk from left to right
let slot = 0;
const nextSpot = () => { const i = slot++, x = -22 + (i % 8) * 6.4 + (r() - 0.5) * 2, z = (i % 2 ? -1.5 : -6) + (r() - 0.5) * 2; return { x, z, yaw: (r() - 0.5) * 0.5 }; };
const photoPaint = (img) => (Pc) => {
  const { g, box } = Pc, ppu = 1 / Pc.px, b = 0.3, bottom = 0.7;
  Pc.fill(CREAM);
  if (img) Pc.draw(() => {
    const w = box.w - b * 2, hh = box.h - b - bottom, s = Math.max(w / img.width, hh / img.height), sw = w / s, sh = hh / s;
    g.save(); g.translate(box.x0 + b, box.y1 - b); g.scale(1, -1);
    g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, w, hh); g.restore();
  });
  Pc.innerShade('#6c5a44', { alpha: 0.15, blurPx: 6 }); Pc.rim();
};
for (const { f, img } of photos) {
  if (INDOOR && wallPhoto && f === wallPhoto.f) continue;   // it hangs on the wall
  if (dishPhoto && f === dishPhoto.orig) continue;           // it is served on the middle table
  if (ON_TABLE.some((x) => x.f === f)) continue;              // it stands on the room's table
  // an object (a dish, a ticket, a cup) is cut out of its photo along the outline the AI traced: a paper cut-out
  const outline = f.aiResult?.outline;
  if (img && f.imageKind === 'object' && Array.isArray(outline) && outline.length >= 8) {
    try {
      const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
      const bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
      const ar = ((bx1 - bx0) * img.width) / ((by1 - by0) * img.height), W3 = Math.min(10, Math.max(6.5, 5.5 * Math.sqrt(ar))), H3 = W3 / ar;   // a hand-sized cut-out, larger than the prints
      const toCard = ([x, y]) => [((x - bx0) / (bx1 - bx0) - 0.5) * W3, (1 - (y - by0) / (by1 - by0)) * H3];
      const pts = P2.fromDrawing((g) => { D.poly(g, outline.map(toCard)); }, { w: W3 + 0.4, h: H3 + 0.3, res: Math.max(20, 120 / H3), name: 'object cut-out' });
      if (pts && pts.length >= 4) {
        H.popup(pts, (Pc) => {
          const { g } = Pc;
          Pc.fill('#fbf7ef');
          Pc.draw(() => {
            // the whole photo, scaled so the outlined object fills the card; the cut keeps only the object
            const sW = W3 / (bx1 - bx0), sH = H3 / (by1 - by0);
            g.save(); g.translate(-W3 / 2 - bx0 * sW, H3 + by0 * sH); g.scale(1, -1);
            g.drawImage(img, 0, 0, sW, sH); g.restore();
          });
          Pc.rim();
        }, DINING ? { x: TABLES[1][0], z: TABLES[1][1] + 0.35, base: 3.6 } : { ...nextSpot(), z: -3 - r() * 2 });   // served on the middle table
        continue;
      }
    } catch (err) { console.warn('[scene] object cut-out skipped', err); }
  }
  const ar = img ? img.width / img.height : 4 / 3, w = ar >= 1 ? 7.2 : 5, h = w / ar + 0.7;
  H.popup(P2.shape.rect(w, h), photoPaint(img), { ...nextSpot(), z: -7 - r() * 2 });
  void f;
}
for (const q of quotes) {
  const lines = wrap(`“${q.text}”`, 24).slice(0, 4), h = 0.9 + lines.length * 0.62;
  H.popup(P2.roughen(P2.shape.rect(6.4, h), rng(seedOf(q.id)), { amp: 0.04 }), (Pc) => {
    Pc.fill(CREAM); Pc.marks('dot', { color: '#d8caa8', alpha: 0.4, size: 0.02, density: 0.3 });
    printText(Pc, lines, { x: -2.9, y: h - 0.55, size: 0.46, italic: true });
    if (q.speaker) printText(Pc, [`— ${q.speaker}`], { x: 2.9, y: 0.32, size: 0.3, color: '#5d5848', align: 'right' });
    Pc.innerShade('#8a7a58', { alpha: 0.22, blurPx: 6 }); Pc.rim();
  }, nextSpot());
}
for (const s of senses) {
  const label = `${s.senseKind ? `${s.senseKind} · ` : ''}${s.text}`.slice(0, 34), w = Math.max(3.4, label.length * 0.2 + 1.2);
  H.popup(P2.fromDrawing((g) => { D.poly(g, [[-w / 2, 0], [w / 2 - 0.35, 0], [w / 2, 0.6], [w / 2 - 0.35, 1.2], [-w / 2, 1.2]]); }, { w: w + 0.2, h: 1.3, name: 'tag' }), (Pc) => {
    const { g } = Pc;
    Pc.fill(s.senseKind === 'temperature' ? '#f0c9a4' : s.senseKind === 'smell' ? '#dcdcae' : '#e9d9b6');
    Pc.draw(() => { g.fillStyle = INK; g.beginPath(); g.arc(w / 2 - 0.6, 0.6, 0.1, 0, 7); g.fill(); });
    printText(Pc, [label], { x: -w / 2 + 0.25, y: 0.6, size: 0.36 });
    Pc.rim();
  }, nextSpot());
}
for (const snd of sounds) {
  const loud = Array.isArray(snd.loudness) && snd.loudness.length ? snd.loudness : Array.from({ length: 24 }, (_, i) => 0.4 + 0.4 * Math.abs(Math.sin(i * 0.7)));
  const leaf = P2.fromDrawing((g) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(1.3, 0.6, 1.2, 2.6, 0, 3.6); g.bezierCurveTo(-1.2, 2.6, -1.3, 0.6, 0, 0); g.fill(); D.rect(g, -0.05, 0, 0.1, 0.4); }, { w: 2.8, h: 3.8, name: 'leaf' });
  H.popup(leaf.map(([x, y]) => [x * 1.3, y * 1.3]), (Pc) => {
    const { g } = Pc;
    Pc.gradient('#7d9a62', '#5b7646', 0.1);
    Pc.draw(() => {
      g.strokeStyle = P2.rgba('#eee3c8', 0.75); g.lineCap = 'round'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(0, 0.2); g.lineTo(0, 3.45 * 1.3); g.stroke();
      loud.slice(0, 24).forEach((a, i) => { const y = (0.35 + i * 0.13) * 1.3, side = i % 2 ? 1 : -1, len = a * 1.3 * (1.05 - Math.abs(y / 1.3 - 1.6) * 0.35); g.lineWidth = 0.035; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(side * len * 0.5, y + 0.12, side * len, y + 0.32); g.stroke(); });
    });
    Pc.rim();
  }, { ...nextSpot(), cross: true, sway: 0.5 });
}
for (const w of words.slice(1)) {
  const lines = wrap(w.text, 26).slice(0, 5), h = 0.8 + lines.length * 0.62;
  H.popup(P2.shape.rect(6.6, h), (Pc) => {
    const { g, box } = Pc;
    Pc.fill(CREAM);
    Pc.draw(() => { g.strokeStyle = P2.rgba('#c9bba0', 0.8); g.lineWidth = 0.03; for (let y = box.y0 + 0.4; y < box.y1 - 0.3; y += 0.62) { g.beginPath(); g.moveTo(box.x0 + 0.25, y); g.lineTo(box.x1 - 0.25, y); g.stroke(); } });
    printText(Pc, lines, { x: -3.0, y: h - 0.5, size: 0.42 });
    Pc.rim();
  }, nextSpot());
}
// fresh grass along the front: slotted crosses that sway
r = rng(seedOf(M.id) + 21);
for (let i = 0; i < (INDOOR || CITY ? 0 : BEACH ? 5 : 10); i++) {
  const rr = rng(seedOf(M.id) + 30 + i);
  H.popup(P2.fromDrawing((g) => { for (let k = 0; k < 6; k++) { const x = -0.8 + k * 0.32, hh = 0.9 + rr() * 1.1, lean = (rr() - 0.5) * 0.5; D.poly(g, [[x - 0.1, 0], [x + 0.1, 0], [x + lean, hh]]); } D.rect(g, -0.9, 0, 1.8, 0.12); }, { w: 2.2, h: 2.2, name: 'tuft' }),
    (Pc) => { Pc.gradient(P.hills[1], P.hills[2], 0); Pc.rim(); }, { x: -40 + i * 9 + (r() - 0.5) * 4, z: 2 + r() * 4, cross: true, sway: 0.7, scale: 0.9 + r() * 0.5 });
}

// the things the fragments show or name, as paper pieces (moving ones go to paper-life once it exists)
const lifeQueue = [];
const lifeLater = new Proxy({}, { get: (_, k) => (...args) => lifeQueue.push([k, args]) });
const CUSTOMS = customPieces() && !INDOOR ? reads.map((x) => x.custom).filter(Boolean) : [];
// indoors there are no grazing animals; at a meal the plate and the grill are already the traced dish
// and the AI's own traced animal (or thing) on the ground stands in for the generic grazers
const SKIP = new Set([...(INDOOR || CUSTOMS.some((c) => c.place === 'ground' || c.place === 'water') ? ['animals'] : []), ...(DINING ? ['pottery', 'fire', 'books'] : []), ...(GOLDEN ? ['sun'] : [])]);
// a restaurant is built from its photo: no library pieces
addPieces(H, lifeLater, DINING || QUIET ? [] : ELEMENTS.filter((e) => !SKIP.has(e)), { P, r: rng(seedOf(M.id) + 77), ink: INK, RIVER_Z: LAKE ? () => -8.5 : RIVER_Z, customs: CUSTOMS, indoor: INDOOR });   // by a lake, the pieces stand on its near shore
document.documentElement.dataset.elements = [...ELEMENTS, ...CUSTOMS.map((c) => `custom:${c.name}`)].join(' ');   // for checking which pieces a scene has

H.start();

// ------------------------------------------------------------------------------------------------- movement
// The river: a strip of printed paper laid on the bank, its pattern flowing slowly; speed and glints follow the mood.
const THREE = H.THREE;
const FLOW = (LAKE ? 0.25 : 1) * ({ calm: 0.035, fresh: 0.06, warm: 0.025, blue: 0.02 }[mood] ?? 0.035);   // a lake barely moves
const water = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
  const deep = P.river ? P.river[0] : P2.mix(P2.mix(P.sky[1], '#6f93ab', 0.55), P.hills[3], 0.2), light = P.river ? P.river[1] : P2.mix(P.sky[0], '#ffffff', 0.55);
  g.fillStyle = deep; g.fillRect(0, 0, 512, 64);
  const rr = rng(seedOf(M.id) + 5);
  if (P.river) for (let i = 0; i < 46; i++) { g.fillStyle = P2.rgba(rr() < 0.75 ? light : P.sun, 0.35 + rr() * 0.4); const x = rr() * 512, y = 6 + rr() * 52, w = 40 + rr() * 110; g.beginPath(); g.ellipse(x, y, w / 2, 0.5 + rr() * 0.7, 0, 0, 7); g.fill(); }
  else for (let i = 0; i < 70; i++) { g.fillStyle = P2.rgba(rr() < 0.7 ? light : P.sun, 0.45 + rr() * 0.45); const x = rr() * 512, y = 6 + rr() * 52, w = 18 + rr() * 60; g.beginPath(); g.ellipse(x, y, w / 2, 1.2 + rr() * 1.6, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 1); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
if (BEACH) {
  // the sea: a wide printed sheet from the shore to the horizon, its waves rolling in; a foam line at the edge
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(150, 30), new THREE.MeshLambertMaterial({ map: water }));
  water.repeat.set(10, 6); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.03, -27); sea.receiveShadow = true; H.scene.add(sea);
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(150, 0.5, 300, 1), new THREE.MeshLambertMaterial({ color: '#fbf7ef' }));
  foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.05, -12.2); H.scene.add(foam);
  H.onStep((t) => { foam.position.z = -12.2 + Math.sin(t * 0.8) * 0.5; water.offset.y = (water.offset.y + 0.0008) % 1; });
}
if (LAKE) {
  // the lake: a wide, still printed sheet from the near shore to the far trees, a pale cut edge along the near shore
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), lr = rng(seedOf(M.id) + 6);
  const deep = P2.mix(P2.mix(P.sky[1], '#7d9aa8', 0.4), P.hills[2], 0.18), light = P2.mix(P.sky[0], '#ffffff', 0.5);
  const grad = g.createLinearGradient(0, 0, 0, 256); grad.addColorStop(0, P2.mix(deep, light, 0.55)); grad.addColorStop(1, deep); g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) { g.fillStyle = P2.rgba(light, 0.25 + lr() * 0.35); const y = lr() * 256; g.fillRect(lr() * 512, y, 30 + lr() * 140, 0.8 + (y / 256) * 1.2); }   // still water: long faint streaks
  const still = new THREE.CanvasTexture(c); still.wrapS = THREE.RepeatWrapping; still.repeat.set(3, 1); still.colorSpace = THREE.SRGBColorSpace;
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(170, 26), new THREE.MeshLambertMaterial({ map: still }));
  lake.rotation.x = -Math.PI / 2; lake.position.set(0, 0.03, -25); lake.receiveShadow = true; H.scene.add(lake);
  H.onStep((t, dt) => { still.offset.x -= dt * 0.004; });
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(170, 0.2), new THREE.MeshLambertMaterial({ color: '#fbf7ef' }));
  edge.rotation.x = -Math.PI / 2; edge.position.set(0, 0.04, -12); H.scene.add(edge);
}
if (STREAM) {
  const geo = new THREE.PlaneGeometry(132, 4.4, 264, 1), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setY(i, pos.getY(i) - (RIVER_Z(x) + 10.6)); }
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0.03, -10.6);
  const river = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: water }));
  river.receiveShadow = true; H.scene.add(river);
  // a pale cut edge along both banks
  for (const side of [-1, 1]) {
    const eg = new THREE.PlaneGeometry(132, 0.18, 264, 1), ep = eg.attributes.position;
    for (let i = 0; i < ep.count; i++) { const x = ep.getX(i); ep.setY(i, ep.getY(i) - (RIVER_Z(x) + 10.6) + side * 2.22); }
    eg.rotateX(-Math.PI / 2); eg.translate(0, 0.04, -10.6);
    H.scene.add(new THREE.Mesh(eg, new THREE.MeshLambertMaterial({ color: '#fbf7ef' })));
  }
}

// The living air, chosen by the Moment's mood; every kind fades between day and evening with the pull tab.
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 3.6, seed: seedOf(M.id) % 100000, wind: [1, 0.15] });
if (INDOOR) life.motes({ count: 70, colors: ['#fbf1d8', '#f3e2b8'], size: [0.02, 0.03], speed: [0.04, 0.1], rise: 0.02, height: [0.5, 3], near: 14, day: 1, night: 0.6 });   // dust in the lamplight
else if (!CITY) life.flock({ size: 5, every: mood === 'warm' ? 9 : 14, cross: 16, height: 3.4, span: 70, colors: ['#4a4038', '#5a5048'], day: 1, night: 1.6 });
if (!INDOOR) life.cloudShadows({ count: 4, alpha: 0.1, speed: 0.4, day: 1, night: 0 });
if (!INDOOR && !CITY) life.mist({ count: LAKE ? 16 : 8, y: 1.2, alpha: LAKE ? 0.2 : 0.12, color: P.sky[0], day: 0.7, night: 1.3 });
life.motes({ count: 22, colors: ['#fff6c8', '#ffe7a0'], glow: 0.8, size: [0.025, 0.04], height: [0.3, 1.8], near: 14, day: 0, night: 1 });   // fireflies at evening
if (INDOOR) { /* the room keeps its dust only */ } else if (mood === 'fresh') {
  life.flyers({ count: 6, colors: ['#f4e3a0', '#f7f1e2', '#e9c8c8'], size: 0.24, day: 1, night: 0 });
  life.fallers({ count: 14, cut: 'petal', colors: ['#f6e6e2', '#f2d8d4', '#fbf7ef'], size: [0.16, 0.24], day: 1, night: 0.3 });
} else if (mood === 'warm') {
  life.motes({ count: 50, colors: ['#d9a95a', '#e6bf7a'], size: [0.02, 0.035], speed: [0.12, 0.3], rise: 0.05, near: 14, day: 1, night: 0.6 });   // warm pollen, matte paper
} else if (mood === 'blue') {
  life.motes({ count: 30, colors: ['#e8f0ff', '#fff6c8'], glow: 0.7, size: [0.025, 0.04], near: 14, day: 0.8, night: 1.2 });
} else {
  life.motes({ count: 50, colors: ['#fbf7ef', '#f3ead6'], size: [0.02, 0.035], speed: [0.1, 0.25], near: 14, day: 1, night: 0.4 });
}
for (const [k, args] of lifeQueue) life[k](...args);
H.onStep((t, dt) => { life.update(dt, H.target); water.offset.x -= dt * FLOW; });

// ------------------------------------------------------------------------------------------------- walking sideways
const PAN = 24;
let pan = SNAP ? (QUIET ? 0 : -5) : QUIET ? 0 : -PAN * 0.6,   // a quiet room opens on its table
 goal = pan, shadowX = pan;
const pitch = 0.46, dist = 50, look = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', (e) => { if (reduced) return; look.tx = (e.clientX / innerWidth - 0.5) * 2; look.ty = (e.clientY / innerHeight - 0.5) * 2; });
H.setCameraController((time, dt, { camera, target, lights, fitShadow, setFocus, shadowAt }) => {
  pan += (goal - pan) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
  look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 3)); look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 3));
  const settle = reduced ? 0 : Math.max(0, 1 - time / 2.6), e = settle * settle * (3 - 2 * settle);   // a slow push in on opening
  // the picture for the route: a wider view from higher up, the sky, all the hills, the river and the pieces
  // a room keeps the inside view, so its postcard looks like the room you walk into
  const WIDE = SNAP && !INDOOR;
  const p = WIDE ? 0.4 : pitch + e * 0.22 + look.y * 0.05, d = WIDE ? 78 : dist + e * 10;
  target.set(pan + look.x * 1.5, WIDE ? 7 : 4.5, WIDE ? -12 : -10);
  camera.position.set(pan + Math.sin(time * 0.2) * 0.3 + look.x * 3, target.y + Math.sin(p) * d + Math.sin(time * 0.15) * 0.25, target.z + Math.cos(p) * d);
  camera.lookAt(target);
  setFocus(pan, 2, -5);
  if (Math.abs(pan - shadowX) > 3) { shadowX = pan; shadowAt.set(pan, 0, -6); fitShadow(lights, shadowAt); }
});
const panBy = (d) => { goal = Math.max(-PAN, Math.min(PAN, goal + d)); hideHint(); };
addEventListener('wheel', (e) => { e.preventDefault(); const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; panBy(d * 0.03); unlockSound(); }, { passive: false });
let swipe = null;
addEventListener('pointerdown', (e) => { unlockSound(); if (e.target.closest('button, textarea, .moment-card, .pulltab')) return; swipe = { x: e.clientX, y: e.clientY, g: goal }; });
addEventListener('pointermove', (e) => { if (!swipe) return; const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, d = Math.abs(dy) > Math.abs(dx) ? dy : dx; goal = Math.max(-PAN, Math.min(PAN, swipe.g - d * 0.06)); hideHint(); });
addEventListener('pointerup', () => { swipe = null; });
addEventListener('keydown', (e) => {
  if (e.target.closest?.('textarea')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); panBy(e.key === 'ArrowRight' ? 3 : -3); }
  if (e.key === 'Escape') foldBack();
});

// the pieces rise once the scene is on screen; Fold it back presses them flat, then the scene closes
H.cue(0.35, () => H.setOpen(true));
if (SNAP) {
  const key = `${M.fragments.map((f) => f.id).join(',')}|read${readOf(M).map((x) => `${x.version || 1}${x.outline ? "o" : ""}`).join("")}${customPieces() ? "|custom" : ""}|${place}|v19`;   // v9: black pictures from hidden frames are remade; v10: sunset light, traced animals
  // A browser may skip drawing a frame it thinks nobody sees, which would save an empty (black) picture: check the
  // picture has the scene's light paper in it before sending, and try again for a while; then give up (the route
  // keeps its drawn hills).
  const drawn = () => {
    const c = document.createElement('canvas'); c.width = 48; c.height = 36; const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(H.renderer.domElement, 0, 0, 48, 36);
    const d = g.getImageData(0, 0, 48, 36).data; let light = 0;
    // a frame that was not drawn is black; a dark scene (a candlelit room) is still well above that
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] + d[i + 1] + d[i + 2] > 60) light++;
    return light > 48 * 36 * 0.5;
  };
  // the outline of the route cut-out: the same frame drawn again with only those pieces, flat white on nothing; its
  // alpha is the mask, and the box (fractions of the picture) is where they sit in it
  const outsideMask = (pieces, below) => {   // below: everything under the pieces' top edge (a skyline), not only their outline
    const R = H.renderer, S = H.scene, el = R.domElement, keep = new Set(pieces), shown = new Map();
    S.children.forEach((c) => { shown.set(c, c.visible); c.visible = keep.has(c) || [...keep].some((g) => { let p = g.parent; while (p) { if (p === c) return true; p = p.parent; } return false; }); });
    const bg = S.background, fog = S.fog, white = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, toneMapped: false });
    S.background = new THREE.Color('#000000'); S.fog = null; S.overrideMaterial = white;
    R.render(S, H.camera);
    const W = el.width, Hh = el.height, c = document.createElement('canvas'); c.width = W; c.height = Hh;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(el, 0, 0);
    const img = g.getImageData(0, 0, W, Hh), d = img.data; let x0 = W, y0 = Hh, x1 = 0, y1 = 0;
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, a = d[i]; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a > 40 ? 255 : 0; if (a > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (below) for (let x = 0; x < W; x++) { let on = false; for (let y = 0; y < Hh; y++) { const i = (y * W + x) * 4; if (d[i + 3]) on = true; else if (on) d[i + 3] = 255; } }
    g.putImageData(img, 0, 0);
    S.overrideMaterial = null; S.background = bg; S.fog = fog; shown.forEach((v, ch) => { ch.visible = v; }); white.dispose();
    return x1 > x0 ? { canvas: c, box: [x0 / W, y0 / Hh, (x1 + 1) / W, (y1 + 1) / Hh, W / Hh] } : null;
  };
  let tries = 0;
  const take = () => {
    if (!drawn()) { if (++tries < 12) return setTimeout(take, 700); return parent.postMessage({ hither: 'snapshot-failed', moment: M.id }, location.origin); }
    H.renderer.domElement.toBlob((blob) => {
      const cut = OUTSIDE.length ? outsideMask(OUTSIDE, false) : null;
      const send = (mask) => parent.postMessage({ hither: 'snapshot', moment: M.id, key, blob, mask, box: cut && [...cut.box, DINING ? 1 : 0] }, location.origin);
      if (cut) cut.canvas.toBlob(send, 'image/png'); else send(null);
    }, 'image/jpeg', 0.86);
  };
  // the pieces rise row by row from the front (about 0.09 s a row, then the spring settles): wait until the last row,
  // the far ridges and sky, has stood up, so the postcard never catches cut-outs still lying flat
  setTimeout(take, 6500);
}
let folding = false;
function foldBack() {
  if (folding) return; folding = true;
  H.setOpen(false); music.stop?.(); ambience.stop();
  setTimeout(close, reduced ? 0 : 1200);
}

// ------------------------------------------------------------------------------------------------- music and sound
const music = new FeltPianoPlayer(scoreFor(mood, seedOf(M.id), feel, form));
const ambience = startAmbience({ mood, sounds, form });   // the place decides the background sound
let soundOn = true, unlocked = false;
function unlockSound() {
  if (unlocked || !soundOn) return; unlocked = true;
  music.start(); ambience.start();
}
function setSound(on) {
  soundOn = on;
  if (on) { unlocked = false; unlockSound(); music.setMuted?.(false); } else { music.setMuted?.(true); ambience.stop(); }
  soundButton.textContent = on ? 'Sound off' : 'Sound on';
}

// ------------------------------------------------------------------------------------------------- the paper on top
const pop = (label, shape, cls, onclick) => el('button', { type: 'button', class: `pop ${cls || ''}`, 'data-shape': shape, onclick }, label);
const soundButton = pop('Sound off', 'bars', '', () => setSound(!soundOn));
const hint = el('span', { class: 'scene-hint' }, 'scroll or swipe to walk · pull for evening');
function hideHint() { hint.classList.add('gone'); }
const bar = el('div', { class: 'scene-bar' },
  el('span', { class: 'scene-chip' }, el('b', {}, place), ` ${day}, ${tod}`),
  el('div', { class: 'scene-acts' }, pop('Write back', 'nib', '', writeBack), soundButton, pop('Fold it back', 'dogear', 'pop-green', foldBack)));

// the Moment's own postcard, lying in the scene: the words then, the Replies, the stamp and "To: me, now"
const replies = (await db.listReplies(Q.get('trip'))).filter((x) => x.momentId === M.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
const replyList = el('div', { class: 'card-replies' }, replies.map((x) => replyEl(x)));
function replyEl(x) { return el('p', { class: 'card-reply' }, x.text, el('small', {}, new Date(x.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))); }
const now = new Date();
const card = el('div', { class: 'moment-card', tabindex: '0', role: 'button', 'aria-label': `The postcard of ${place}. Tap to read it closer`, 'aria-expanded': 'false' },
  el('div', { class: 'msg' },
    el('span', { class: 'label' }, `${no} · ${place}`),
    el('h2', {}, place),
    el('span', { class: 'when' }, `${day}, ${tod}`),
    words[0] ? el('p', {}, words[0].text) : quotes[0] ? el('p', {}, `“${quotes[0].text}”${quotes[0].speaker ? ` — ${quotes[0].speaker}` : ''}`) : null,
    senses.length ? el('span', { class: 'feel' }, senses.map((s) => s.text).join(' · ')) : null,
    replyList,
    ...photoDescriptions(M).map((d) => el('span', { class: 'visually-hidden' }, `Photo: ${d}`)),
    sounds[0]?.file ? el('button', { type: 'button', class: 'link card-play', onclick: (e) => { e.stopPropagation(); playRecording(); } }, 'Play the sound') : null),
  el('div', { class: 'rule' }),
  el('div', { class: 'addr' }, el('span', { class: 'card-stamp' }), el('span', { class: 'card-pm' }), el('i', {}, 'To: me, now'),
    el('i', {}, now.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })), el('i', {}, now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }))));
const toggleCard = () => { const on = card.classList.toggle('closer'); card.setAttribute('aria-expanded', String(on)); H.recordFlap?.({ size: 0.4, up: on }); };
card.addEventListener('click', toggleCard);
card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleCard(); } });
let recording = null;
function playRecording() { if (!recording) { recording = new Audio(URL.createObjectURL(sounds[0].file)); } recording.currentTime = 0; recording.play(); }

// write back: a blank slip from today, saved as a Reply on this Moment (never sent to the AI)
function writeBack() {
  if (document.querySelector('.slip-new')) return document.querySelector('.slip-new textarea').focus();
  const ta = el('textarea', { id: 'reply-text', 'aria-label': 'Write back to this moment', placeholder: 'From today…', rows: '4' });
  const slip = el('div', { class: 'slip-new', role: 'dialog', 'aria-label': 'Write back' }, ta,
    el('div', { class: 'slip-acts' },
      el('button', { type: 'button', class: 'link', onclick: () => slip.remove() }, 'Not now'),
      pop('Keep it', 'stamp', 'pop-dark', async () => {
        const text = ta.value.trim(); if (!text) return ta.focus();
        const reply = makeReply({ tripId: Q.get('trip'), momentId: M.id, text });
        await db.putReply(reply); replyList.append(replyEl(reply)); slip.remove(); H.recordFlap?.({ size: 0.5, up: false });
      })));
  document.body.append(slip); ta.focus();
}

// pull for evening: the light goes from the Moment's day to dusk
const tab = el('div', { class: 'pulltab', role: 'slider', tabindex: '0', 'aria-label': 'Light, from day to evening', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, el('div', { class: 'grip' }), el('span', {}, 'pull for evening'));
let eve = 0;
const setEve = (v) => { eve = Math.max(0, Math.min(1, v)); H.mixMood('paper', 'dusk', eve); life.setNight(eve); tab.style.setProperty('--k', eve); tab.setAttribute('aria-valuenow', String(Math.round(eve * 100))); ambience.evening(eve); };
let tabDrag = null;
tab.addEventListener('pointerdown', (e) => { e.stopPropagation(); unlockSound(); tabDrag = { y: e.clientY, v: eve }; tab.setPointerCapture(e.pointerId); });
tab.addEventListener('pointermove', (e) => { if (tabDrag) setEve(tabDrag.v + (e.clientY - tabDrag.y) / (innerHeight * 0.5)); });
tab.addEventListener('pointerup', () => { if (tabDrag) H.recordFlap?.({ size: 0.3, up: false }); tabDrag = null; });
tab.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setEve(eve + (e.key === 'ArrowDown' ? 0.1 : -0.1)); } });

if (CITY) setEve(0.72);
else if (DINING || (QUIET && NIGHT_IN)) setEve(0);   // lights the candles (the lamps come on with the first blend)   // a city at night: evening light from the start, windows lit
const turn = el('span', { class: 'scene-turn' }, 'Turn your phone sideways for the full scene');
if (!SNAP) {
  document.body.append(el('main', { class: 'scene-ui', 'aria-label': `${no}, ${place}` }, el('h1', { class: 'visually-hidden' }, `${no}, ${place}`), bar, hint, card, tab, turn));
  document.querySelector('.scene-ui h1').setAttribute('tabindex', '-1');
  document.querySelector('.scene-ui h1').focus({ preventScroll: true });
}
