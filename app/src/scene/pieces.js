// Paper pieces for the things a Moment's fragments show or name (ticket 17/10: the AI's `elements`).
// Each stands up as one cut card in the Moment's colours, placed where it belongs (sky, far bank, river, foreground).
// Things that move are also given to paper-life (rain, snow, birds, stars at evening).
import * as P2 from '../lib/papercraft/paperkit-2d.js';

const D = P2.draw2;

/**
 * @param {object} H the harness; @param {object} life paper-life; @param {string[]} elements
 * @param {{P: object, r: () => number, ink: string, RIVER_Z: (x: number) => number}} ctx
 */
export function addPieces(H, life, elements, { P, r, ink, RIVER_Z, customs = [], indoor = false }) {
  const has = (e) => elements.includes(e);
  const at = (x0, x1) => x0 + r() * (x1 - x0);
  const card = (pts, paint, opts) => H.popup(pts, (Pc) => { paint(Pc); Pc.rim(); }, opts);
  const flat = (c) => (Pc) => Pc.gradient(P2.shade(c, 0.08), P2.shade(c, -0.12), 0.2);

  if (has('sun')) {   // a big low sun on a stem behind the hills, the colour of the reading
    // a paper sun on a stem, standing on the far bank in front of the hills (the camera looks down, so the sky is not in view)
    card(P2.fromDrawing((g) => { D.ell(g, 0, 5.2, 2.4, 2.4); D.rect(g, -0.1, 0, 0.2, 3.2); }, { w: 5, h: 7.8, name: 'sun' }),
      (Pc) => { Pc.fill('#6a3a22'); Pc.layer((g) => { g.beginPath(); g.ellipse(0, 5.2, 2.4, 2.4, 0, 0, 7); g.fill(); }, P2.mix(P.sun, '#e0461c', 0.55), { depth: 1 }); Pc.layer((g) => { g.beginPath(); g.ellipse(-0.5, 5.5, 1.3, 1.3, 0, 0, 7); g.fill(); }, '#ffcf6a', { depth: 0.5 }); },
      { x: at(-20, -8), z: -12.6, sway: 0.1 });
  }
  if (has('moon')) {
    card(P2.fromDrawing((g) => { D.ell(g, 0, 12, 2.2, 2.2); D.rect(g, -0.08, 0, 0.16, 10); }, { w: 4.6, h: 14.4, name: 'moon' }),
      (Pc) => { Pc.fill('#5a5048'); Pc.layer((g) => { g.beginPath(); g.ellipse(0, 12, 2.2, 2.2, 0, 0, 7); g.fill(); }, '#f3eedc', { depth: 1 }); },
      { x: at(-16, 16), z: -27 });
  }
  if (has('clouds')) {
    for (let i = 0; i < 4; i++) {
      const w = at(5, 9);
      card(P2.fromDrawing((g) => { D.ell(g, 0, 0.9, w / 2, 0.9); D.ell(g, -w * 0.18, 1.5, w * 0.22, 0.9); D.ell(g, w * 0.15, 1.7, w * 0.24, 1.1); }, { w: w + 0.4, h: 3, name: 'cloud' }),
        flat('#f7f2e6'), { x: at(-40, 40), z: -30 + r() * 4, base: 15 + r() * 6, sway: 0.15 });
    }
  }
  if (has('trees')) {
    const acacia = (w, h) => P2.fromDrawing((g) => {
      D.poly(g, [[-0.14, 0], [0.14, 0], [0.1, h * 0.7], [w * 0.22, h * 0.86], [w * 0.2, h * 0.9], [0, h * 0.76], [-w * 0.2, h * 0.9], [-w * 0.22, h * 0.86], [-0.1, h * 0.7]]);
      for (let i = 0; i < 6; i++) D.ell(g, -w / 2 + (i + 0.5) * w / 6, h * 0.9, w / 6 * 0.95, h * 0.1);
    }, { w: w + 0.6, h: h * 1.05, name: 'tree' });
    for (let i = 0; i < 4; i++) card(acacia(at(4.5, 7.5), at(4.5, 6.5)), flat(P2.shade(P.hills[3], -0.2)), { x: at(-34, 34), z: at(-16, -12), yaw: (r() - 0.5) * 0.5, sway: 0.25 });
  }
  if (has('flowers')) {
    for (let i = 0; i < 8; i++) {
      const c = ['#e8a0a8', '#f2d06b', '#f6efe3', '#c98fc4'][i % 4];
      card(P2.fromDrawing((g) => { D.rect(g, -0.04, 0, 0.08, 1.1); for (let k = 0; k < 5; k++) { const a = k * 1.2566; D.ell(g, Math.cos(a) * 0.28, 1.3 + Math.sin(a) * 0.28, 0.2, 0.2); } }, { w: 1, h: 1.8, name: 'flower' }),
        (Pc) => { Pc.fill('#5b7646'); Pc.layer((g) => { for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.beginPath(); g.ellipse(Math.cos(a) * 0.28, 1.3 + Math.sin(a) * 0.28, 0.2, 0.2, 0, 0, 7); g.fill(); } }, c, { depth: 1 }); },
        { x: at(-30, 30), z: at(0, 5), cross: true, sway: 0.6, scale: at(0.9, 1.3) });
    }
  }
  if (has('animals')) {   // a few grazing silhouettes on the far bank, as in a savannah
    // an antelope (not a long-necked thing): a deep body, a short neck, horns and ears, a flick of tail; most graze, one looks up
    const animal = (s, up) => P2.fromDrawing((g) => {
      D.ell(g, 0, 1.3 * s, 0.95 * s, 0.4 * s);                                    // body
      D.poly(g, [[-0.85 * s, 1.5 * s], [-1.15 * s, 1.05 * s], [-1.05 * s, 1.0 * s], [-0.8 * s, 1.3 * s]]);   // tail
      for (const lx of [-0.68, -0.5, 0.5, 0.68]) D.rect(g, lx * s - 0.05 * s, 0, 0.1 * s, 1.05 * s);    // thin legs
      if (up) {   // head up, alert
        D.poly(g, [[0.6 * s, 1.55 * s], [0.95 * s, 1.95 * s], [1.15 * s, 1.85 * s], [0.9 * s, 1.25 * s]]);
        D.ell(g, 1.2 * s, 1.92 * s, 0.26 * s, 0.13 * s);
        D.poly(g, [[1.02 * s, 2.0 * s], [0.9 * s, 2.45 * s], [0.97 * s, 2.46 * s], [1.1 * s, 2.02 * s]]);   // horn
        D.poly(g, [[0.98 * s, 1.98 * s], [0.78 * s, 2.12 * s], [0.95 * s, 2.06 * s]]);                       // ear
      } else {    // grazing: the neck reaches down to the grass
        D.poly(g, [[0.6 * s, 1.5 * s], [1.15 * s, 0.75 * s], [1.3 * s, 0.85 * s], [0.85 * s, 1.15 * s]]);
        D.ell(g, 1.3 * s, 0.68 * s, 0.24 * s, 0.12 * s);
        D.poly(g, [[1.12 * s, 0.82 * s], [0.98 * s, 1.15 * s], [1.05 * s, 1.17 * s], [1.2 * s, 0.84 * s]]);   // horn
      }
    }, { w: 4 * s, h: 2.6 * s, name: 'animal' });
    for (let i = 0; i < 3; i++) card(animal(at(1.5, 1.9), i === 1), flat('#4a3a2c'), { x: at(-26, 26), z: RIVER_Z(0) - 3 - r() * 2, yaw: (r() - 0.5) * 0.3 });
  }
  if (has('boat')) {
    card(P2.fromDrawing((g) => { D.poly(g, [[-2.2, 0.4], [2.2, 0.4], [1.6, 0], [-1.6, 0]]); D.rect(g, -0.06, 0.4, 0.12, 2.6); D.poly(g, [[0.1, 0.9], [1.5, 0.9], [0.1, 2.8]]); }, { w: 4.6, h: 3.2, name: 'boat' }),
      (Pc) => { Pc.fill('#6b4a33'); Pc.layer((g) => { g.beginPath(); g.moveTo(0.1, 0.9); g.lineTo(1.5, 0.9); g.lineTo(0.1, 2.8); g.fill(); }, '#f6efe3', { depth: 1 }); },
      { x: at(-12, 12), z: RIVER_Z(0), sway: 0.3 });
  }
  if (has('house')) {
    for (let i = 0; i < 2; i++) {
      const w = at(2.6, 3.6);
      card(P2.fromDrawing((g) => { D.rect(g, -w / 2, 0, w, w * 0.7); D.poly(g, [[-w * 0.62, w * 0.68], [w * 0.62, w * 0.68], [0, w * 1.15]]); }, { w: w * 1.3, h: w * 1.2, name: 'house' }),
        (Pc) => { Pc.fill('#efe4cc'); Pc.layer((g) => { g.beginPath(); g.moveTo(-w * 0.62, w * 0.68); g.lineTo(w * 0.62, w * 0.68); g.lineTo(0, w * 1.15); g.fill(); }, '#8a4a3a', { depth: 1 }); Pc.layer((g) => { g.fillRect(-0.3, 0, 0.6, 0.9); g.fillRect(w * 0.2, 0.9, 0.5, 0.5); }, '#4a3a2c', { depth: 0.5 }); },
        { x: at(-30, 30), z: at(-17, -14), yaw: (r() - 0.5) * 0.4 });
    }
  }
  if (has('lantern')) {
    const x = at(-10, 10), z = at(-3, 0);
    card(P2.fromDrawing((g) => { D.rect(g, -0.06, 0, 0.12, 2.4); D.ell(g, 0, 3, 0.6, 0.75); }, { w: 1.4, h: 3.9, name: 'lantern' }),
      (Pc) => { Pc.fill('#4a3424'); Pc.layer((g) => { g.beginPath(); g.ellipse(0, 3, 0.55, 0.7, 0, 0, 7); g.fill(); }, '#ffc77a', { depth: 0.6 }); }, { x, z });
    H.lamp(x, 3, z + 0.2);
  }
  if (has('fire')) {
    const x = at(-8, 8), z = at(-2, 1);
    card(P2.fromDrawing((g) => { D.poly(g, [[-0.9, 0], [0.9, 0], [0.5, 0.9], [0.25, 0.5], [0, 1.6], [-0.3, 0.6], [-0.55, 1.0]]); }, { w: 2, h: 1.8, name: 'fire' }),
      (Pc) => { Pc.gradient('#f6c34a', '#d8461c', Math.PI / 2); }, { x, z, sway: 0.5 });
    H.lamp(x, 1, z);
    life.puffs({ at: [[x, 1.6, z]], perEmitter: 3, colors: ['#e9e1d2', '#d8cfbf'] });
  }
  if (has('train')) {
    const car = (k) => P2.fromDrawing((g) => { D.rect(g, -1.8, 0.4, 3.6, 1.5); D.rect(g, -1.7, 1.85, 3.4, 0.25); D.ell(g, -1.1, 0.35, 0.35, 0.35); D.ell(g, 1.1, 0.35, 0.35, 0.35); if (k === 0) D.rect(g, 1.0, 1.9, 0.4, 0.8); }, { w: 4, h: 3, name: 'carriage' });
    const x0 = at(-20, 6);
    for (let k = 0; k < 3; k++) card(car(k), (Pc) => { Pc.fill(k === 0 ? '#3f4c6b' : '#6b3550'); Pc.layer((g) => { for (let w = -1.4; w < 1.3; w += 0.7) g.fillRect(w, 1.15, 0.45, 0.45); }, '#f6e7c0', { depth: 0.5 }); }, { x: x0 + k * 4.1, z: -9 });
  }
  if (has('bridge')) {
    card(P2.fromDrawing((g) => { g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(0, 3.4, 6, 0); g.lineTo(6, 0.6); g.quadraticCurveTo(0, 4, -6, 0.6); g.closePath(); g.fill(); for (let x = -4.5; x <= 4.5; x += 1.5) D.rect(g, x - 0.08, 0.3, 0.16, 3 - Math.abs(x) * 0.45); }, { w: 12.4, h: 4.4, name: 'bridge' }),
      flat('#7a5236'), { x: at(-8, 8), z: RIVER_Z(0) - 0.4 });
  }
  // indoor things: pots and bowls on the floor and the table, a cup, a stack of books, a plant
  const pot = (w, h) => P2.fromDrawing((g) => { g.beginPath(); g.moveTo(-w * 0.35, 0); g.bezierCurveTo(-w * 0.75, h * 0.3, -w * 0.6, h * 0.8, -w * 0.22, h * 0.88); g.lineTo(-w * 0.26, h); g.lineTo(w * 0.26, h); g.lineTo(w * 0.22, h * 0.88); g.bezierCurveTo(w * 0.6, h * 0.8, w * 0.75, h * 0.3, w * 0.35, 0); g.closePath(); g.fill(); }, { w: w * 1.6, h: h * 1.05, name: 'pot' });
  const clay = (base, glaze) => (Pc) => { const { box } = Pc; Pc.gradient(P2.shade(base, 0.12), P2.shade(base, -0.16), 0.2); if (glaze) Pc.layer((g) => { g.fillRect(box.x0 - 1, box.y0 + box.h * 0.5, box.w + 2, box.h); }, glaze, { depth: 0.6 }); };
  if (has('pottery')) {
    for (const [w, h, b, gl] of [[1.8, 2.4, '#b07f5c', '#86a796'], [1.3, 1.6, '#8e6247', null], [2.2, 1.2, '#c49a74', '#3f4c6b'], [1.5, 2, '#b07f5c', null]])
      card(pot(w, h), clay(b, gl), { x: at(-24, 24), z: at(-4, 1), yaw: (r() - 0.5) * 0.5 });
    // a potter's wheel with a half-made bowl
    card(P2.fromDrawing((g) => { D.rect(g, -1.2, 0, 2.4, 1.4); D.rect(g, -0.14, 1.35, 0.28, 0.35); D.ell(g, 0, 1.75, 1.3, 0.2); D.poly(g, [[-0.7, 1.85], [0.7, 1.85], [0.55, 2.4], [-0.55, 2.4]]); }, { w: 2.8, h: 2.6, name: 'wheel' }),
      (Pc) => { Pc.gradient('#7f5536', '#5e3c25', 0.3); Pc.layer((g) => { g.beginPath(); g.moveTo(-0.7, 1.85); g.lineTo(0.7, 1.85); g.lineTo(0.55, 2.4); g.lineTo(-0.55, 2.4); g.fill(); }, '#8e6247', { depth: 1 }); },
      { x: at(-6, 6), z: -5, scale: 1.6 });
  }
  if (has('cup')) {
    card(P2.fromDrawing((g) => { D.poly(g, [[-0.45, 0], [0.45, 0], [0.55, 0.9], [-0.55, 0.9]]); g.beginPath(); g.ellipse(0.7, 0.5, 0.25, 0.25, 0, 0, 7); g.fill(); }, { w: 1.6, h: 1, name: 'cup' }),
      clay('#efe6d2', '#86a796'), { x: at(14, 22), z: -8.6, base: 3.5, scale: 1.4 });
  }
  if (has('books')) {
    card(P2.fromDrawing((g) => { D.rect(g, -1.4, 0, 2.8, 0.45); D.rect(g, -1.2, 0.45, 2.4, 0.4); D.rect(g, -1.3, 0.85, 2.5, 0.42); }, { w: 3, h: 1.4, name: 'books' }),
      (Pc) => { Pc.fill('#6b3550'); Pc.layer((g) => { g.fillRect(-1.2, 0.45, 2.4, 0.4); }, '#3f4c6b', { depth: 0.6 }); Pc.layer((g) => { g.fillRect(-1.3, 0.85, 2.5, 0.42); }, '#c4963f', { depth: 0.6 }); },
      { x: at(-14, 14), z: at(-3, 1), yaw: (r() - 0.5) * 0.4, scale: 1.4 });
  }
  if (has('plant')) {
    card(P2.fromDrawing((g) => { D.poly(g, [[-0.5, 0], [0.5, 0], [0.62, 0.8], [-0.62, 0.8]]); D.rect(g, -0.08, 0.6, 0.16, 0.8); for (let i = 0; i < 7; i++) { const a = -1.15 + i * 0.383; D.ell(g, Math.sin(a) * 0.62, 1.3 + Math.cos(a) * 0.62, 0.2, 0.7); } }, { w: 3, h: 2.9, name: 'plant' }),
      (Pc) => { const { box } = Pc; Pc.gradient('#6f7d52', '#56653f', 0); Pc.layer((g) => { g.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, 1.8); }, '#b07f5c', { depth: 0.7 }); },
      { x: at(-30, 30), z: at(-3, 2), cross: true, sway: 0.3, scale: 1.6 });
  }
  // on-the-fly pieces (behind the switch): the AI's own silhouette, cut, coloured and lit like the rest. A shape that
  // does not trace into one usable cut is left out.
  const HEIGHTS = { small: 2, medium: 3.4, large: 6 };
  for (const c of customs.slice(0, 3)) {
    try {
      const h = HEIGHTS[c.size] || 3, k = h / 10;
      const pts = P2.fromDrawing((g) => { D.poly(g, c.points.map(([x, y]) => [(x - 5) * k, y * k])); }, { w: 10 * k + 0.4, h: 10 * k + 0.3, res: Math.max(12, 60 / k), name: `custom ${c.name}` });
      if (!pts || pts.length < 4) continue;
      const [a, b] = [c.colors[0], c.colors[1] || P2.shade(c.colors[0], -0.25)];
      const paint = (Pc) => { Pc.gradient(P2.shade(a, 0.1), b, 0.25); Pc.marks('dot', { color: P2.shade(a, -0.3), alpha: 0.2, size: 0.02, density: 0.3 }); Pc.rim(); };
      const where = c.place === 'sky'
        ? { x: at(-20, -8), z: -12.6 }                                       // on a stem would need a stem: stand it on the far bank, like the sun
        : c.place === 'water' && !indoor ? { x: at(-14, 14), z: RIVER_Z(0) }
        : c.place === 'table' && indoor ? { x: at(14, 22), z: -8.6, base: 3.5 }
        : c.size === 'large' && !indoor ? { x: at(4, 10), z: RIVER_Z(0) - 2 }   // right of the middle, clear of the prints   // a large thing stands on the far bank, like the grazers
        : { x: at(-24, 24), z: at(-5, 1) };
      H.popup(pts, paint, { ...where, yaw: (r() - 0.5) * 0.4 });
    } catch (err) { console.warn('[pieces] skipped a custom piece', err); }
  }
  // things that move
  if (has('rain')) life.fallers({ count: 140, cut: 'streak', streak: true, colors: ['#c9d6e0', '#e3ebf0'], size: [0.08, 0.12], fall: [6, 8], sway: 0.05, tumble: 0, land: 0.4, day: 1, night: 1 });
  if (has('snow')) life.fallers({ count: 90, cut: 'flake', colors: ['#fbf7ef', '#eef2f4'], size: [0.1, 0.16], fall: [0.5, 0.9], day: 1, night: 1 });
  if (has('birds')) life.flock({ size: 7, every: 6, cross: 14, height: 4, span: 70, colors: [ink, '#5a5048'], day: 1, night: 1 });
  if (has('stars')) life.motes({ count: 50, colors: ['#fff6d8'], glow: 0.9, size: [0.02, 0.03], height: [5, 9], speed: [0.02, 0.05], near: 14, day: 0.2, night: 1.2 });
}
