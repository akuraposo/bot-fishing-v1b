// ABYSSAL ANGLER — all sound is synthesized with WebAudio: sonar pings,
// the reel's ratchet, line strain, splashes, and a low deep-water drone.
// No audio files, no network. Starts on the first user gesture.

let ctx = null;
let muted = false;
let droneNodes = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  startDrone();
}

export function toggleMute() {
  muted = !muted;
  if (droneNodes) droneNodes.gain.gain.value = muted ? 0 : 0.035;
  return muted;
}

export function isMuted() { return muted; }

function tone({ freq = 440, end = null, type = 'sine', dur = 0.2, gain = 0.12, delay = 0 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst({ dur = 0.25, gain = 0.1, lowpass = 900, delay = 0 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

// The deep itself: two detuned low sines through a slow swell.
function startDrone() {
  const gain = ctx.createGain();
  gain.gain.value = muted ? 0 : 0.035;
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 0.014;
  lfo.connect(lfoGain).connect(gain.gain);
  for (const freq of [52, 78.5]) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    osc.connect(gain);
    osc.start();
  }
  gain.connect(ctx.destination);
  lfo.start();
  droneNodes = { gain };
}

export const sfx = {
  drop() { noiseBurst({ dur: 0.35, gain: 0.14, lowpass: 700 }); tone({ freq: 320, end: 90, dur: 0.4, gain: 0.06 }); },
  ping() {
    tone({ freq: 1180, dur: 0.7, gain: 0.1 });
    tone({ freq: 1180, dur: 0.5, gain: 0.04, delay: 0.28 });
    tone({ freq: 1560, dur: 0.3, gain: 0.03, delay: 0.55 }); // faint return echo
  },
  strike() { tone({ freq: 880, end: 1320, type: 'square', dur: 0.14, gain: 0.07 }); noiseBurst({ dur: 0.18, gain: 0.12, lowpass: 1600 }); },
  hook() { tone({ freq: 520, end: 780, type: 'triangle', dur: 0.16, gain: 0.12 }); },
  reelTick() { tone({ freq: 1900, type: 'square', dur: 0.03, gain: 0.025 }); },
  strain() { tone({ freq: 210, end: 160, type: 'sawtooth', dur: 0.22, gain: 0.045 }); },
  snap() { noiseBurst({ dur: 0.12, gain: 0.2, lowpass: 3200 }); tone({ freq: 1400, end: 300, dur: 0.3, gain: 0.08 }); },
  splash() { noiseBurst({ dur: 0.5, gain: 0.16, lowpass: 1100 }); },
  coin() { tone({ freq: 990, dur: 0.1, gain: 0.09 }); tone({ freq: 1480, dur: 0.22, gain: 0.09, delay: 0.09 }); },
  buy() { tone({ freq: 660, dur: 0.1, gain: 0.09 }); tone({ freq: 880, dur: 0.12, gain: 0.09, delay: 0.08 }); tone({ freq: 1180, dur: 0.2, gain: 0.09, delay: 0.16 }); },
  denied() { tone({ freq: 220, end: 180, type: 'square', dur: 0.16, gain: 0.06 }); },
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.34, gain: 0.11, delay: i * 0.14 })); },
};
