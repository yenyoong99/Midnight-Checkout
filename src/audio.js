// WebAudio synthesis only. No audio files. The context starts on the first user gesture.
const KEY = 'mc-muted';
let ctx = null;
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* storage blocked */ }

function ac() {
  if (muted) return null;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ f = 440, f2 = f, dur = 0.12, type = 'sine', gain = 0.2, at = 0 }) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let noiseBuf = null;
function noise({ dur = 0.3, gain = 0.2, at = 0, type = 'lowpass', f = 800, f2 = f, q = 0.8 }) {
  const a = ac();
  if (!a) return;
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = a.currentTime + at;
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  const flt = a.createBiquadFilter();
  flt.type = type;
  flt.Q.value = q;
  flt.frequency.setValueAtTime(f, t);
  flt.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(flt).connect(g).connect(a.destination);
  src.start(t);
  src.stop(t + dur + 0.05);
}

export const sfx = {
  creak: () => tone({ f: 110, f2: 190, dur: 0.8, type: 'sawtooth', gain: 0.05 }),
  write: () => tone({ f: 900, f2: 700, dur: 0.03, type: 'square', gain: 0.012 }),
  knock: () => { tone({ f: 170, f2: 80, dur: 0.1, type: 'triangle', gain: 0.5 }); tone({ f: 160, f2: 70, dur: 0.1, type: 'triangle', gain: 0.4, at: 0.13 }); },
  // dissonant cluster + air, for the face (moderate level, no clipping)
  sting: (at = 0) => {
    for (const [f, d] of [[311, 0.9], [329, 0.95], [466, 0.85], [622, 0.7]]) tone({ f, f2: f * 0.55, dur: d, type: 'sawtooth', gain: 0.06, at });
    tone({ f: 55, f2: 30, dur: 1.0, type: 'triangle', gain: 0.35, at });
    noise({ dur: 0.7, gain: 0.12, at, type: 'bandpass', f: 2400, f2: 600, q: 0.7 });
  },
  chime: () => { tone({ f: 660, dur: 0.25, gain: 0.12 }); tone({ f: 990, dur: 0.3, gain: 0.08, at: 0.08 }); },
  thud: (at = 0) => tone({ f: 120, f2: 40, dur: 0.22, type: 'triangle', gain: 0.5, at }),
  rumble: () => { tone({ f: 42, f2: 32, dur: 1.4, type: 'sawtooth', gain: 0.08 }); noise({ dur: 1.3, gain: 0.05, f: 180, f2: 90 }); },
  crack: () => { noise({ dur: 0.25, gain: 0.35, type: 'highpass', f: 1200, f2: 700 }); tone({ f: 90, f2: 30, dur: 0.4, type: 'triangle', gain: 0.4 }); },
  whoosh: (at = 0) => noise({ dur: 0.7, gain: 0.18, at, type: 'bandpass', f: 1800, f2: 200, q: 1.2 }),
  land: (at = 0) => { tone({ f: 80, f2: 35, dur: 0.3, type: 'triangle', gain: 0.55, at }); noise({ dur: 0.25, gain: 0.08, at, f: 400, f2: 120 }); },
  click: (at = 0) => tone({ f: 1800, f2: 1200, dur: 0.03, type: 'square', gain: 0.05, at }),
  slam: (at = 0) => { tone({ f: 95, f2: 40, dur: 0.28, type: 'triangle', gain: 0.6, at }); noise({ dur: 0.2, gain: 0.12, at, f: 900, f2: 200 }); },
  steps: () => { for (let i = 0; i < 5; i++) tone({ f: 190, f2: 110, dur: 0.06, type: 'triangle', gain: 0.08, at: 0.12 + i * 0.17 }); },
  bell: () => { tone({ f: 1320, dur: 1.2, gain: 0.12 }); tone({ f: 2640, dur: 0.7, gain: 0.04 }); },
  stamp: (at = 0) => { tone({ f: 90, f2: 35, dur: 0.18, type: 'triangle', gain: 0.55, at }); tone({ f: 500, f2: 200, dur: 0.05, type: 'square', gain: 0.05, at }); },
};

// Heartbeat: level 0 off, 1..3 faster. Silent while muted; the loop stops at level 0.
const BPM = [0, 62, 92, 128];
let heartLevel = 0;
let heartTimer = 0;
function beat() {
  heartTimer = 0;
  if (!heartLevel) return;
  if (!muted && ctx) {
    tone({ f: 62, f2: 40, dur: 0.12, type: 'sine', gain: 0.22 + heartLevel * 0.05 });
    tone({ f: 55, f2: 36, dur: 0.12, type: 'sine', gain: 0.16 + heartLevel * 0.04, at: 0.17 });
  }
  heartTimer = setTimeout(beat, 60000 / BPM[heartLevel]);
}
export function setHeart(level) {
  if (level === heartLevel) return;
  const wasOff = !heartLevel;
  heartLevel = level;
  if (!level) { clearTimeout(heartTimer); heartTimer = 0; return; }
  if (wasOff && !heartTimer) beat();
}

export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* storage blocked */ }
}
