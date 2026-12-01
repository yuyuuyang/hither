// A short felt-piano piece per Moment (ticket 17), played by the papercraft kit's FeltPianoPlayer.
// The Moment's mood picks the key and colour: calm and fresh in major keys, warm a little slower and lower,
// blue in a minor key. The seed varies the melody so each Moment has its own tune. Quiet by design.
import { rng } from '../ui/paint.js';

const KEYS = {
  calm: { root: 60, bpm: 66, prog: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], scale: [0, 2, 4, 7, 9] },
  fresh: { root: 62, bpm: 72, prog: [[0, 4, 7, 14], [7, 11, 14, 19], [9, 12, 16, 21], [5, 9, 12, 16]], scale: [0, 2, 4, 7, 9] },
  warm: { root: 58, bpm: 60, prog: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]], scale: [0, 2, 4, 7, 9, 11] },
  blue: { root: 57, bpm: 58, prog: [[0, 3, 7, 10], [8, 12, 15, 19], [3, 7, 10, 14], [10, 14, 17, 21]], scale: [0, 3, 5, 7, 10] },
};

/**
 * @param {string} mood the palette mood (calm, fresh, warm, blue)
 * @param {number} seed
 * @param {{warmth?: number, energy?: number} | null} feel the AI reading, averaged over the Moment: warmth picks a major
 *   or minor key and how low it sits, energy the tempo and how many notes there are (a still moment is sparse).
 */
export function scoreFor(mood, seed = 1, feel = null) {
  let K = KEYS[mood] || KEYS.calm;
  if (feel && Number.isFinite(feel.warmth)) K = feel.warmth >= 0.62 ? KEYS.warm : feel.warmth <= 0.35 ? KEYS.blue : feel.energy >= 0.6 ? KEYS.fresh : KEYS.calm;
  const energy = feel && Number.isFinite(feel.energy) ? feel.energy : 0.45;
  K = { ...K, bpm: Math.round(50 + energy * 36) };                  // 50 (still) to 86 (lively)
  const rest = 0.45 - energy * 0.35;                                 // a still moment leaves more silence
  const r = rng(seed);
  const bars = [];
  for (let rep = 0; rep < 2; rep++) {
    K.prog.forEach((c, i) => {
      const chord = c.map((n) => K.root - 12 + n);
      const melody = [];
      for (let b = 0; b < 4; b += r() < 0.5 ? 1 : 2) {
        if (r() < rest) continue;
        const deg = K.scale[Math.floor(r() * K.scale.length)];
        melody.push([b + (r() < 0.2 ? 0.5 : 0), K.root + 12 + deg - (deg > 7 && r() < 0.5 ? 12 : 0), 0.18 + r() * 0.1]);
      }
      bars.push({ beats: 4, chord, bass: [[0, K.root - 24 + c[0]], ...(i % 2 ? [[2, K.root - 24 + c[2]]] : [])], melody: rep === 0 && i === 0 ? [] : melody });
    });
  }
  return { bpm: K.bpm, bars, gain: 0.42, seed, wet: 0.38 };
}
