// One real moment from the student's trip as a pop-up: the savannah at sundown.
// Built only from the moment's fragments: three photos (the sunset as the back wall, zebras and the sky as standing
// prints), the journal entry printed on the ground, Emily's line as a slip, "hot" and "fresh grass" as tags.
// The red sun, the acacias and the grass tufts are cut paper in the photo's own colours.
// Built with the papercraft skill's harness and kit (MIT, xikhar/papercraft).
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { createHarness } from './harness.js';

const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const [sunset, zebras, sky] = await Promise.all(['../photos/sunset.jpg', '../photos/zebras.jpg', '../photos/sky.jpg'].map(load));

const C = {
  ground: '#c79a5a', dryA: '#b98a4c', dryB: '#d4ad6c', river: '#8f7a62', mud: '#a88a64',
  bark: '#3a271b', crown: '#40301f', sunHot: '#e0461c', sunCore: '#ffcf6a', cream: '#f6eedd', ink: '#2e2219', grass: '#7f8a3a', grassLight: '#a3a556',
};

const H = createHarness({
  ground: C.ground, mood: 'golden', autoOpen: false,
  view: { pitch: 40, dist: 46, target: [0, 2.4, -4] },
  bounds: { x0: -44, x1: 44, z0: -44, z1: 30 },
  stock: '#f6eedd',
});
const D = P2.draw2;

function printText(P, lines, { x, y, size, color = C.ink, font = 'Georgia, serif', italic = false, align = 'left', lineGap = 1.35 }) {
  const { g, box } = P, ppu = 1 / P.px;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  g.font = `${italic ? 'italic ' : ''}${Math.round(size * ppu)}px ${font}`;
  lines.forEach((s, i) => g.fillText(s, (x - box.x0) * ppu, (box.y1 - (y - i * size * lineGap)) * ppu));
  g.restore();
}
// a photo printed onto a card with a cream border (cover-cropped, like a print from a lab)
const photoPaint = (img, { border = 0.35, bottom = 0.9, caption = '' } = {}) => (P) => {
  const { g, box } = P, ppu = 1 / P.px;
  P.fill(C.cream);
  P.draw(() => {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    const x = border * ppu, y = border * ppu, w = (box.w - border * 2) * ppu, h = (box.h - border - bottom) * ppu;
    const s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s;
    g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
    g.restore();
  });
  if (caption) printText(P, [caption], { x: box.x0 + border + 0.1, y: box.y0 + bottom * 0.5, size: Math.min(0.5, bottom * 0.5), italic: true, color: '#6c5a44' });
  P.innerShade('#6c5a44', { alpha: 0.18, blurPx: 6 }); P.rim();
};

// ---- the printed ground: dry grass, the river bank, and the journal entry printed into it ----
H.printGround(({ g, ppu, X, Z, rnd: r, washes, torn, drifts }) => {
  washes([C.dryA, C.dryB, C.dryA, C.dryB]);
  torn([[-46, -12.5], [46, -13.2], [46, -9.4], [-46, -9.0]], P2.rgba(C.mud, 0.9));
  torn([[-46, -11.8], [46, -12.4], [46, -10.6], [-46, -10.2]], P2.rgba(C.river, 0.85));
  drifts((x, y) => { g.fillStyle = r() < 0.55 ? P2.rgba('#8a7a36', 0.4) : P2.rgba('#e8c88a', 0.5); g.beginPath(); g.ellipse(x, y, 1.2 + r() * 2, 0.8 + r() * 1.2, r() * 3, 0, 7); g.fill(); }, { n: 4200 });
  // the entry, in the student's own words
  const lines = ['swallowing a red sun every day taught me about myself.', 'i don’t know how or why i’m here', 'but i can find meaning in a sundowning savannah', 'because among this low-lying terrain', 'i am untamed, i am changed, i am changing', 'i am changing, in the evening light.'];
  g.fillStyle = P2.rgba('#3a2614', 0.82); g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = `italic ${Math.round(0.62 * ppu)}px Georgia, serif`;
  lines.forEach((s, i) => g.fillText(s, X(-10.5), Z(1.2 + i * 0.95)));
  // a postmark near the front edge
  const sx = X(8.6), sy = Z(5.2), R = 2.0 * ppu;
  g.strokeStyle = P2.rgba('#7a2f2a', 0.7); g.lineWidth = 0.13 * ppu;
  g.beginPath(); g.arc(sx, sy, R, 0, 7); g.stroke(); g.beginPath(); g.arc(sx, sy, R * 0.74, 0, 7); g.stroke();
  g.fillStyle = P2.rgba('#7a2f2a', 0.75); g.textAlign = 'center';
  g.font = `600 ${Math.round(0.36 * ppu)}px Georgia, serif`; g.fillText('SAVANNAH', sx, sy - 0.3 * ppu);
  g.font = `${Math.round(0.34 * ppu)}px Georgia, serif`; g.fillText('SUNDOWN', sx, sy + 0.35 * ppu);
});

// 1. the sunset photo is the back wall of the moment
H.popup(P2.shape.rect(19, 14.8), photoPaint(sunset, { caption: 'the red sun, from the river bank' }), { x: 0, z: -16 });

// 2. the red sun, cut from card on a thin stem, standing in front of its own photo
H.popup(P2.fromDrawing((g) => { D.ell(g, 0, 8.2, 1.9, 1.9); D.rect(g, -0.08, 0, 0.16, 6.6); }, { w: 4, h: 10.2, name: 'sun' }), (P) => {
  const { g } = P;
  P.fill('#6a3a22');
  P.layer((gg) => { gg.beginPath(); gg.ellipse(0, 8.2, 1.9, 1.9, 0, 0, 7); gg.fill(); }, C.sunHot, { depth: 1 });
  P.layer((gg) => { gg.beginPath(); gg.ellipse(-0.35, 8.5, 1.1, 1.1, 0, 0, 7); gg.fill(); }, '#f6893a', { depth: 0.6 });
  P.layer((gg) => { gg.beginPath(); gg.ellipse(-0.55, 8.7, 0.5, 0.5, 0, 0, 7); gg.fill(); }, C.sunCore, { depth: 0.4 });
  P.rim();
}, { x: 4.2, z: -12.4, sway: 0.15 });

// 3. the sky that day, a smaller print to the side
H.popup(P2.shape.rect(8.4, 5.4), photoPaint(sky, { bottom: 0.7, caption: 'the sky that day' }), { x: 11.5, z: -10.5, yaw: -0.42 });

// 4. acacias: a thin trunk and a flat umbrella crown, one connected cut-out each
const acacia = (w, h, seed) => {
  const rr = P2.rng(seed);
  return P2.fromDrawing((g) => {
    D.poly(g, [[-0.14, 0], [0.14, 0], [0.1, h * 0.7], [w * 0.22, h * 0.86], [w * 0.2, h * 0.9], [0, h * 0.76], [-w * 0.2, h * 0.9], [-w * 0.22, h * 0.86], [-0.1, h * 0.7]]);
    for (let i = 0; i < 7; i++) { const cx = -w / 2 + (i + 0.5) * w / 7, cy = h * (0.9 + (rr() - 0.5) * 0.05); D.ell(g, cx, cy, w / 7 * 0.95, h * (0.08 + rr() * 0.05)); }
  }, { w: w + 0.6, h: h * 1.05, name: 'acacia' });
};
const barkPaint = (P) => { P.gradient(P2.shade(C.crown, 0.12), P2.shade(C.bark, -0.12), 0.2); P.marks('dot', { color: '#6b5232', alpha: 0.35, size: 0.03, density: 0.4 }); P.innerShade('#1c120b', { alpha: 0.4, blurPx: 6 }); P.rim(); };
for (const [x, z, w, h, seed, yaw] of [[-10.5, -9.5, 8, 7.5, 3, 0.2], [-4.8, -12.6, 5.5, 5.6, 9, 0], [10.2, -6.2, 7, 6.8, 21, -0.3], [-13.5, -3.2, 5, 5, 33, 0.35]])
  H.popup(acacia(w, h, seed), barkPaint, { x, z, yaw, sway: 0.25 });

// 5. the zebras in the mist, a standing print in the middle ground
H.popup(P2.shape.rect(7.2, 5.6), photoPaint(zebras, { bottom: 0.8, caption: 'zebras in the mist' }), { x: -6.2, z: -4.6, yaw: 0.32 });

// 6. Emily's words, a slip standing at the front
H.popup(P2.roughen(P2.shape.rect(6.6, 2.4), P2.rng(5), { amp: 0.04 }), (P) => {
  P.fill(C.cream);
  P.marks('dot', { color: '#d8caa8', alpha: 0.4, size: 0.02, density: 0.3 });
  printText(P, ['“i am changing,', 'in the evening light.”'], { x: -3.0, y: 1.72, size: 0.5, italic: true });
  printText(P, ['— E., hostel friend'], { x: 3.0, y: 0.32, size: 0.3, color: '#5d5848', align: 'right' });
  P.innerShade('#8a7a58', { alpha: 0.25, blurPx: 6 }); P.rim();
}, { x: 4.8, z: -1.2, yaw: -0.34 });

// 7. the senses as tags
const tag = (label, value, fill, at) => H.popup(P2.fromDrawing((g) => { D.poly(g, [[-1.9, 0], [1.6, 0], [1.95, 0.6], [1.6, 1.2], [-1.9, 1.2]]); }, { w: 4, h: 1.3, name: 'tag' }), (P) => {
  const { g } = P;
  P.fill(fill);
  P.draw(() => { g.fillStyle = C.ink; g.beginPath(); g.arc(1.4, 0.6, 0.1, 0, 7); g.fill(); });
  printText(P, [`${label} · ${value}`], { x: -1.7, y: 0.6, size: 0.36 });
  P.rim();
}, at);
tag('temperature', 'hot', '#f0c19a', { x: -2.4, z: 0.4, yaw: 0.28 });
tag('smell', 'fresh grass', '#dadcaa', { x: 10.4, z: 0.2, yaw: -0.4 });

// 8. fresh grass: tufts as slotted crosses along the front and around the smell tag
const tuft = (seed) => { const rr = P2.rng(seed); return P2.fromDrawing((g) => { for (let i = 0; i < 7; i++) { const x = -0.9 + i * 0.3, h = 1 + rr() * 1.2, lean = (rr() - 0.5) * 0.5; D.poly(g, [[x - 0.1, 0], [x + 0.1, 0], [x + lean, h]]); } D.rect(g, -1, 0, 2, 0.12); }, { w: 2.4, h: 2.4, name: 'tuft' }); };
const grassPaint = (P) => { P.gradient(C.grassLight, C.grass, 0); P.innerShade('#3c4218', { alpha: 0.3, blurPx: 4 }); P.rim(); };
for (const [x, z, s, seed] of [[8.4, 1.6, 1.1, 1], [12.2, -0.8, 0.9, 2], [-7.6, 0.8, 1, 3], [1.2, 2.2, 0.8, 4], [-12.4, -0.6, 1.2, 5], [6.4, -4.4, 0.9, 6], [-1.6, -7.2, 1, 7]])
  H.popup(tuft(seed), grassPaint, { x, z, cross: true, scale: s, sway: 0.6 });

H.start();

document.getElementById('front').appendChild(H.renderer.domElement);
let open = false;
const CARD = { locked: true, get open() { return open; }, toggle(v = !open) { open = v; H.setOpen(open); document.body.dataset.open = open ? '1' : '0'; } };
window.CARD = CARD;
document.body.dataset.ready = '1';
