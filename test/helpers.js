import { createMachine } from '../src/machine.js';
import { createWorld } from '../src/world/world.js';

export function fakeScheduler() {
  let now = 0, nextId = 1;
  const q = new Map();
  return {
    now: () => now,
    setTimeout(fn, ms) { const id = nextId++; q.set(id, { at: now + ms, fn }); return id; },
    clearTimeout(id) { q.delete(id); },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...q.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        q.delete(next[0]); now = next[1].at; next[1].fn();
      }
      now = end;
    },
    // run timers until the machine reaches `state` (or nothing is pending)
    until(m, state, limit = 60000) {
      let spent = 0;
      while (m.state !== state && q.size && spent < limit) { this.advance(50); spent += 50; }
    },
    get size() { return q.size; },
  };
}

// Machine only (no world): walk-driven steps advance on their fallback timers.
export const run = (opts = {}) => {
  const s = fakeScheduler();
  const m = createMachine({ scheduler: s, puzzles: false, prologue: false, ...opts }); // the original story; puzzle tests pass puzzles: true
  const seen = [];
  m.subscribe(({ state }) => seen.push(state));
  return { s, m, seen };
};

// Machine + world stepped together at 60 fps. `keys` is a mutable screen-space direction.
export function sim({ getScale, puzzles = false, prologue = false, start = 'locked' } = {}) {
  const s = fakeScheduler();
  const m = createMachine({ scheduler: s, getScale, puzzles, prologue, start });
  const keys = { x: 0, y: 0, sneak: false };
  const input = { dir: () => ({ x: keys.x, y: keys.y }), sneak: () => keys.sneak };
  const w = createWorld({ machine: m, input, getScale });
  const enteredAt = {};
  m.subscribe(({ state }) => { enteredAt[state] = s.now(); });
  const tick = (ms = 16) => { w.step(ms); m.tick(ms); s.advance(ms); };
  const until = (state, limit = 30000) => {
    for (let t = 0; m.state !== state && t < limit; t += 16) tick();
    return m.state === state;
  };
  const ticks = (ms) => { for (let t = 0; t < ms; t += 16) tick(); };
  return { s, m, w, keys, tick, ticks, until, enteredAt, P: w.bodies.player, G: w.bodies.ghost };
}
