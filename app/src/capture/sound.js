// Sound fragments: recording with the microphone, and reading the loudness
// of a recording once, at save, for the sound leaf on the card (ticket 07).

/** How many loudness values each sound keeps. */
export const LOUDNESS_POINTS = 24;

/** Longest recording, in seconds. Keeps sounds small on the phone (ADR-0003). */
export const MAX_RECORDING_SECONDS = 5 * 60;

/**
 * Largest chosen recording, in bytes. Five minutes of a phone voice memo is
 * about 2 to 5 MB; 15 MB leaves room for better quality but refuses long
 * uncompressed files, which would also be slow to decode on a phone.
 */
export const MAX_SOUND_BYTES = 15 * 1024 * 1024;

/**
 * Checks a chosen recording before it is decoded. `duration` is in seconds
 * (from the file's own header, read by an <audio> element), or null when the
 * phone could not tell. Pure: tested in Node.
 * @returns {null|'too-big'|'too-long'} null when it can be used
 */
export function checkChosenSound({ size, duration }) {
  if (Number.isFinite(size) && size > MAX_SOUND_BYTES) return 'too-big';
  if (Number.isFinite(duration) && duration > MAX_RECORDING_SECONDS + 0.5) return 'too-long';
  return null;
}

/**
 * The length of a recording from its header, without decoding it. Resolves
 * seconds, or null if the phone cannot tell within a few seconds.
 */
export function soundLength(blob, timeoutMs = 4000) {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    const url = URL.createObjectURL(blob);
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(url);
      audio.removeAttribute('src');
      resolve(Number.isFinite(v) ? v : null);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(null);
    setTimeout(() => finish(null), timeoutMs);
    audio.src = url;
  });
}

/**
 * Loudness from start to end as `points` numbers from 0 to 1 (the loudest
 * part is 1). Each number is the RMS level of one equal slice of the sound,
 * averaged over the channels. Silence gives all zeros. Pure: tested in Node.
 * @param {Float32Array[]} channels Raw samples, one array per channel.
 */
export function loudnessFromChannels(channels, points = LOUDNESS_POINTS) {
  const length = channels.length ? channels[0].length : 0;
  const out = new Array(points).fill(0);
  if (!length) return out;
  for (let p = 0; p < points; p++) {
    const start = Math.floor((p * length) / points);
    const end = Math.max(start + 1, Math.floor(((p + 1) * length) / points));
    let sum = 0;
    let n = 0;
    for (const ch of channels) {
      for (let i = start; i < end && i < length; i++) {
        sum += ch[i] * ch[i];
        n++;
      }
    }
    out[p] = n ? Math.sqrt(sum / n) : 0;
  }
  const max = Math.max(...out);
  return out.map((v) => (max > 0 ? Math.round((v / max) * 1000) / 1000 : 0));
}

/**
 * Decodes a recording with the Web Audio API and returns its loudness and
 * length. Resolves {loudness: null, duration: null} if the phone cannot read
 * it; the sound is still saved.
 * @param {Blob} blob
 */
export async function readSound(blob) {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return { loudness: null, duration: null };
  let ctx;
  try {
    ctx = new Ctx();
    const data = await blob.arrayBuffer();
    // Older Safari only has the callback form of decodeAudioData.
    const audio = await new Promise((resolve, reject) => {
      const p = ctx.decodeAudioData(data, resolve, reject);
      if (p && p.then) p.then(resolve, reject);
    });
    const channels = [];
    for (let c = 0; c < audio.numberOfChannels; c++) channels.push(audio.getChannelData(c));
    return { loudness: loudnessFromChannels(channels), duration: Math.round(audio.duration * 10) / 10 };
  } catch {
    return { loudness: null, duration: null };
  } finally {
    if (ctx && ctx.close) ctx.close().catch(() => {});
  }
}

/** True when this browser can record from the microphone. */
export function canRecord() {
  return !!(globalThis.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

/**
 * Starts recording from the microphone.
 * Resolves with {stop(): Promise<Blob>, cancel()} once recording has begun.
 * Rejects if the microphone is refused or missing. If the browser gives the
 * microphone but cannot record from it, the microphone is let go and the
 * error has `reason: 'unsupported'`.
 */
export async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const releaseMic = () => stream.getTracks().forEach((t) => t.stop());
  const chunks = [];
  let recorder;
  try {
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.start();
  } catch (cause) {
    releaseMic();
    const err = new Error('This browser cannot record.');
    err.reason = 'unsupported';
    err.cause = cause;
    throw err;
  }
  return {
    stop() {
      return new Promise((resolve) => {
        recorder.onstop = () => {
          releaseMic();
          resolve(new Blob(chunks, { type: recorder.mimeType || (chunks[0] && chunks[0].type) || 'audio/webm' }));
        };
        if (recorder.state === 'inactive') recorder.onstop();
        else recorder.stop();
        // Let go of the microphone now, not when the last data arrives.
        releaseMic();
      });
    },
    cancel() {
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
      releaseMic();
    },
  };
}
