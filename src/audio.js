// WebAudio synthesis only. No audio files. The context starts on the first user gesture (R16.4, R29.6).
// Every sound goes through one of five channels (R17.1), each with its own volume, into `master`:
//   music    the score for each part of the hotel (R17.2, R29.1, R29.3), plus the tension layers
//   ambient  wind, rain, hum, clock, distant footsteps (R29.2)
//   sfx      story and object sounds; the intro cues ride on a cuttable bus inside it
//   ghost    ghost sounds, placed left/right by where the ghost is (R17.5)
//   heart    the heartbeat (R17.3)
// What plays when is decided by `audio-mood.js` and main.js; this file only makes sounds.
import { CHANNELS, DEFAULT_VOLUMES, tensionLayers, readVolumes } from './audio-mood.js';

const KEY = 'mc-muted';
const VOL_KEY = 'mc-volume';
let ctx = null;
let muted = false;
let volumes = { ...DEFAULT_VOLUMES };
try {
  muted = localStorage.getItem(KEY) === '1';
  volumes = readVolumes(localStorage.getItem(VOL_KEY));
} catch { /* storage blocked */ }

function ac() {
  if (muted) return null;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended' && !hiddenTab) ctx.resume();
  return ctx;
}

// ---- channels
let master = null;
const ch = {};
function masterOut(a) {
  if (!master) { master = a.createGain(); master.gain.value = volumes.master; master.connect(a.destination); }
  return master;
}
function chan(a, name) {
  if (!ch[name]) { ch[name] = a.createGain(); ch[name].gain.value = volumes[name]; ch[name].connect(masterOut(a)); }
  return ch[name];
}
// Intro cues go through `bus` (inside sfx), which Skip or the end of the intro cuts,
// so sounds scheduled for later in a shot never play over the next screen.
let bus = null;
function busOut(a) {
  if (!bus) { bus = a.createGain(); bus.connect(chan(a, 'sfx')); }
  return bus;
}
export function cutCues() {
  if (!bus || !ctx) return;
  const b = bus;
  bus = null;
  b.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
  setTimeout(() => b.disconnect(), 600);
}
// Call inside a user gesture (ENTER HOTEL) so the browser allows audio.
export const unlockAudio = () => { ac(); applyMood(); };

// Where a sound goes: a channel, the intro bus, or a channel through a stereo panner.
// 'piece' and 'loop' are the current music piece and ambience: each has its own gain node, so a change of scene
// fades out every note already scheduled for the old one.
function out(a, { onBus = false, channel = 'sfx', pan = 0 }) {
  let dest;
  if (onBus) dest = busOut(a);
  else if (channel === 'piece') dest = musicNode?.gain ?? chan(a, 'music');
  else if (channel === 'loop') dest = ambientNode?.gain ?? chan(a, 'ambient');
  else dest = chan(a, channel);
  if (!pan || !a.createStereoPanner) return dest;
  const p = a.createStereoPanner();
  p.pan.value = pan;
  p.connect(dest);
  setTimeout(() => p.disconnect(), 4000);
  return p;
}

function tone({ f = 440, f2 = f, dur = 0.12, type = 'sine', gain = 0.2, at = 0, attack = 0.008, abs = null, ...route }) {
  const a = ac();
  if (!a) return;
  const t = abs ?? a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out(a, route));
  o.start(t);
  o.stop(t + dur + 0.02);
}

let noiseBuf = null;
function noiseBuffer(a) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
function noise({ dur = 0.3, gain = 0.2, at = 0, type = 'lowpass', f = 800, f2 = f, q = 0.8, abs = null, ...route }) {
  const a = ac();
  if (!a) return;
  const t = abs ?? a.currentTime + at;
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a);
  const flt = a.createBiquadFilter();
  flt.type = type;
  flt.Q.value = q;
  flt.frequency.setValueAtTime(f, t);
  if (f2 !== f) flt.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(flt).connect(g).connect(out(a, route));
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
  // V5: a candle goes out
  snuff: (at = 0) => { noise({ dur: 0.45, gain: 0.09, at, type: 'bandpass', f: 1400, f2: 300, q: 0.9 }); tone({ f: 220, f2: 110, dur: 0.5, type: 'triangle', gain: 0.06, at: at + 0.05 }); },
  stamp: (at = 0) => { tone({ f: 90, f2: 35, dur: 0.18, type: 'triangle', gain: 0.55, at }); tone({ f: 500, f2: 200, dur: 0.05, type: 'square', gain: 0.05, at }); },
  // R17.4: paper and the lease
  paper: (at = 0) => noise({ dur: 0.35, gain: 0.05, at, type: 'bandpass', f: 3200, f2: 1800, q: 0.9 }),
  strike: (at = 0) => noise({ dur: 0.28, gain: 0.06, at, type: 'highpass', f: 2600, f2: 4200 }),
  // R17.4 chandelier: glass drops swaying (lobby arrival, the outro)
  chandelier: (at = 0) => { for (let i = 0; i < 6; i++) tone({ f: 2093 + (i % 3) * 330, dur: 0.5, gain: 0.018, at: at + i * 0.13 + (i % 2) * 0.04 }); },
};

// R29.4: Halloween events get their own sounds
export const halloweenSfx = {
  meow: () => { tone({ f: 620, f2: 880, dur: 0.18, type: 'triangle', gain: 0.05 }); tone({ f: 880, f2: 520, dur: 0.35, type: 'triangle', gain: 0.05, at: 0.17 }); },
  purr: () => { for (let i = 0; i < 6; i++) noise({ dur: 0.16, gain: 0.04, at: i * 0.2, type: 'lowpass', f: 160, f2: 90, q: 2 }); },
  candy: () => { for (let i = 0; i < 5; i++) noise({ dur: 0.07, gain: 0.05, at: i * 0.06, type: 'bandpass', f: 4200 - i * 300, q: 2 }); },
  pumpkin: () => { noise({ dur: 0.6, gain: 0.03, type: 'bandpass', f: 900, f2: 1600, q: 1.5 }); tone({ f: 196, f2: 185, dur: 0.9, type: 'triangle', gain: 0.03 }); },
  portrait: () => { for (const [f, at] of [[233, 0], [220, 0.35], [207.6, 0.7]]) tone({ f, dur: 0.9, gain: 0.035, at, attack: 0.2 }); },
  photo: () => { tone({ f: 1760, f2: 1700, dur: 1.2, gain: 0.02, attack: 0.3 }); tone({ f: 1865, f2: 1800, dur: 1.2, gain: 0.015, attack: 0.3 }); },
  batFlap: () => { for (let i = 0; i < 4; i++) noise({ dur: 0.05, gain: 0.04, at: i * 0.08, type: 'bandpass', f: 1300, q: 1 }); },
  // R18.3 / R18.4: the mirror, the clock, writing on the wall
  mirror: () => { for (const [f, at] of [[523.3, 0], [554.4, 0.05], [784, 0.12]]) tone({ f, f2: f * 0.98, dur: 1.6, gain: 0.03, at, attack: 0.25 }); },
  clockBack: () => { for (let i = 0; i < 6; i++) tone({ f: i % 2 ? 1500 : 1900, dur: 0.03, type: 'square', gain: 0.03, at: i * 0.22 }); },
  scrawl: () => { for (let t = 0; t < 1.4; t += 0.09) noise({ dur: 0.06, gain: 0.025, at: t, type: 'bandpass', f: 1400 + (t * 900) % 700, q: 3 }); },
};

// ---- Phase 3 ghost sounds, now on the ghost channel and placed (R17.5). `where` is { pan, gain } or nothing.
const g = (where, extra) => ({ channel: 'ghost', pan: where?.pan ?? 0, ...extra, gain: (extra.gain ?? 0.05) * (where?.gain ?? 1) });
export const ghostSfx = {
  step: (sneak) => tone({ f: sneak ? 150 : 190, f2: 110, dur: 0.05, type: 'triangle', gain: sneak ? 0.012 : 0.035 }),
  whisper: (w) => { noise(g(w, { dur: 0.9, gain: 0.05, type: 'bandpass', f: 2600, f2: 1400, q: 3 })); noise(g(w, { dur: 0.7, gain: 0.03, at: 0.25, type: 'bandpass', f: 1800, f2: 3000, q: 4 })); },
  dive: (w) => noise(g(w, { dur: 0.6, gain: 0.08, type: 'bandpass', f: 600, f2: 2200, q: 1.5 })),
  chill: (w) => { tone(g(w, { f: 880, f2: 620, dur: 0.6, type: 'sine', gain: 0.05 })); noise(g(w, { dur: 0.5, gain: 0.06, type: 'highpass', f: 3500, f2: 5000 })); },
  giggle: (w) => { for (let i = 0; i < 4; i++) tone(g(w, { f: 620 + (i % 2) * 90, dur: 0.07, type: 'triangle', gain: 0.03, at: i * 0.1 })); },
  vanish: (w) => noise(g(w, { dur: 0.5, gain: 0.04, type: 'lowpass', f: 900, f2: 200 })),
  appear: (w) => tone(g(w, { f: 110, f2: 98, dur: 1.4, type: 'sawtooth', gain: 0.02 })),
  // R17.4 ghost movement: a soft rush of air when it glides close by
  glide: (w) => noise(g(w, { dur: 0.9, gain: 0.03, type: 'bandpass', f: 380, f2: 700, q: 1.2 })),
  click: () => tone({ f: 1800, f2: 1200, dur: 0.03, type: 'square', gain: 0.04 }),
};

// ---- V5 4F Ballroom
export const archiveSfx = {
  hatch: () => { tone({ f: 180, f2: 90, dur: 0.3, type: 'square', gain: 0.03 }); sfx.creak(); },
  roar: () => { noise({ dur: 2.4, gain: 0.12, type: 'lowpass', f: 300, f2: 1200 }); noise({ dur: 1.6, gain: 0.05, at: 0.6, type: 'bandpass', f: 2200, f2: 900, q: 0.8 }); },
  release: (at = 1.6) => { for (const [f, d] of [[392, 0], [494, 0.25], [587, 0.5], [784, 0.8]]) tone({ f, dur: 2.2, gain: 0.04, at: at + d, attack: 0.3 }); },
};
export const ballSfx = {
  record: () => { for (let t = 0; t < 1.4; t += 0.13) noise({ dur: 0.04, gain: 0.03, at: t + (t * 7) % 0.05, type: 'highpass', f: 3500 }); },
  step: (n) => tone({ f: hz(64 + [0, 3, 7, 10, 12][Math.min(4, n - 1)]), dur: 0.5, gain: 0.06, attack: 0.02 }),
  applause: () => { for (let i = 0; i < 26; i++) noise({ dur: 0.05, gain: 0.05, at: i * 0.07 + (i % 3) * 0.02, type: 'bandpass', f: 1800 + (i % 5) * 300, q: 1.5 }); },
};

// ---- V5 R33: sounds from outside the view, placed like ghost sounds; the lights failing
export const offscreenSfx = {
  knock: (w) => { for (const d of [0, 0.26, 0.52]) tone(g(w, { f: 160, f2: 75, dur: 0.11, type: 'triangle', gain: 0.22, at: d })); },
  steps: (w) => { for (let i = 0; i < 6; i++) tone(g(w, { f: 170, f2: 100, dur: 0.07, type: 'triangle', gain: 0.05 * (1 - i * 0.12), at: i * 0.38 })); },
  whisper: (w) => { noise(g(w, { dur: 1.4, gain: 0.05, type: 'bandpass', f: 2200, f2: 3200, q: 5 })); noise(g(w, { dur: 1.0, gain: 0.03, at: 0.5, type: 'bandpass', f: 3000, f2: 1600, q: 5 })); },
  powerDown: () => { tone({ f: 120, f2: 38, dur: 0.6, type: 'sawtooth', gain: 0.05 }); noise({ dur: 0.12, gain: 0.06, type: 'highpass', f: 2500 }); },
  powerUp: () => tone({ f: 60, f2: 120, dur: 0.5, type: 'sawtooth', gain: 0.03 }),
};

// ---- R28/R29 intro cues (all on the cuttable bus)
const B = { onBus: true };
export const cues = {
  owl: (at = 0) => { tone({ f: 392, f2: 360, dur: 0.32, gain: 0.07, at, ...B }); tone({ f: 370, f2: 330, dur: 0.6, gain: 0.06, at: at + 0.45, ...B }); },
  bats: (at = 0) => { for (let i = 0; i < 4; i++) tone({ f: 4300 - i * 200, f2: 3100, dur: 0.035, type: 'square', gain: 0.012, at: at + i * 0.09, ...B }); },
  drone: (at = 0, dur = 9) => { tone({ f: 55, f2: 52, dur, type: 'sawtooth', gain: 0.025, at, ...B }); tone({ f: 82.4, f2: 78, dur, type: 'triangle', gain: 0.03, at, ...B }); },
  car: (at = 0) => {
    tone({ f: 48, f2: 70, dur: 1.9, type: 'sawtooth', gain: 0.05, at, ...B });
    noise({ dur: 1.9, gain: 0.05, at, f: 260, f2: 140, ...B });
    tone({ f: 120, f2: 60, dur: 0.14, type: 'triangle', gain: 0.25, at: at + 2.1, ...B }); // car door
  },
  steps: (at = 0, n = 5) => { for (let i = 0; i < n; i++) tone({ f: 190, f2: 110, dur: 0.06, type: 'triangle', gain: 0.07, at: at + i * 0.32, ...B }); },
  doorOpen: (at = 0) => tone({ f: 110, f2: 190, dur: 0.8, type: 'sawtooth', gain: 0.04, at, ...B }),
  doorShut: (at = 0) => { tone({ f: 95, f2: 40, dur: 0.3, type: 'triangle', gain: 0.45, at, ...B }); noise({ dur: 0.2, gain: 0.08, at, f: 900, f2: 200, ...B }); },
  bell: (at = 0) => { tone({ f: 1320, dur: 1.3, gain: 0.12, at, ...B }); tone({ f: 2640, dur: 0.7, gain: 0.04, at, ...B }); },
  pen: (at = 0, dur = 2.2) => { for (let t = 0; t < dur; t += 0.11) noise({ dur: 0.05, gain: 0.025, at: at + t, type: 'highpass', f: 3000, f2: 2400, ...B }); },
  knock: (at = 0) => { for (const d of [0, 0.22, 0.44]) tone({ f: 170, f2: 80, dur: 0.1, type: 'triangle', gain: 0.4, at: at + d, ...B }); },
  chime: (at = 0) => { for (const d of [0, 1.0, 2.0]) { tone({ f: 330, dur: 1.6, gain: 0.08, at: at + d, ...B }); tone({ f: 660, dur: 0.9, gain: 0.03, at: at + d, ...B }); } },
};

// ---- R17.2 / R29.1 / R29.3: the score. Original pieces, scheduled ahead on the audio clock.
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// Voices
const V = {
  // music box: a sine with a bright, fast-fading partial
  box: (m, t, gain = 0.05) => { tone({ f: hz(m), dur: 1.6, gain, abs: t, channel: 'piece' }); tone({ f: hz(m) * 3, dur: 0.35, gain: gain * 0.25, abs: t, channel: 'piece' }); },
  // a vintage upright: two slightly detuned strings
  piano: (m, t, gain = 0.045, dur = 1.8) => { tone({ f: hz(m), dur, type: 'triangle', gain, abs: t, channel: 'piece' }); tone({ f: hz(m) * 1.004, dur: dur * 0.7, gain: gain * 0.5, abs: t, channel: 'piece' }); },
  // celesta: high and glassy
  cel: (m, t, gain = 0.03) => { tone({ f: hz(m), dur: 2.4, gain, abs: t, channel: 'piece' }); tone({ f: hz(m) * 4, dur: 0.25, gain: gain * 0.2, abs: t, channel: 'piece' }); },
  // a soft held note with a slow attack
  pad: (m, t, dur, gain = 0.018, type = 'triangle') => tone({ f: hz(m), dur, type, gain, abs: t, attack: Math.min(1.2, dur / 3), channel: 'piece' }),
};
// Notes are MIDI numbers; 0 is a rest. Each piece: beat length (s) and a function scheduling one step.
// theme: a music-box waltz in D minor (3/4). 24 steps of melody over oom-pah bass.
const THEME_MEL = [74, 77, 81, 80, 81, 77, 76, 79, 82, 81, 0, 0, 74, 77, 81, 84, 82, 81, 79, 76, 73, 74, 0, 0];
const THEME_BASS = [50, 57, 57, 50, 57, 57, 45, 52, 52, 45, 52, 52, 50, 57, 57, 46, 53, 53, 45, 52, 52, 50, 57, 57];
// lobby: a slightly out-of-tune piano waltz in A minor, its own Halloween piece (R29.3)
const LOBBY_MEL = [76, 0, 72, 74, 0, 71, 72, 0, 69, 68, 0, 0, 69, 0, 72, 76, 0, 77, 76, 0, 74, 71, 0, 0, 72, 0, 74, 76, 0, 72, 77, 76, 74, 76, 0, 0];
const LOBBY_BASS = [45, 52, 52, 40, 52, 52, 45, 52, 52, 40, 47, 47, 45, 52, 52, 41, 48, 48, 38, 45, 45, 40, 47, 47, 45, 52, 52, 41, 48, 48, 40, 47, 47, 45, 52, 52];
// dark: slow minor arpeggio with a raised 7th that never resolves
const DARK_ARP = [50, 53, 57, 61, 57, 53, 50, 0, 49, 53, 56, 60, 56, 53, 49, 0];
// room 313: sparse celesta, a few notes then long silences
const ROOM_NOTES = [86, 0, 0, 81, 0, 0, 0, 0, 84, 0, 82, 0, 0, 0, 0, 0, 77, 0, 0, 0, 79, 0, 0, 0, 0, 0, 0, 0];
// ending: slow chords, Dm - Bb - Gm - A
const END_CHORDS = [[50, 57, 62, 65], [46, 53, 58, 62], [43, 50, 55, 58], [45, 52, 57, 61]];
// ballroom: the 1987 band's last waltz, slow and a little warped, in G minor
const BALL_MEL = [67, 0, 70, 74, 0, 72, 70, 0, 69, 67, 0, 0, 66, 0, 69, 72, 0, 70, 69, 0, 67, 66, 0, 0];
const BALL_BASS = [43, 50, 50, 43, 50, 50, 39, 46, 46, 38, 45, 45, 38, 45, 45, 38, 45, 45, 43, 50, 50, 43, 50, 50];
const PIECES = {
  ballroom: { beat: 0.62, step: (i, t) => { const m = BALL_MEL[i % 24]; if (m) { V.piano(m + 12, t, 0.035, 2.2); V.box(m + 24, t, 0.012); } const b = BALL_BASS[i % 24]; V.piano(i % 3 === 0 ? b : b + 12, t, i % 3 === 0 ? 0.03 : 0.012, 1.0); } },
  theme: { beat: 0.6, step: (i, t) => { const m = THEME_MEL[i % 24]; if (m) V.box(m, t); if (i % 3 === 0) V.box(THEME_BASS[i % 24] + 12, t, 0.025); else V.box(THEME_BASS[i % 24] + 12, t, 0.012); } },
  room: { beat: 0.75, step: (i, t) => { const m = ROOM_NOTES[i % 28]; if (m) V.cel(m, t); if (i % 28 === 0) V.pad(38, t, 20, 0.02); } },
  hum: { beat: 2, step: (i, t) => { if (i % 6 === 0) { V.pad(45, t, 11, 0.01, 'sawtooth'); V.pad(46, t, 11, 0.007, 'sawtooth'); } } },
  dark: { beat: 0.9, step: (i, t) => { const m = DARK_ARP[i % 16]; if (m) V.piano(m + 12, t, 0.03, 2.4); if (i % 16 === 0) V.pad(38, t, 14, 0.02); } },
  lobby: { beat: 0.52, step: (i, t) => { const m = LOBBY_MEL[i % 36]; if (m) V.piano(m, t, 0.04); const b = LOBBY_BASS[i % 36]; V.piano(i % 3 === 0 ? b : b + 12, t, i % 3 === 0 ? 0.035 : 0.016, 1.0); } },
  silence: { beat: 1, step: () => {} },
  ending: { beat: 1.1, step: (i, t) => { const c = END_CHORDS[Math.floor(i / 4) % 4]; V.piano(c[i % 4] + 12, t, 0.035, 3.2); if (i % 4 === 0) V.pad(c[0] - 12, t, 4.6, 0.02); } },
};

// ---- R29.2 ambience loops: built from a few nodes, with small scheduled events on top
const AMBIENT = {
  // the ballroom: a murmur of a crowd that is not there, and a glass now and then
  boiler: { level: 0.05, f: 120, sweep: 40, type: 'lowpass', events: [{ every: 6, fn: (t) => tone({ f: 70, f2: 55, dur: 1.2, type: 'sawtooth', gain: 0.015, abs: t, channel: 'loop' }) }] },
  hall: { level: 0.03, f: 520, sweep: 180, events: [{ every: 9, fn: (t) => tone({ f: 2637, dur: 0.6, gain: 0.012, abs: t, channel: 'loop' }) }] },
  wind: { level: 0.06, f: 420, sweep: 220, events: [{ every: 13, fn: (t) => { tone({ f: 392, f2: 360, dur: 0.32, gain: 0.04, abs: t, channel: 'loop' }); tone({ f: 370, f2: 330, dur: 0.6, gain: 0.035, abs: t + 0.45, channel: 'loop' }); } }] },
  rain: { level: 0.05, f: 3200, sweep: 400, type: 'highpass', events: [] },
  corridor: { level: 0.035, f: 360, sweep: 160, events: [{ every: 9, fn: (t) => { for (let i = 0; i < 4; i++) tone({ f: 150, f2: 95, dur: 0.07, type: 'triangle', gain: 0.012, abs: t + i * 0.42, channel: 'loop', pan: -0.6 }); } }] },
  buzz: { level: 0.0, hum: true, events: [{ every: 7, fn: (t) => noise({ dur: 0.12, gain: 0.02, abs: t, type: 'bandpass', f: 2400, q: 6, channel: 'loop' }) }] },
  moon: { level: 0.03, f: 260, sweep: 120, events: [{ every: 11, fn: (t) => { for (let i = 0; i < 3; i++) tone({ f: 140, f2: 90, dur: 0.08, type: 'triangle', gain: 0.01, abs: t + i * 0.55, channel: 'loop', pan: 0.5 }); } }, { every: 17, fn: (t) => tone({ f: 120, f2: 170, dur: 0.9, type: 'sawtooth', gain: 0.012, abs: t, channel: 'loop' }) }] },
  clock: { level: 0.015, f: 200, sweep: 60, events: [{ every: 1, fn: (t) => tone({ f: Math.round(t) % 2 ? 1400 : 1100, dur: 0.025, type: 'square', gain: 0.012, abs: t, channel: 'loop' }) }] },
};

let want = { music: null, ambient: null };
let tensionLevel = 0;
let playing = { music: null, ambient: null };
let musicNode = null, ambientNode = null, tensionNode = null;
let sched = 0;
let step = 0, nextAt = 0;
const evNext = new Map();
const LOOKAHEAD = 0.5;

// A piece or loop fades out over at least 300 ms (here 1.2 s), never cut (R9.3 spirit).
function fadeOut(node, sec = 1.2) {
  if (!node || !ctx) return;
  node.gain.gain.cancelScheduledValues(ctx.currentTime);
  node.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, sec / 3);
  setTimeout(() => { for (const s of node.stops) { try { s.stop(); } catch { /* stopped */ } } node.gain.disconnect(); }, sec * 1000 + 400);
}
function startAmbient(a, name) {
  const def = AMBIENT[name];
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, a.currentTime);
  gain.gain.setTargetAtTime(1, a.currentTime, 0.5);
  gain.connect(chan(a, 'ambient'));
  const stops = [];
  if (def.level) {
    const src = a.createBufferSource();
    src.buffer = noiseBuffer(a);
    src.loop = true;
    const flt = a.createBiquadFilter();
    flt.type = def.type ?? 'bandpass'; flt.frequency.value = def.f; flt.Q.value = 0.6;
    const lfo = a.createOscillator(), lfoGain = a.createGain();
    lfo.frequency.value = 0.13; lfoGain.gain.value = def.sweep;
    lfo.connect(lfoGain).connect(flt.frequency);
    const lvl = a.createGain();
    lvl.gain.value = def.level;
    src.connect(flt).connect(lvl).connect(gain);
    src.start(); lfo.start();
    stops.push(src, lfo);
  }
  if (def.hum) {
    // 213 under the bulb: mains hum and its harmonic, with a slow flutter
    for (const [f, lv] of [[60, 0.018], [120, 0.01], [180, 0.004]]) {
      const o = a.createOscillator(), lv2 = a.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; lv2.gain.value = lv;
      const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400;
      o.connect(lp).connect(lv2).connect(gain);
      o.start();
      stops.push(o);
    }
  }
  return { gain, stops };
}
function startPiece(a) {
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, a.currentTime);
  gain.gain.setTargetAtTime(1, a.currentTime, 0.4);
  gain.connect(chan(a, 'music'));
  return { gain, stops: [] };
}
function startTension(a) {
  // R17.2 ghost nearby: a low detuned drone; detected / pursuit: a pulse on top (scheduled in tick)
  const gain = a.createGain();
  gain.gain.value = 0.0001;
  gain.connect(chan(a, 'music'));
  const stops = [];
  for (const f of [55, 58.3]) {
    const o = a.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = f;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180;
    const lv = a.createGain(); lv.gain.value = 0.03;
    o.connect(lp).connect(lv).connect(gain);
    o.start();
    stops.push(o);
  }
  return { gain, stops };
}
let pulseAt = 0, pulseN = 0;
function tick() {
  const a = ctx;
  if (!a || muted || a.state !== 'running') return;
  const horizon = a.currentTime + LOOKAHEAD;
  const piece = PIECES[playing.music];
  if (piece) {
    if (nextAt < a.currentTime) nextAt = a.currentTime + 0.05;
    while (nextAt < horizon) { piece.step(step, nextAt); step++; nextAt += piece.beat; }
  }
  const amb = AMBIENT[playing.ambient];
  if (amb) {
    amb.events.forEach((ev, k) => {
      const key = `${playing.ambient}${k}`;
      let at = evNext.get(key) ?? a.currentTime + ev.every * 0.5;
      while (at < horizon) { ev.fn(at); at += ev.every; }
      evNext.set(key, at);
    });
  }
  // pursuit: a rising two-note pulse, faster at level 3
  const layers = tensionLayers(tensionLevel);
  if (layers.pulse > 0) {
    if (pulseAt < a.currentTime) pulseAt = a.currentTime + 0.05;
    const gap = tensionLevel >= 3 ? 0.32 : 0.6;
    while (pulseAt < horizon) {
      const base = 45 + (pulseN % 8);
      tone({ f: hz(base), dur: 0.22, type: 'sawtooth', gain: 0.02 * layers.pulse, abs: pulseAt, channel: 'music' });
      tone({ f: hz(base + 1), dur: 0.2, type: 'sawtooth', gain: 0.014 * layers.pulse, abs: pulseAt + gap / 2, channel: 'music' });
      pulseAt += gap; pulseN++;
    }
  } else pulseN = 0;
}
function applyMood() {
  const a = ac();
  if (!a) return;
  if (want.music !== playing.music) {
    fadeOut(musicNode);
    musicNode = want.music ? startPiece(a) : null;
    playing.music = want.music;
    step = 0; nextAt = a.currentTime + 0.3;
  }
  if (want.ambient !== playing.ambient) {
    fadeOut(ambientNode);
    ambientNode = want.ambient ? startAmbient(a, want.ambient) : null;
    playing.ambient = want.ambient;
    evNext.clear();
  }
  if (!tensionNode) tensionNode = startTension(a);
  tensionNode.gain.gain.setTargetAtTime(Math.max(0.0001, tensionLayers(tensionLevel).drone), a.currentTime, 0.6);
  if (!sched) sched = setInterval(tick, 120);
  tick();
}
// main.js calls these; they only remember the wish until the context exists (no autoplay, R29.6).
export function setMood(m) {
  want = { music: m.music ?? null, ambient: m.ambient ?? null };
  if (ctx && !muted) applyMood();
}
export function setTension(level) {
  if (level === tensionLevel) return;
  tensionLevel = level;
  if (ctx && !muted && tensionNode) tensionNode.gain.gain.setTargetAtTime(Math.max(0.0001, tensionLayers(level).drone), ctx.currentTime, 0.6);
}
function stopAll() {
  fadeOut(musicNode, 0.4); fadeOut(ambientNode, 0.4); fadeOut(tensionNode, 0.4);
  musicNode = ambientNode = tensionNode = null;
  playing = { music: null, ambient: null };
  clearInterval(sched); sched = 0;
  evNext.clear();
}

// ---- heartbeat (R17.3): level 0 off, 1..3 faster. Silent while muted; the loop stops at level 0.
const BPM = [0, 62, 92, 128];
let heartLevel = 0;
let heartTimer = 0;
function beat() {
  heartTimer = 0;
  if (!heartLevel) return;
  if (!muted && ctx && !hiddenTab) {
    tone({ f: 62, f2: 40, dur: 0.12, type: 'sine', gain: 0.22 + heartLevel * 0.05, channel: 'heart' });
    tone({ f: 55, f2: 36, dur: 0.12, type: 'sine', gain: 0.16 + heartLevel * 0.04, at: 0.17, channel: 'heart' });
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

// ---- settings (R17.6): every change is heard at once
export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  if (muted) { stopAll(); cutCues(); setHeart(0); } else applyMood();
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* storage blocked */ }
}
export const getVolumes = () => ({ ...volumes });
export function setVolume(name, v) {
  if (!CHANNELS.includes(name)) return;
  volumes[name] = Math.max(0, Math.min(1, Number(v) || 0));
  const node = name === 'master' ? master : ch[name];
  if (node && ctx) node.gain.setTargetAtTime(Math.max(0.0001, volumes[name]), ctx.currentTime, 0.05);
  try { localStorage.setItem(VOL_KEY, JSON.stringify(volumes)); } catch { /* storage blocked */ }
}

// A hidden tab is silent and schedules nothing; the score picks up where it is when the tab comes back.
let hiddenTab = false;
export function pauseAudio(hidden) {
  hiddenTab = hidden;
  if (!ctx) return;
  if (hidden) ctx.suspend?.(); else if (!muted) { ctx.resume?.(); nextAt = pulseAt = 0; evNext.clear(); }
}

// Read-only, for browser checks.
export const audioDebug = () => ({
  started: Boolean(ctx), state: ctx?.state ?? 'none', muted, volumes: { ...volumes },
  music: playing.music, ambient: playing.ambient, want: { ...want }, tension: tensionLevel, heart: heartLevel,
  scheduler: Boolean(sched), masterGain: master ? master.gain.value : null,
});
