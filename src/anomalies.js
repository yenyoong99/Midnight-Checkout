// Phase 4 environmental horror (R18.3, R18.4, R26.7, R30.5, R30.6). Pure: what is strange right now follows from the
// story state, the case file and where you stand, so every event is deterministic and Replay resets it for free.
// The scene draws these, the world uses them for text, main.js plays a sound when one starts. Nothing here is solid.
// No imports: objects.js reads SCRAWL while the machine is still loading.

const AFTER_SCARE = new Set(['ghost', 'trying', 'tryBumped', 'swapping', 'escaping', 'bumped', 'revenge']);
const ROOM213 = new Set(['falling', 'landing', 'writing2', 'lit', 'walking', 'stopped', 'sneaking', 'dark', 'creeping', 'relit']);
const DARK213 = new Set(['sneaking', 'dark', 'creeping']);
const LOBBY = new Set(['descending', 'lobby', 'desk', 'toDesk', 'signing', 'leaving', 'outro', 'done', 'toArchive', 'archive', 'toBoiler', 'toLobby', 'burning']);

// R30.5: the hotel grows stranger as you go. 0 the quiet room, 1 after the face, 2 the room below, 3 the lobby.
export function strangeness(state) {
  if (state === 'scare' || AFTER_SCARE.has(state)) return 1;
  if (ROOM213.has(state)) return 2;
  if (LOBBY.has(state)) return 3;
  return 0;
}

// The 313 wall clock (R18.4 "clocks moving backwards"): stuck before the face, backwards after it,
// and running forwards again once the ledger is closed (R30.6).
export function clockMode(state) {
  if (state === 'scare' || AFTER_SCARE.has(state)) return 'backwards';
  if (state === 'outro' || state === 'done') return 'forwards';
  return 'stuck';
}

// R18.4 "writing appearing on walls": once the lights go out in 213 the ghost writes on the wall. It stays until Replay.
export const SCRAWL = { floor: 2, x: 4.9, y: 1.55, z: 0.03, w: 1.5, h: 0.5, text: 'STAY' };
export const scrawlShown = (state) => DARK213.has(state) || state === 'relit';

// R18.3 the 213 mirror. Frames: 'empty' (you are not in front of it), 'you', 'back' (your reflection has turned away:
// it does this only after you have looked into it once), 'eyes' (the dark glass), 'ghost' (something is behind you in it).
export const MIRROR = { x: 0.3, z: 5.2, reach: 2.6 };
export function mirrorFrame(state, ctx, player) {
  if (!player || player.floor !== 2 || !ROOM213.has(state)) return 'empty';
  const near = Math.hypot(player.x - MIRROR.x, player.z - MIRROR.z) < MIRROR.reach;
  if (DARK213.has(state)) return near ? 'ghost' : 'eyes';
  if (!near) return 'empty';
  return (ctx.inspected?.mirror213 ?? 0) >= 1 ? 'back' : 'you';
}

// R26.7 / R18.4 "ghost shadows without a visible ghost": a shadow crosses the floor on its own, on a fixed loop.
// Only where no other ghost already haunts the room, and only while you are free to look around.
export const SHADOW_PATHS = {
  3: { from: [6.2, 6.4], to: [0.8, 2.2], every: 14000, dur: 3200 },
  1: { from: [6.6, 1.2], to: [3.6, 6.6], every: 11000, dur: 3600 },
};
export function shadowFloor(state) {
  if (state === 'ghost') return 3;
  if (state === 'desk' || state === 'lobby') return 1;
  return null;
}
// Where the shadow is at `t` ms into the loop (null while it waits). Eases in and out; opacity is 0 at both ends.
export function shadowAt(floor, t) {
  const p = SHADOW_PATHS[floor];
  if (!p) return null;
  const c = ((t % p.every) + p.every) % p.every;
  if (c > p.dur) return null;
  const k = c / p.dur;
  const e = k * k * (3 - 2 * k);
  return { x: p.from[0] + (p.to[0] - p.from[0]) * e, z: p.from[1] + (p.to[1] - p.from[1]) * e, opacity: Math.min(1, Math.sin(k * Math.PI) * 1.8) * 0.9 };
}

// R30.6: the last card over the whole tower. The last line depends on what you found.
export function outroLines(ctx) {
  // R36 the true ending: the lease of 1987 burned in B1
  if (ctx.burned) return ['HOTEL MIDNIGHT', 'OCTOBER 31, 1987 · CHECKED OUT', 'The lease of 1987 is ash. The guest of 313 has gone home at last, and so can you.'];
  const ev = new Set(ctx.evidence ?? []);
  const saw = (ctx.insights ?? []).includes('faceInPhoto') || (ev.has('ghostPhoto') && ev.has('missingReport'));
  return [
    'HOTEL MIDNIGHT',
    'OCTOBER 31, 1987',
    saw
      ? 'One guest never checked out in 1987. You found out who.'
      : 'One guest never checked out in 1987. Somewhere in the hotel there is a photograph of them.',
  ];
}

// ---- V5 R33 atmosphere. Timings are measured from when the current state began, so nothing happens the moment
// you arrive, and Replay (a new state) restarts them.
// Light failure: the room lights sag to a fifth for a few seconds now and then (ramped, never a flash).
export const BLACKOUT = { states: new Set(['ghost', 'lit', 'desk']), first: 21000, every: 47000, down: 450, hold: 2600, up: 700, floor: 0.18 };
export function blackout(state, t) {
  const b = BLACKOUT;
  if (!b.states.has(state) || t < b.first) return 1;
  const c = (t - b.first) % b.every;
  const dip = 1 - b.floor;
  if (c < b.down) return 1 - dip * (c / b.down);
  if (c < b.down + b.hold) return b.floor;
  if (c < b.down + b.hold + b.up) return b.floor + dip * ((c - b.down - b.hold) / b.up);
  return 1;
}
export const blackoutStarts = (state, t0, t1) => {
  const b = BLACKOUT;
  if (!b.states.has(state) || t1 < b.first) return false;
  const k = (t) => Math.floor((t - b.first) / b.every);
  return t0 < b.first ? t1 >= b.first : k(t1) > k(t0);
};

// A figure at the edge of the room that is gone when you look at it (313 after the face, the lobby).
export const FIGURE = { states: new Set(['ghost', 'desk']), first: 9000, every: 23000, show: 5200 };
export const FIGURE_SPOTS = { 3: [[6.55, 6.55], [0.45, 6.5], [6.6, 3.6]], 1: [[6.6, 6.6], [0.45, 6.6], [6.65, 2.6]] };
// which appearance this is (0, 1, ...) and how far into it, or null between appearances
export function figureWindow(state, t) {
  const f = FIGURE;
  if (!f.states.has(state) || t < f.first) return null;
  const c = (t - f.first) % f.every;
  return c < f.show ? { n: Math.floor((t - f.first) / f.every), k: c / f.show } : null;
}

// Sounds from outside the view: a knock at the door, steps in the corridor, a whisper in the next room.
export const OFFSCREEN = { states: new Set(['ghost', 'lit', 'dark', 'desk']), first: 14000, every: 31000, kinds: ['knock', 'steps', 'whisper'] };
export function offscreenSound(state, t0, t1) {
  const o = OFFSCREEN;
  if (!o.states.has(state) || t1 < o.first) return null;
  const k = (t) => Math.floor((t - o.first) / o.every);
  const n = k(t1);
  if (t0 >= o.first && n === k(t0)) return null;
  return o.kinds[n % o.kinds.length];
}
