// Phase 4 environmental horror (R18.3, R18.4, R26.7, R30.5, R30.6). Pure: what is strange right now follows from the
// story state, the case file and where you stand, so every event is deterministic and Replay resets it for free.
// The scene draws these, the world uses them for text, main.js plays a sound when one starts. Nothing here is solid.
// No imports: objects.js reads SCRAWL while the machine is still loading.

const AFTER_SCARE = new Set(['ghost', 'trying', 'tryBumped', 'swapping', 'escaping', 'bumped', 'revenge']);
const ROOM213 = new Set(['falling', 'landing', 'writing2', 'lit', 'walking', 'stopped', 'sneaking', 'dark', 'creeping', 'relit']);
const DARK213 = new Set(['sneaking', 'dark', 'creeping']);
const LOBBY = new Set(['descending', 'lobby', 'desk', 'toDesk', 'signing', 'leaving', 'outro', 'done']);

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
