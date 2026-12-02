// WebAudio synthesis only. No audio files. Starts on first user gesture.
const KEY = 'mc-muted';
let ctx = null;
let muted = localStorage.getItem(KEY) === '1';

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

export const sfx = {
  creak: () => tone({ f: 110, f2: 190, dur: 0.8, type: 'sawtooth', gain: 0.05 }),
  write: () => tone({ f: 900, f2: 700, dur: 0.03, type: 'square', gain: 0.012 }),
  knock: () => { tone({ f: 170, f2: 80, dur: 0.1, type: 'triangle', gain: 0.5 }); tone({ f: 160, f2: 70, dur: 0.1, type: 'triangle', gain: 0.4, at: 0.13 }); },
  chime: () => { tone({ f: 660, dur: 0.25, gain: 0.12 }); tone({ f: 990, dur: 0.3, gain: 0.08, at: 0.08 }); },
  thud: () => tone({ f: 120, f2: 40, dur: 0.22, type: 'triangle', gain: 0.5 }),
  step: () => tone({ f: 200, f2: 120, dur: 0.05, type: 'triangle', gain: 0.06 }),
  stamp: () => { tone({ f: 90, f2: 35, dur: 0.18, type: 'triangle', gain: 0.55 }); tone({ f: 500, f2: 200, dur: 0.05, type: 'square', gain: 0.05 }); },
};

export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  localStorage.setItem(KEY, v ? '1' : '0');
}
