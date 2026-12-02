// The sound of a Moment's place (ticket 17), all synthesised, quiet under the music: the kind of land decides what
// is heard (a room's hush and a clock indoors, wind across ridges, waves on a beach, a city's hum and rain, a river's
// murmur, open wind and birds elsewhere). Birds come out as the light goes, outdoors. Sounds the person recorded are
// played only when they ask (Play the sound).
export function startAmbience({ mood, form = 'hills' }) {
  let ctx = null, out = null, wind = null, birds = 0, eve = 0, timers = [];
  const indoor = form === 'indoors', city = form === 'city', beach = form === 'beach', water = form === 'water';
  const mountains = form === 'mountains' || form === 'plain-mountains';
  const level = ({ calm: 0.05, fresh: 0.06, warm: 0.04, blue: 0.07 }[mood] ?? 0.05) * (mountains ? 1.4 : 1);

  const noise = (seconds, colour = 'brown') => {
    const len = ctx.sampleRate * seconds, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (colour === 'white') d[i] = w * 0.5; else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; } }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; return src;
  };
  const filter = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const lfo = (rate, depth, target) => { const o = ctx.createOscillator(), g = gain(depth); o.frequency.value = rate; o.connect(g); g.connect(target); o.start(); };
  const chain = (...nodes) => { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; };

  function build() {
    if (!indoor) {
      // wind: brown noise through a slowly moving band; low and wide in the mountains, faint in a city
      const src = noise(4), bp = filter('bandpass', mountains ? 260 : 420, mountains ? 0.45 : 0.6);
      wind = gain(level * (city ? 0.35 : 1));
      lfo(mountains ? 0.04 : 0.07, mountains ? 120 : 180, bp.frequency);
      chain(src, bp, wind, out); src.start();
    }
    if (indoor) {
      // a room: a low hush and a soft clock
      const hush = noise(4), lp = filter('lowpass', 260); chain(hush, lp, gain(0.035), out); hush.start();
      timers.push(setInterval(() => tick(), 1000));
    }
    if (beach) {
      // waves: a band of noise that swells in and draws back, about every eight seconds
      const sea = noise(6), bp = filter('bandpass', 600, 0.4), swell = gain(0);
      chain(sea, bp, swell, out); sea.start();
      const o = ctx.createOscillator(), d = gain(0.045); o.frequency.value = 0.12; o.connect(d); d.connect(swell.gain); o.start();
      swell.gain.value = 0.05;
      const hiss = noise(6, 'white'), hp = filter('highpass', 3000), hg = gain(0); chain(hiss, hp, hg, out); hiss.start();
      const o2 = ctx.createOscillator(), d2 = gain(0.012); o2.frequency.value = 0.12; o2.connect(d2); d2.connect(hg.gain); o2.start(); hg.gain.value = 0.012;
    }
    if (water) {
      // a river: a quick, small murmur
      const r = noise(4, 'white'), bp = filter('bandpass', 900, 0.9), g = gain(0.02);
      lfo(3.3, 0.008, g.gain); chain(r, bp, g, out); r.start();
    }
    if (city) {
      // a city at night: a low traffic hum and a light rain hiss
      const hum = noise(4), lp = filter('lowpass', 140), hg = gain(0.06); lfo(0.05, 0.02, hg.gain); chain(hum, lp, hg, out); hum.start();
      const rain = noise(4, 'white'), hp = filter('highpass', 2500), rg = gain(0.018); chain(rain, hp, rg, out); rain.start();
    }
    if (!indoor && !city) timers.push(setInterval(() => { if (Math.random() < (form === 'plain' || form === 'plain-mountains' ? 0.3 : 0.15) + eve * 0.5) chirp(); }, 1400));
  }
  function tick() {
    if (!ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = gain(0), bp = filter('bandpass', 2400, 6);
    o.type = 'square'; o.frequency.value = 1800; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.006, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    chain(o, bp, g, out); o.start(t); o.stop(t + 0.04);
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
    start() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); out.gain.setTargetAtTime(1, ctx.currentTime, 0.5); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination); out.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
      build();
    },
    stop() { if (ctx) out.gain.setTargetAtTime(0, ctx.currentTime, 0.3); },
    /** 0 day .. 1 evening: the wind drops, more birds. */
    evening(k) { eve = k; if (wind && ctx) wind.gain.setTargetAtTime(level * (city ? 0.35 : 1) * (1 - k * 0.5), ctx.currentTime, 0.4); },
    dispose() { timers.forEach(clearInterval); ctx?.close(); },
  };
}
