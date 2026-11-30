// One postcard as a pop-up: the pottery studio at dusk (sample moment, placeholder words in [brackets]).
// Built with the papercraft skill's harness and kit (MIT, xikhar/papercraft). Its own pieces, palette and ground.
//
// PAPER SPEC
// BRIEF    one travel moment, a pottery studio in Kyoto at dusk; calm, intimate, not storybook; the card's front
//          comes back to life when tapped. Must not become a cute village diorama.
// SUBJECT  the potter's wheel with a half-made bowl; the moment's fragments stand up as paper: the quote slip,
//          the sense-note tag, the sound as a leaf whose veins come from the recording's loudness
// STOCK    cream cardstock, low fibre; kraft for the floor
// PALETTE  floor #c9b89c / #b8a585 / #d9ccb2, wood #7f5536, clay #b07f5c / wet #8e6247, celadon glaze #86a796,
//          indigo cloth #3f4c6b, cream #f2e7d0, ink #2c2119, lamp #ffc77a, shadow tint from the dusk mood
// LIGHT    harness 'dusk' mood: low warm key from the side, violet fill, one lamp by the shelf
// LENS     harness default (macro, tilt-shift band across the wheel)
// GROUND   kraft floor with clay dust and a woven mat under the wheel; a postmark printed near the front
// TYPES    cards and layered cards; the leaf and plants are slotted crosses
// MOTION   flat at rest; tap raises everything in flat-stack order; tap again folds it back
// LIFE     none in this trial (a few dust motes later)
// SOUND    the kit's soft paper flaps on rise and fall
// BANNED   storybook village props, cute faces, saturated greens, glossy glaze
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { layeredCard } from 'papercraft/lib/paperkit-3d.js';
import { createHarness } from './harness.js';

const C = {
  ground: '#c9b89c', dustA: '#b8a585', dustB: '#d9ccb2', wood: '#7f5536', woodDark: '#5e3c25', clay: '#b07f5c', clayWet: '#8e6247',
  celadon: '#86a796', indigo: '#3f4c6b', cream: '#f2e7d0', ink: '#2c2119', paperShoji: '#efe4cc', lamp: '#ffc77a', leaf: '#7d8a5c',
};

const H = createHarness({
  ground: C.ground, mood: 'dusk', autoOpen: false,
  view: { pitch: 46, dist: 44, target: [0, 1.6, -4] },
  bounds: { x0: -44, x1: 44, z0: -44, z1: 30 },
  stock: '#f4ead6',
});
const D = P2.draw2;
let rnd = P2.rng(11);

// text printed onto a card, in print pixels so it stays crisp (the print canvas is y-up in shape units)
function printText(P, lines, { x, y, size, color = C.ink, font = 'Georgia, serif', italic = false, align = 'left', lineGap = 1.35 }) {
  const { g, box } = P, ppu = 1 / P.px;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  g.font = `${italic ? 'italic ' : ''}${Math.round(size * ppu)}px ${font}`;
  lines.forEach((s, i) => g.fillText(s, (x - box.x0) * ppu, (box.y1 - (y - i * size * lineGap)) * ppu));
  g.restore();
}

// ---- the printed floor -------------------------------------------------------------------------------------
H.printGround(({ g, ppu, X, Z, rnd: r, washes, torn, drifts }) => {
  washes([C.dustA, C.dustB, C.dustA, C.dustB]);
  // a woven mat under the wheel
  const mat = [[-5.5, -7.2], [5.8, -7.6], [6.2, -0.6], [-5.8, -0.2]];
  torn(mat, P2.rgba('#a88f6a', 0.85));
  g.strokeStyle = P2.rgba('#7c6447', 0.35); g.lineWidth = 0.12 * ppu;
  for (let k = -7; k < -0.4; k += 0.55) { g.beginPath(); g.moveTo(X(-5.3), Z(k)); g.lineTo(X(5.7), Z(k - 0.2)); g.stroke(); }
  // clay dust and trimmings in drifts
  drifts((x, y) => {
    g.fillStyle = r() < 0.6 ? P2.rgba(C.clayWet, 0.45) : P2.rgba('#efe2c8', 0.6);
    g.beginPath(); g.ellipse(x, y, 1.6 + r() * 2.2, 1 + r() * 1.4, r() * 3, 0, 7); g.fill();
  }, { n: 5000 });
  // a postmark printed near the front edge
  const sx = X(5.2), sy = Z(4.2), R = 2.1 * ppu;
  g.strokeStyle = P2.rgba('#6b3550', 0.7); g.lineWidth = 0.14 * ppu;
  g.beginPath(); g.arc(sx, sy, R, 0, 7); g.stroke(); g.beginPath(); g.arc(sx, sy, R * 0.74, 0, 7); g.stroke();
  g.fillStyle = P2.rgba('#6b3550', 0.75); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 ${Math.round(0.42 * ppu)}px Georgia, serif`;
  g.fillText('KYOTO', sx, sy - 0.45 * ppu); g.fillText('14 OCT', sx, sy + 0.1 * ppu);
  g.font = `${Math.round(0.34 * ppu)}px Georgia, serif`; g.fillText('5:40 PM', sx, sy + 0.62 * ppu);
});

// ---- the pieces --------------------------------------------------------------------------------------------
const woodPaint = (planks = 1) => (P) => {
  P.gradient(P2.shade(C.wood, 0.12), P2.shade(C.wood, -0.14), 0.3);
  P.marks('hatch', { color: P2.shade(C.wood, -0.35), alpha: 0.35, size: 0.06, angle: 0.05 });
  P.innerShade(C.woodDark, { alpha: 0.45, blurPx: 8 });
};
const clayPaint = (base = C.clay, glaze = null) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(base, 0.12), P2.shade(base, -0.16), 0.2);
  if (glaze) P.layer((g) => { g.beginPath(); g.rect(box.x0 - 1, box.y0 + box.h * 0.45, box.w + 2, box.h); g.fill(); }, glaze, { depth: 0.6 });
  P.marks('dot', { color: P2.shade(base, 0.35), alpha: 0.35, size: 0.03, density: 0.5 });
  P.innerShade(P2.shade(base, -0.55), { alpha: 0.4, blurPx: 7 });
};

// 1. the potter's wheel with a half-made bowl (the photo fragment's subject)
const wheelPts = P2.fromDrawing((g) => {
  D.rect(g, -1.0, 0, 2.0, 1.15, 0.08);          // body
  D.rect(g, -0.12, 1.1, 0.24, 0.3);              // spindle
  D.ell(g, 0, 1.42, 1.05, 0.16);                 // wheel head
  D.poly(g, [[-0.55, 1.52], [0.55, 1.52], [0.42, 1.95], [-0.42, 1.95]]);   // the bowl being thrown
}, { w: 2.3, h: 2.1, name: 'wheel' }).map(([x, y]) => [x * 2.3, y * 2.3]);
H.popup(wheelPts, (P) => {
  const { box, g } = P;
  woodPaint()(P);
  P.layer((gg) => { gg.beginPath(); gg.ellipse(0, 1.42 * 2.3, 1.05 * 2.3, 0.2 * 2.3, 0, 0, 7); gg.fill(); }, '#6f7478', { depth: 0.8 });       // iron wheel head
  P.layer((gg) => { gg.beginPath(); gg.moveTo(-0.55 * 2.3, 1.52 * 2.3); gg.lineTo(0.55 * 2.3, 1.52 * 2.3); gg.lineTo(0.42 * 2.3, 1.95 * 2.3); gg.lineTo(-0.42 * 2.3, 1.95 * 2.3); gg.closePath(); gg.fill(); }, C.clayWet, { depth: 1 });
  P.marks('wave', { color: P2.shade(C.clayWet, 0.3), alpha: 0.55, size: 0.12, region: { x0: -1.2, x1: 1.2, y0: 1.55 * 2.3, y1: 1.9 * 2.3 } });   // throwing rings
  P.layer((gg) => { gg.beginPath(); gg.rect(box.x0 - 1, box.y0 + 0.2, box.w + 2, 0.5); gg.fill(); }, C.indigo, { depth: 0.6 });   // an indigo cloth over the body
  P.rim();
}, { x: 0, z: -4, sway: 0 });

// 2. a low stool beside the wheel
H.popup(P2.fromDrawing((g) => { D.rect(g, -0.7, 0.75, 1.4, 0.22, 0.06); D.rect(g, -0.6, 0, 0.16, 0.8); D.rect(g, 0.44, 0, 0.16, 0.8); }, { w: 1.6, h: 1.05, name: 'stool' }).map(([x, y]) => [x * 2.2, y * 2.2]),
  (P) => { woodPaint()(P); P.rim(); }, { x: -3.6, z: -2.6, yaw: 0.35 });

// 3. the shelf of finished bowls behind (layered: shelf board, then the bowls in front of it)
{
  const w = 10, h = 4.6;
  // back panel, then the frame WITH its bowls as one connected cut-out (bowls sit on the boards, posts join the rows)
  const panel = P2.shape.rect(w - 0.4, h - 0.2);
  rnd = P2.rng(31);
  const bowlSpots = [];
  for (let i = 0; i < 6; i++) bowlSpots.push([-w / 2 + 1.0 + i * 1.55, h * 0.48 + 0.28, 0.5 + rnd() * 0.2, 0.45 + rnd() * 0.35]);
  for (let i = 0; i < 5; i++) bowlSpots.push([-w / 2 + 1.5 + i * 1.75, 0.28, 0.48 + rnd() * 0.2, 0.5 + rnd() * 0.3]);
  const frame = P2.fromDrawing((g) => {
    D.rect(g, -w / 2, 0, 0.3, h); D.rect(g, w / 2 - 0.3, 0, 0.3, h);
    D.rect(g, -w / 2, 0, w, 0.3); D.rect(g, -w / 2, h * 0.48, w, 0.3); D.rect(g, -w / 2, h - 0.3, w, 0.3);
    for (const [bx, y, bw, bh] of bowlSpots) D.poly(g, [[bx - bw * 0.8, y - 0.05], [bx + bw * 0.8, y - 0.05], [bx + bw, y + bh], [bx - bw, y + bh]]);
  }, { w: w + 0.2, h: h + 0.1, name: 'shelf' });
  const BOWL = [C.celadon, C.clay, C.celadon, C.indigo, C.clay, C.celadon, C.clayWet, C.celadon, C.clay, C.indigo, C.celadon];
  const node = layeredCard([
    { pts: panel, paint: (P) => { P.fill(P2.shade(C.woodDark, -0.05)); P.marks('hatch', { color: P2.shade(C.woodDark, -0.3), alpha: 0.3, size: 0.06 }); P.innerShade('#2a1a10', { alpha: 0.4, blurPx: 10 }); } },
    { pts: frame, paint: (P) => {
      woodPaint()(P);
      bowlSpots.forEach(([bx, y, bw, bh], i) => P.layer((gg) => { gg.beginPath(); gg.moveTo(bx - bw * 0.8, y - 0.05); gg.lineTo(bx + bw * 0.8, y - 0.05); gg.lineTo(bx + bw, y + bh); gg.lineTo(bx - bw, y + bh); gg.closePath(); gg.fill(); }, BOWL[i % BOWL.length], { depth: 0.5 }));
      P.rim();
    }, z: 0.35 },
  ], H.cardOpts(-1.5, -10.5));
  H.popup(null, null, { node, height: h, x: -1.5, z: -10.5 });
}

// 4. paper screens at the back, cut by the top of the frame
for (const [x, k] of [[-8, 0], [0.5, 1], [9, 0]]) {
  H.popup(P2.shape.rect(8, 10), (P) => {
    const { box, g } = P;
    P.fill(P2.shade(C.paperShoji, -0.04 * k));
    P.draw(() => { g.fillStyle = P2.shade(C.wood, 0.05); for (let gx = box.x0; gx <= box.x1 + 0.01; gx += box.w / 4) g.fillRect(gx - 0.09, box.y0, 0.18, box.h); for (let gy = box.y0; gy <= box.y1 + 0.01; gy += box.h / 6) g.fillRect(box.x0, gy - 0.09, box.w, 0.18); });
    P.innerShade(P2.shade(C.paperShoji, -0.5), { alpha: 0.3, blurPx: 14 });
  }, { x, z: -16.5 - k * 0.8 });
}

// 5. the quote slip (a fragment: someone else's words), standing in front
H.popup(P2.roughen(P2.shape.rect(6.2, 2.5), P2.rng(5), { amp: 0.04 }), (P) => {
  P.fill(C.cream);
  P.marks('dot', { color: '#d8caa8', alpha: 0.4, size: 0.02, density: 0.3 });
  printText(P, ['“[A line your teacher', 'said at the wheel]”'], { x: -2.8, y: 1.75, size: 0.48, italic: true });
  printText(P, ['— [initials]'], { x: 2.8, y: 0.35, size: 0.32, color: '#5d5848', align: 'right', font: 'Inter, Arial, sans-serif' });
  P.innerShade('#8a7a58', { alpha: 0.25, blurPx: 6 }); P.rim();
}, { x: 4.4, z: -0.6, yaw: -0.38 });

// 6. the sense-note tag (smell, taste, touch)
H.popup(P2.fromDrawing((g) => { D.poly(g, [[-1.7, 0], [1.4, 0], [1.75, 0.6], [1.4, 1.2], [-1.7, 1.2]]); }, { w: 3.6, h: 1.3, name: 'tag' }), (P) => {
  const { g } = P;
  P.fill('#e9dcbf');
  P.draw(() => { g.fillStyle = C.ink; g.beginPath(); g.arc(1.2, 0.6, 0.11, 0, 7); g.fill(); });
  printText(P, ['smell · [wet clay, cedar]'], { x: -1.5, y: 0.6, size: 0.3, font: 'Inter, Arial, sans-serif' });
  P.rim();
}, { x: -4.8, z: 0.6, yaw: 0.32 });

// 7. the sound, pressed as a leaf: its veins come from the recording's loudness (24 sample values)
{
  rnd = P2.rng(77);
  const loud = Array.from({ length: 24 }, (_, i) => 0.35 + 0.5 * Math.abs(Math.sin(i * 0.7)) * (0.6 + rnd() * 0.4));   // placeholder loudness
  const leafPts = P2.fromDrawing((g) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(1.3, 0.6, 1.2, 2.6, 0, 3.6); g.bezierCurveTo(-1.2, 2.6, -1.3, 0.6, 0, 0); g.fill(); D.rect(g, -0.05, -0.0, 0.1, 0.4); }, { w: 2.8, h: 3.8, name: 'leaf' });
  const leafPaint = (P) => {
    const { g } = P;
    P.gradient(P2.shade(C.leaf, 0.1), P2.shade(C.leaf, -0.18), 0.1);
    P.draw(() => {
      g.strokeStyle = P2.rgba('#eee3c8', 0.75); g.lineCap = 'round';
      g.lineWidth = 0.06; g.beginPath(); g.moveTo(0, 0.2); g.lineTo(0, 3.45); g.stroke();
      loud.forEach((a, i) => { const y = 0.35 + i * 0.13, side = i % 2 ? 1 : -1, len = a * (1.05 - Math.abs(y - 1.6) * 0.35);
        g.lineWidth = 0.035; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(side * len * 0.5, y + 0.12, side * len, y + 0.32); g.stroke(); });
    });
    P.innerShade(P2.shade(C.leaf, -0.6), { alpha: 0.4, blurPx: 6 }); P.rim();
  };
  H.popup(leafPts.map(([x, y]) => [x * 1.25, y * 1.25]), leafPaint, { x: 6.6, z: -6.2, cross: true, sway: 0.4 });
}

// 8. clay jars and a water bucket on the floor
rnd = P2.rng(41);
const jar = (w, h) => P2.fromDrawing((g) => { g.beginPath(); g.moveTo(-w * 0.35, 0); g.bezierCurveTo(-w * 0.75, h * 0.3, -w * 0.6, h * 0.8, -w * 0.22, h * 0.88); g.lineTo(-w * 0.22, h); g.lineTo(w * 0.22, h); g.lineTo(w * 0.22, h * 0.88); g.bezierCurveTo(w * 0.6, h * 0.8, w * 0.75, h * 0.3, w * 0.35, 0); g.closePath(); g.fill(); }, { w: w * 1.6, h: h * 1.05, name: 'jar' });
for (const [x, z, w, h, base, glaze] of [[-6.4, -5.6, 1.6, 2.2, C.clay, C.indigo], [-7.6, -4.4, 1.1, 1.5, C.clayWet, null], [2.6, -8.4, 1.3, 1.9, C.clay, C.celadon], [8.2, -2.6, 1.4, 1.7, C.clayWet, null]])
  H.popup(jar(w, h), (P) => { clayPaint(base, glaze)(P); P.rim(); }, { x, z, yaw: (rnd() - 0.5) * 0.4 });
H.popup(P2.fromDrawing((g) => { D.poly(g, [[-0.8, 0], [0.8, 0], [0.95, 1.1], [-0.95, 1.1]]); D.rect(g, -1.0, 1.05, 2.0, 0.15); }, { w: 2.2, h: 1.3, name: 'bucket' }),
  (P) => { woodPaint()(P); P.marks('stripe', { color: C.woodDark, alpha: 0.5, size: 0.05 }); P.rim(); }, { x: 1.9, z: -1.4, yaw: -0.2 });

// 9. a paper lantern by the shelf, lit for dusk
H.popup(P2.fromDrawing((g) => { D.rect(g, -0.08, 0, 0.16, 2.6); D.ell(g, 0, 3.3, 0.7, 0.85); D.rect(g, -0.4, 4.05, 0.8, 0.16); }, { w: 1.6, h: 4.4, name: 'lantern' }),
  (P) => { const { g, box } = P; P.fill('#4a3424'); P.draw(() => { g.fillStyle = C.lamp; g.beginPath(); g.ellipse(0, 3.3, 0.62, 0.78, 0, 0, 7); g.fill(); g.strokeStyle = P2.rgba('#b07a3a', 0.6); g.lineWidth = 0.04; for (let y = 2.7; y < 3.95; y += 0.22) { g.beginPath(); g.moveTo(-0.6, y); g.lineTo(0.6, y); g.stroke(); } }); P.rim(); },
  { x: -7.4, z: -9.2 });
H.lamp(-7.4, 3.3, -9.0);

// 10. two plants in pots, slotted crosses
for (const [x, z, s] of [[-9.5, -1.8, 1.0], [9.8, -9.5, 1.2]]) {
  // one connected cut-out: pot, a stem from inside the pot, and leaves that all grow from the stem's top
  const plant = P2.fromDrawing((g) => {
    D.poly(g, [[-0.5, 0], [0.5, 0], [0.62, 0.8], [-0.62, 0.8]]);
    D.rect(g, -0.09, 0.6, 0.18, 0.75);
    for (let i = 0; i < 7; i++) { const a = -1.15 + i * 0.383, r = 0.62; g.beginPath(); g.ellipse(Math.sin(a) * r, 1.25 + Math.cos(a) * r, 0.22, 0.72, a, 0, 7); g.fill(); }
  }, { w: 3.0, h: 2.9, name: 'plant' });
  H.popup(plant.map(([px, py]) => [px * 1.6, py * 1.6]), (P) => {
    const { box, g } = P;
    P.gradient('#6f7d52', '#56653f', 0);
    P.layer((gg) => { gg.beginPath(); gg.rect(box.x0 - 1, box.y0 - 1, box.w + 2, 0.8 * 1.6 + 1); gg.fill(); }, C.clay, { depth: 0.7 });
    P.innerShade('#2f3a22', { alpha: 0.35, blurPx: 6 }); P.rim();
  }, { x, z, cross: true, scale: s, sway: 0.5 });
}

// 11. big blurred jars across the bottom edge sell the miniature scale
for (const [sx, dz, s] of [[-1.0, 5.5, 2.2], [1.02, 6.5, 2.6]]) {
  const p = H.groundAt(sx, -1); if (!p) continue;
  H.popup(jar(1.4, 2.0), (P) => { clayPaint(C.clayWet, null)(P); P.rim(); }, { x: p.x, z: p.z + dz, scale: s });
}

H.start();

// the 3D canvas lives on the front face of the postcard element, so the page can pull back and flip the card
document.getElementById('front').appendChild(H.renderer.domElement);

// tap (not drag) the card to bring it back, tap again to press it flat; ignored while the card is pulled back or turned
let open = false, down = null;
const CARD = {
  locked: true,   // the page decides what a tap does (go in, step out, read the back)
  get open() { return open; },
  toggle(v = !open) { open = v; H.setOpen(open); document.body.dataset.open = open ? '1' : '0'; },
};
addEventListener('pointerdown', (e) => { if (CARD.locked || (e.target.closest && e.target.closest('[data-ui]'))) return; down = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => { if (!down) return; const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null; if (moved < 8 && !CARD.locked) CARD.toggle(); });
window.CARD = CARD;
document.body.dataset.ready = '1';
