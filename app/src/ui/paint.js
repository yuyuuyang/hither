import { TITLE_FONT } from '../fonts.js';
// Painted paper for the home route (ticket 13), ported from docs/develop/prototypes/journal/.
// Everything is drawn from a seed, so the same Moment always looks the same.

/** Moment palettes. Until the AI reading sets a Moment's colours (ticket 10), the time of day picks one. */
export const PAL = {
  calm: { sky: ['#dfe6e2', '#c9d6d6'], sun: '#e9d7b4', hills: ['#a9bcb8', '#8aa59a', '#6f8f73', '#4f6b52'], rim: '#f3ecdd' },
  warm: { sky: ['#f0dcc2', '#e7c6a6'], sun: '#d98c5f', hills: ['#c7b496', '#a8a07a', '#7f8f62', '#59704b'], rim: '#f6ecdb' },
  blue: { sky: ['#d9e1e6', '#bccbd6'], sun: '#eee6d3', hills: ['#9fb3c4', '#7590a8', '#56708c', '#3d5873'], rim: '#f1ece2' },
  fresh: { sky: ['#e4ead7', '#d3dfc3'], sun: '#efe2b6', hills: ['#b8c89f', '#97ae7e', '#77935f', '#56744a'], rim: '#f4efdf' },
};
export { moodFor } from '../model/look.js';   // the time-of-day fallback lives with the rest of a Moment's look

export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
/** A stable number from a string id. */
export function seedOf(text) { let x = 2166136261; for (const c of String(text)) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0; }

export const svgUrl = (svg) => `url('data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg).replace(/'/g, '%27')}')`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function ridge(r, w, base, amp, n) {
  const ph = [r() * 6, r() * 6, r() * 6], pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = t * w;
    const y = base - amp * (0.55 * Math.sin(t * 3.1 + ph[0]) + 0.3 * Math.sin(t * 7.3 + ph[1]) + 0.15 * Math.sin(t * 17 + ph[2])) - (r() - 0.5) * amp * 0.08;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts;
}

// The scene's paper, in 2D (matches the 3D moment scene, ticket 17): light from the upper left, so every cut piece
// has a pale lit lip on its top edge and a soft cast shadow down and to the right; each layer is shaded top to bottom.
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (c) => Math.max(0, Math.min(255, Math.round(c + (k > 0 ? (255 - c) * k : c * k)))); return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, '0')).join('')}`; };
const paperDefs = (id, P, { cast = 5, blur = 4 } = {}) => `<filter id="cut${id}" x="-5%" y="-30%" width="110%" height="170%" color-interpolation-filters="sRGB"><feDropShadow dx="-1" dy="-1.4" stdDeviation="0.3" flood-color="#fffaf0" flood-opacity=".85"/><feDropShadow dx="${cast * 0.4}" dy="${cast}" stdDeviation="${blur}" flood-color="#3a2a1f" flood-opacity=".2"/></filter>` +
  P.hills.map((c, k) => `<linearGradient id="h${id}${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(c, 0.1)}"/><stop offset="1" stop-color="${shade(c, -0.12)}"/></linearGradient>`).join('');
/** A cut-paper tree, as in the scene: a pointed crown and a short trunk, shaded. */
const treePath = (x, y, s) => `M${x - s * 0.08},${y} L${x - s * 0.08},${y - s * 0.4} L${x - s * 0.55},${y - s * 0.4} L${x},${y - s * 2.5} L${x + s * 0.55},${y - s * 0.4} L${x + s * 0.08},${y - s * 0.4} L${x + s * 0.08},${y} Z`;

/** A small painted landscape, used as a Moment's picture when it has no photo. */
export function landscapeSVG(seed, mood, { w = 900, h = 600 } = {}) {
  const P = PAL[mood] || PAL.calm, r = rng(seed), bands = [], id = `l${seed % 9973}`;
  const sunX = 120 + r() * (w - 240), sunY = h * (0.18 + r() * 0.12);
  const sky = `<defs><linearGradient id="s${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.sky[0]}"/><stop offset="1" stop-color="${P.sky[1]}"/></linearGradient>${paperDefs(id, P, { cast: 6, blur: 5 })}</defs><rect width="${w}" height="${h}" fill="url(#s${id})"/><circle cx="${sunX}" cy="${sunY}" r="${18 + r() * 14}" fill="${P.sun}" opacity=".9" filter="url(#cut${id})"/>`;
  for (let k = 0; k < 4; k++) {
    const base = h * (0.42 + k * 0.15), amp = h * (0.16 - k * 0.025), top = ridge(r, w, base, amp, 70);
    const rimTop = top.map((pt) => { const [x, y] = pt.split(',').map(Number); return `${x},${(y - 2.5 - r() * 2).toFixed(1)}`; });
    let trees = '';
    if (k === 1 || k === 2) for (let i = 0; i < 4; i++) { const [tx, ty] = top[Math.floor(r() * top.length)].split(',').map(Number); trees += `<path d="${treePath(tx, ty + 4, 7 + r() * 7)}" fill="${shade(P.hills[3], 0.05)}"/>`; }
    bands.push(`<g filter="url(#cut${id})"><path d="M0,${h} L${rimTop.join(' L')} L${w},${h} Z" fill="${P.rim}"/><path d="M0,${h} L${top.join(' L')} L${w},${h} Z" fill="url(#h${id}${k})"/>${trees}</g>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax slice">${sky}${bands.join('')}</svg>`;
}

/** Catmull-Rom through the stops, as SVG cubic segments. */
export function smoothPath(P) {
  if (P.length < 2) return P.length ? `M${P[0][0]},${P[0][1]}` : '';
  let d = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1.map((v) => v.toFixed(1)).join(',')} ${c2.map((v) => v.toFixed(1)).join(',')} ${p2.map((v) => v.toFixed(1)).join(',')}`;
  }
  return d;
}

/** The stops of the winding route: down the sheet, swinging left and right. */
export function routeStops(MW, n, gap) {
  return Array.from({ length: Math.max(1, n) }, (_, i) => [MW * (0.5 + 0.27 * Math.sin(i * 1.35 + 0.4)), 500 + i * gap]);
}

/**
 * The painted sheet under the route, in the scene's paper: soft field patches and grass marks on the ground, a river
 * with cream banks crossing the path twice, and around each stop torn-paper hills in that Moment's colours with
 * cut-paper trees, each lit from the upper left. Each new day is written large; a cartouche carries the trip's name.
 * @param {{mood: string, day: string}[]} stopsInfo one per stop
 */
export function routeSVG(MW, MH, stops, stopsInfo, { title, subtitle }) {
  const r = rng(23), out = [], defs = [];
  const moods = [...new Set(stopsInfo.map((m) => m.mood))];
  moods.forEach((mood) => defs.push(paperDefs(`r${mood}`, PAL[mood] || PAL.calm, { cast: 7, blur: 6 })));
  defs.push(`<pattern id="grass" width="173" height="149" patternUnits="userSpaceOnUse">${Array.from({ length: 26 }, () => { const x = r() * 173, y = r() * 149, l = 3 + r() * 6, k = 2 + Math.floor(r() * 3); let tuft = ''; for (let q = 0; q < k; q++) tuft += `<path d="M${(x + q * 2.2).toFixed(1)},${y.toFixed(1)} l${((r() - 0.5) * 3).toFixed(1)},${(-l * (0.7 + r() * 0.5)).toFixed(1)}"/>`; return tuft; }).join('')}</pattern>`);
  defs.push(`<filter id="bank" x="-2%" y="-20%" width="104%" height="140%"><feDropShadow dx="1.5" dy="3" stdDeviation="2.5" flood-color="#3a2a1f" flood-opacity=".16"/></filter>`);
  out.push(`<defs>${defs.join('')}</defs><rect width="${MW}" height="${MH}" fill="#f6f1e4"/>`);
  // soft field patches in the colours of the nearest Moment, like a printed map of the land
  for (let i = 0; i < 60; i++) {
    const y = r() * MH, near = stopsInfo[Math.min(stopsInfo.length - 1, Math.max(0, Math.round((y - 500) / Math.max(1, (stops[1]?.[1] ?? 1020) - stops[0][1]))))] || stopsInfo[0];
    const P = PAL[near.mood] || PAL.calm, cx = r() * MW, rx = 70 + r() * 150, ry = 30 + r() * 70, n = 10;
    let d = ''; for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2, rr = 0.8 + r() * 0.28; d += `${k ? 'L' : 'M'}${(cx + Math.cos(t) * rx * rr).toFixed(1)},${(y + Math.sin(t) * ry * rr).toFixed(1)} `; }
    out.push(`<path d="${d}Z" fill="${P.hills[r() < 0.7 ? 0 : 1]}" opacity="${(0.14 + r() * 0.16).toFixed(2)}"/>`);
  }
  out.push(`<g stroke="#8d9a78" stroke-width="1" stroke-linecap="round" opacity=".2"><rect width="${MW}" height="${MH}" fill="url(#grass)" stroke="none"/></g>`);
  // the river, crossing the path between some stops: deep water, glints, pale cut banks
  [[1, 2], [4, 5]].forEach(([a, b], j) => {
    if (!stops[b]) return;
    const y = (stops[a][1] + stops[b][1]) / 2, dir = j ? 1 : -1, P = PAL[stopsInfo[a]?.mood] || PAL.calm;
    const d = `M-60,${y - 90 * dir} C${MW * 0.3},${y - 140 * dir} ${MW * 0.55},${y + 120 * dir} ${MW + 60},${y + 60 * dir}`;
    out.push(`<g filter="url(#bank)"><path d="${d}" fill="none" stroke="#fbf7ef" stroke-width="44" stroke-linecap="round"/></g>`);
    out.push(`<path d="${d}" fill="none" stroke="#6f97a8" stroke-width="30" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${P.sky[1]}" stroke-width="30" stroke-linecap="round" opacity=".35"/><path d="${d}" fill="none" stroke="#9dbcc8" stroke-width="12" stroke-linecap="round" opacity=".55" transform="translate(0,-4)"/>`);
    for (let g = 0; g < 4; g++) {
      const dash = Array.from({ length: 6 }, () => `${(3 + r() * 9).toFixed(0)} ${(30 + r() * 90).toFixed(0)}`).join(' ');
      out.push(`<path d="${d}" fill="none" stroke="${g === 3 ? P.sun : '#eef4f5'}" stroke-width="${(1 + r() * 1.2).toFixed(1)}" stroke-dasharray="${dash}" stroke-dashoffset="${(r() * 200).toFixed(0)}" stroke-linecap="round" opacity="${(0.4 + r() * 0.35).toFixed(2)}" transform="translate(0,${((g - 1.5) * 5).toFixed(1)})"/>`);
    }
  });
  // around each stop, torn-paper hills in that Moment's colours, cut-paper trees, its sun
  stopsInfo.forEach((m, i) => {
    const [x, y] = stops[i], P = PAL[m.mood] || PAL.calm, id = `r${m.mood}`, side = x > MW / 2 ? -1 : 1, bx = x + side * 120;
    // an open Moment's land is only a faint pencil sketch until its postcard is made (ADR-0007)
    if (m.form === 'indoors') {   // a building: its front wall is the drawn part the postcard picture replaces (the room seen inside)
      const sk = m.open ? ' sketch' : '', { back, front, roof } = placeHouse(bx, y, side, m, id, r, i);
      out.push(`<g class="house${sk}">${back}</g><g class="stop-hills${sk}" data-stop="${i}"${m.still ? ' display="none"' : ''}>${front}</g><g class="house${sk}">${roof}</g>`);
      if (m.day && (i === 0 || stopsInfo[i - 1].day !== m.day)) out.push(dayLabel(x, y, MW, m.day));
      return;
    }
    out.push(`<g class="stop-hills${m.open ? ' sketch' : ''}" data-stop="${i}"${m.still ? ' display="none"' : ''}>`);
    out.push(`<circle cx="${bx + side * 60}" cy="${y - 150}" r="${20 + r() * 10}" fill="${P.sun}" opacity=".92" filter="url(#cut${id})"/>`);
    for (let k = 0; k < 3; k++) {
      const w = 330 - k * 40, h = 70 - k * 12, cx = bx + (r() - 0.5) * 50, base = y + 10 + k * 26, ph = r() * 6, n = 40, top = [], rim = [];
      for (let q = 0; q <= n; q++) {
        const t = q / n, xx = cx - w + t * 2 * w, env = Math.sin(t * Math.PI), yy = base - h * env * (0.75 + 0.25 * Math.sin(t * 7 + ph)) - (r() - 0.5) * 5;
        top.push(`${xx.toFixed(1)},${yy.toFixed(1)}`); rim.push(`${xx.toFixed(1)},${(yy - 3 - r() * 2.5).toFixed(1)}`);
      }
      let trees = '';
      if (k < 2) for (let q = 0; q < 3; q++) { const [tx, ty] = top[4 + Math.floor(r() * (n - 8))].split(',').map(Number); trees += `<path d="${treePath(tx, ty + 6, 9 + r() * 9)}" fill="${shade(P.hills[3], 0.04)}"/>`; }
      out.push(`<g filter="url(#cut${id})"><path d="M${cx - w},${base + 30} L${rim.join(' L')} L${cx + w},${base + 30} Z" fill="${P.rim}"/><path d="M${cx - w},${base + 30} L${top.join(' L')} L${cx + w},${base + 30} Z" fill="url(#h${id}${k + 1})"/>${trees}</g>`);
    }
    out.push('</g>');
    if (m.day && (i === 0 || stopsInfo[i - 1].day !== m.day)) out.push(dayLabel(x, y, MW, m.day));
  });
  const c0 = `r${stopsInfo[0]?.mood || 'calm'}`;
  out.push(`<g transform="translate(${MW / 2 - 170},40)" filter="url(#cut${c0})"><rect width="340" height="110" fill="#fbf7ef"/><rect x="7" y="7" width="326" height="96" fill="none" stroke="#c9bba0"/><text x="170" y="58" text-anchor="middle" font-family='${TITLE_FONT}' font-size="36" fill="#3a2a1f">${esc(title)}</text><text x="170" y="86" text-anchor="middle" font-family='${TITLE_FONT}' font-style="italic" font-size="17" fill="#5f5040">${esc(subtitle)}</text></g>`);
  return `<svg class="route-base" xmlns="http://www.w3.org/2000/svg" width="${MW}" height="${MH}" viewBox="0 0 ${MW} ${MH}" aria-hidden="true">${out.join('')}</svg>`;
}

const dayLabel = (x, y, MW, day) => `<text x="${x > MW / 2 ? 60 : MW - 60}" y="${y - 200}" text-anchor="${x > MW / 2 ? 'start' : 'end'}" font-family='${TITLE_FONT}' font-style="italic" font-size="60" fill="#3a2a1f" opacity=".75">${esc(day)}</text>`;

/** An indoor Moment's outside, on the route: a small cut-paper building on a strip of land, a rounded thatch roof
 *  with a fringed eave, small windows and an open door lit warm, a moon over it in the evening (the sun by day). Its
 *  front wall is the cut of its postcard picture (HOUSE.front): once made, the room shows inside, under the roof. */
function placeHouse(bx, y, side, m, id, r, i) {
  const P = PAL[m.mood] || PAL.calm, night = m.tod === 'evening' || m.tod === 'night';
  const top = y - 120, Hh = 230;   // the same box as stopLand: 640 x 230 around the stop
  const X = (u) => bx - 320 + u * 640, Y = (v) => top + (1 - v) * Hh;
  const at = ([u, v]) => `${X(u).toFixed(1)},${Y(v).toFixed(1)}`, path = (pts) => `M${pts.map(at).join(' L')}Z`;
  const g = `hs${i}`, out = [];
  const [w0, w1] = night ? ['#7c5236', '#583624'] : ['#c39a6c', '#a07650'];
  out.push(`<defs><linearGradient id="${g}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${w0}"/><stop offset="1" stop-color="${w1}"/></linearGradient>` +
    `<linearGradient id="${g}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6b274"/><stop offset="1" stop-color="#a98244"/></linearGradient>` +
    `<radialGradient id="${g}l"><stop offset="0" stop-color="#f6c96e" stop-opacity=".45"/><stop offset="1" stop-color="#f6c96e" stop-opacity="0"/></radialGradient></defs>`);
  out.push(night
    ? `<path d="M${bx + side * 90 - 18},${y - 168} a20,20 0 1,0 25,-22 a15,15 0 1,1 -25,22Z" fill="#f1e2b6" filter="url(#cut${id})"/>`
    : `<circle cx="${bx + side * 90}" cy="${y - 168}" r="${20 + r() * 8}" fill="${P.sun}" opacity=".92" filter="url(#cut${id})"/>`);
  // the land it stands on: one low torn strip, in the Moment's colours
  const ground = []; for (let q = 0; q <= 40; q++) { const t = q / 40; ground.push(`${(bx - 230 + t * 460).toFixed(1)},${(Y(0.02) + 8 - 10 * Math.sin(t * Math.PI) - (r() - 0.5) * 4).toFixed(1)}`); }
  out.push(`<g filter="url(#cut${id})"><path d="M${bx - 230},${Y(0) + 12} L${ground.join(' L')} L${bx + 230},${Y(0) + 12} Z" fill="url(#h${id}1)"/></g>`);
  if (night) out.push(`<ellipse cx="${X(0.5)}" cy="${Y(0.02) + 6}" rx="110" ry="18" fill="url(#${g}l)"/>`);   // lamplight from inside
  let f = `<path d="${path(HOUSE.wall)}" fill="url(#${g}w)"/>`;
  const lit = night ? '#f2c063' : '#5c4030';
  for (const [u0, u1] of [[0.35, 0.41], [0.59, 0.65]]) f += `<path d="${path([[u0, 0.15], [u1, 0.15], [u1, 0.3], [u0, 0.3]])}" fill="${lit}"/><path d="M${at([(u0 + u1) / 2, 0.15])} L${at([(u0 + u1) / 2, 0.3])}" stroke="${w1}" stroke-width="2"/>`;
  f += `<path d="${path([[0.475, 0.02], [0.525, 0.02], [0.525, 0.26], [0.475, 0.26]])}" fill="${night ? '#e8a84c' : '#4a3426'}"/>`;
  // the thatch: a cream cut rim, the dome, a darker fringed eave, a few straw strokes
  let w = `<path d="${path(HOUSE.roof.map(([u, v]) => [u, v + 0.012]))}" fill="${P.rim}"/><path d="${path(HOUSE.roof)}" fill="url(#${g}t)"/>`;
  w += `<path d="${path(HOUSE.fringe)}" fill="#946c38"/>`;
  let straw = ''; for (let q = 0; q < 30; q++) { const u = 0.27 + r() * 0.46, v = 0.5 + r() * 0.3 * Math.sin(Math.PI * (u - 0.22) / 0.56); straw += `M${at([u, v])} l${((r() - 0.5) * 4).toFixed(1)},11 `; }
  w += `<path d="${straw}" stroke="#8a6534" stroke-width="1.2" opacity=".45" fill="none"/>`;
  let roof = `<g filter="url(#cut${id})">${w}</g>`;
  for (const u of [0.19, 0.81]) roof += `<path d="${treePath(X(u), Y(0.02) + 4, 14 + r() * 6)}" fill="${shade(P.hills[3], 0.04)}" filter="url(#cut${id})"/>`;
  return { back: out.join(''), front: `<g filter="url(#cut${id})">${f}</g>`, roof };
}
// a small thatched building, in the 0..1 box of a stop's land (x across, y up): walls, a rounded thatch dome, its
// fringed eave, and the outline of the whole (the shape the postcard picture is cut in)
const HOUSE = (() => {
  const wall = [[0.3, 0.02], [0.7, 0.02], [0.7, 0.44], [0.3, 0.44]];
  const roof = [[0.22, 0.46]]; for (let k = 1; k < 24; k++) { const t = k / 24; roof.push([0.22 + 0.56 * t, 0.46 + 0.4 * Math.sin(Math.PI * t) ** 0.7]); } roof.push([0.78, 0.46]);
  const fringe = [[0.22, 0.46], [0.78, 0.46]]; for (let k = 28; k >= 0; k--) fringe.push([0.22 + k * 0.02, k % 2 ? 0.41 : 0.44]);
  const front = [[0.3, 0.02], [0.3, 0.405], [0.7, 0.405], [0.7, 0.02]];   // the open front: the room seen inside, under the roof
  return { wall, roof, fringe, front };
})();

/** Torn-paper hills for the foot of the landing, in one Moment's colours, lit like the scene. */
export function landingHillsSVG(mood, seed = 7, { w = 1200, h = 360 } = {}) {
  const P = PAL[mood] || PAL.calm, r = rng(seed), id = `g${mood}`, out = [];
  for (let k = 0; k < 3; k++) {
    const base = h * (0.42 + k * 0.2), amp = h * (0.16 - k * 0.03), top = ridge(r, w, base, amp, 80);
    const rimTop = top.map((pt) => { const [x, y] = pt.split(',').map(Number); return `${x},${(y - 3 - r() * 2).toFixed(1)}`; });
    let trees = ''; if (k < 2) for (let i = 0; i < 6; i++) { const [tx, ty] = top[Math.floor(r() * top.length)].split(',').map(Number); trees += `<path d="${treePath(tx, ty + 5, 8 + r() * 10)}" fill="${shade(P.hills[3], 0.05)}"/>`; }
    out.push(`<g filter="url(#cut${id})"><path d="M0,${h} L${rimTop.join(' L')} L${w},${h} Z" fill="${P.rim}"/><path d="M0,${h} L${top.join(' L')} L${w},${h} Z" fill="url(#h${id}${k + 1})"/>${trees}</g>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax slice"><defs>${paperDefs(id, P, { cast: 6, blur: 6 })}</defs>${out.join('')}</svg>`;
}

/** Where the land around a stop sits on the route sheet (the same place as its drawn hills), and an outline for it
 *  as a CSS polygon in the shape of the Moment's land: a mountain range, rolling hills, a low plain with tree tops, a
 *  bank sloping to the water, or rooftops. Shows a piece of the Moment's own 3D scene once its picture exists.
 *  Heights are 0 (ground) .. 1 (top of the box). */
export function stopLand(stop, MW, seed, form = 'hills') {
  const [x, y] = stop, side = x > MW / 2 ? -1 : 1, bx = x + side * 120, w = 640, hgt = 230, r = rng(seed);
  const pts = OUTLINES[form] ? OUTLINES[form](r) : OUTLINES.hills(r);
  const css = [`0% 100%`, ...pts.map(([px, py]) => `${(px * 100).toFixed(1)}% ${((1 - Math.max(0, Math.min(1, py))) * 100).toFixed(1)}%`), `100% 100%`];
  return { left: bx - w / 2, top: y - 120, width: w, height: hgt, clip: `polygon(${css.join(', ')})` };
}
const OUTLINES = {
  // five or six clean peaks, tallest in the middle, each slope with one small shoulder
  mountains(r) {
    const n = 5 + Math.floor(r() * 2), pts = [[0.02, 0.12]], height = (t) => 0.38 + 0.5 * Math.sin(Math.PI * t) ** 0.9;
    const peaks = Array.from({ length: n }, (_, k) => { const t = (k + 0.5) / n + (r() - 0.5) * 0.04; return [t, height(t) * (0.9 + r() * 0.12)]; });
    peaks.forEach(([t, ph], k) => {
      const prev = k ? peaks[k - 1] : [0, 0.1], valley = [(prev[0] + t) / 2, Math.min(prev[1], ph) * (k ? 0.55 + r() * 0.08 : 0.25)];
      const shoulder = [valley[0] + (t - valley[0]) * 0.55, valley[1] + (ph - valley[1]) * (0.5 + r() * 0.08)];
      if (k) pts.push(valley);
      pts.push([shoulder[0] - 0.004, shoulder[1]], [shoulder[0] + 0.012, shoulder[1] + 0.012], [t, ph]);
    });
    return [...pts, [(peaks[n - 1][0] + 1) / 2, 0.14], [0.98, 0.06]];
  },
  // a plain with a mountain range on its horizon: drawn with the mountain outline (the look the student picked, version 7)
  'plain-mountains'(r) { return OUTLINES.mountains(r); },
  // beach: a long low shore with a soft dune at one end and the waterline
  beach(r) {
    const pts = [], left = r() < 0.5;
    for (let i = 0; i <= 80; i++) { const t = i / 80, u = left ? t : 1 - t, dune = 0.42 * Math.max(0, 1 - u / 0.4) ** 1.6; pts.push([t, Math.min(1, t / 0.04, (1 - t) / 0.04) * (0.18 + dune + 0.02 * Math.sin(t * 40))]); }
    return pts;
  },
  // city: a skyline of blocks and a few towers
  city(r) {
    const pts = [[0.03, 0.1]]; let x = 0.05;
    while (x < 0.94) {
      const w = 0.035 + r() * 0.06, tall = r() < 0.25, h = (tall ? 0.7 + r() * 0.25 : 0.3 + r() * 0.3) * Math.sin(Math.PI * Math.min(1, x + w / 2)) ** 0.4, x2 = Math.min(0.95, x + w);
      pts.push([x, h]); if (tall && r() < 0.5) pts.push([(x + x2) / 2 - 0.004, h], [(x + x2) / 2, h + 0.08], [(x + x2) / 2 + 0.004, h]); pts.push([x2, h]); x = x2;
    }
    return [...pts, [0.97, 0.1]];
  },
  // indoors: an arched window, the room glimpsed through it
  // indoors: the Moment's building, a thatched house (the same one placeHouse draws on the route)
  indoors() { return HOUSE.front; },
  // two or three rolling humps
  hills(r) {
    const ph = [r() * 6, r() * 6], pts = [];
    for (let i = 0; i <= 64; i++) { const t = i / 64, env = Math.sin(t * Math.PI) ** 0.8; pts.push([t, env * (0.62 + 0.16 * Math.sin(t * 7.5 + ph[0]) + 0.05 * Math.sin(t * 17 + ph[1]))]); }
    return pts;
  },
  // a long low horizon, with a few rounded tree tops standing on it
  plain(r) {
    const pts = [], trees = Array.from({ length: 4 }, () => [0.12 + r() * 0.76, 0.025 + r() * 0.02]);
    for (let i = 0; i <= 120; i++) {
      const t = i / 120, edge = Math.min(1, t / 0.08, (1 - t) / 0.08);
      let yv = edge * (0.26 + 0.025 * Math.sin(t * 9 + 1));
      for (const [tx, tw] of trees) { const d = Math.abs(t - tx) / tw; if (d < 1) yv = Math.max(yv, edge * (0.26 + 0.17 * Math.sqrt(1 - d * d))); }
      pts.push([t, yv]);
    }
    return pts;
  },
  // a bank on one side sloping down to a long flat waterline
  water(r) {
    const left = r() < 0.5, pts = [];
    for (let i = 0; i <= 64; i++) { const t = i / 64, u = left ? t : 1 - t, bank = 0.55 * Math.max(0, 1 - u / 0.55) ** 1.4, edge = Math.min(1, (1 - u) / 0.05); pts.push([t, Math.max(0.12 * edge, bank * Math.min(1, u / 0.04 + 0.4)) + 0.01 * Math.sin(t * 20)]); }
    return pts;
  },
  // rooftops: blocks of different heights, some with a pitched roof
  town(r) {
    const pts = [[0.03, 0.08]]; let x = 0.05;
    while (x < 0.94) {
      const w = 0.05 + r() * 0.07, h = 0.3 + r() * 0.32 * Math.sin(Math.PI * Math.min(1, x + w / 2)), x2 = Math.min(0.95, x + w);
      pts.push([x, h]);
      if (r() < 0.45) pts.push([(x + x2) / 2, h + 0.1 + r() * 0.06]);
      pts.push([x2, h]);
      x = x2 + (r() < 0.3 ? 0.012 : 0);
      if (x < 0.94 && r() < 0.3) pts.push([x - 0.006, 0.14], [x + 0.006, 0.14]);
    }
    return [...pts, [0.97, 0.08]];
  },
};
