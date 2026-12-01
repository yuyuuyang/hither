// The air of a Moment (ticket 17): soft wind always, a few evening birds as the light goes, all synthesised
// (no samples). Quiet under the music. Sounds the person recorded are played only when they ask (Play the sound).
export function startAmbience({ mood }) {
  let ctx = null, out = null, wind = null, birds = 0, eve = 0, timer = null;
  const level = { calm: 0.05, fresh: 0.06, warm: 0.04, blue: 0.07 }[mood] ?? 0.05;
  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); out.gain.setTargetAtTime(1, ctx.currentTime, 0.5); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination); out.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
    // wind: brown noise through a slowly moving band-pass
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.value = level;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 180; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
    src.connect(bp); bp.connect(g); g.connect(out); src.start();
    wind = g;
    timer = setInterval(() => { if (Math.random() < 0.15 + eve * 0.5) chirp(); }, 1400);
  }
  function chirp() {
    if (!ctx || birds > 3) return; birds++;
    const t0 = ctx.currentTime, n = 2 + Math.floor(Math.random() * 3), base = 2300 + Math.random() * 900, pan = ctx.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(out);
    for (let k = 0; k < n; k++) {
      const o = ctx.createOscillator(), gg = ctx.createGain(), t = t0 + k * 0.13;
      o.type = 'sine'; o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * 1.4, t + 0.07);
      gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.025, t + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(gg); gg.connect(pan); o.start(t); o.stop(t + 0.12);
    }
    setTimeout(() => birds--, 600);
  }
  return {
    start,
    stop() { if (ctx) out.gain.setTargetAtTime(0, ctx.currentTime, 0.3); },
    /** 0 day .. 1 evening: the wind drops, more birds. */
    evening(k) { eve = k; if (wind && ctx) wind.gain.setTargetAtTime(level * (1 - k * 0.5), ctx.currentTime, 0.4); },
    dispose() { clearInterval(timer); ctx?.close(); },
  };
}
