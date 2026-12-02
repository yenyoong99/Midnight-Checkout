import { T } from './timing.js';
import { PLAYER, other } from './rules.js';

export const initialContext = () => ({
  doorOpen: false,
  clause1: 'LOCKED',
  clause2Visible: false,
  ghostVisible: false,
  tenant: PLAYER,
  stamped: false,
});

// state -> event -> { to, apply(ctx), after?: [ms, event] }
const table = {
  locked: {
    UNLOCK: { to: 'unlocking', apply: (c) => ({ ...c, doorOpen: true, clause1: 'UNLOCKED' }), after: [T.unlocking, 'DOOR_DONE'] },
  },
  unlocking: {
    DOOR_DONE: { to: 'writing', apply: (c) => ({ ...c, clause2Visible: true }), after: [T.writing, 'WRITE_DONE'] },
  },
  writing: {
    WRITE_DONE: { to: 'ghost', apply: (c) => ({ ...c, ghostVisible: true }) },
  },
  ghost: {
    SWAP: { to: 'swapping', apply: (c) => ({ ...c, tenant: other(c.tenant) }), after: [T.swap, 'SWAP_DONE'] },
  },
  swapping: {
    SWAP_DONE: { to: 'escaping', apply: (c) => c, after: [T.escaping, 'BUMP'] },
  },
  // The TENANT walks at the door. The scene asks blocksActor() to decide who is bounced.
  escaping: {
    BUMP: { to: 'bumped', apply: (c) => c, after: [T.bumped, 'ESCAPE_DONE'] },
  },
  bumped: {
    ESCAPE_DONE: { to: 'done', apply: (c) => ({ ...c, stamped: true }) },
  },
  done: {},
};

export function createMachine({ scheduler = globalThis, getScale = () => 1 } = {}) {
  let state = 'locked';
  let ctx = initialContext();
  let timers = [];
  const listeners = new Set();

  const clearTimers = () => {
    timers.forEach((id) => scheduler.clearTimeout(id));
    timers = [];
  };

  function enter(to, nextCtx, event, prev) {
    clearTimers();
    state = to;
    ctx = nextCtx;
    return { state, ctx, prev, event };
  }

  function send(event) {
    if (event === 'REPLAY') {
      if (state === 'locked') return false;
      const info = enter('locked', initialContext(), event, state);
      listeners.forEach((fn) => fn(info));
      return true;
    }
    const tr = table[state]?.[event];
    if (!tr) return false;
    const prev = state;
    const info = enter(tr.to, tr.apply(ctx), event, prev);
    if (tr.after) {
      const [ms, ev] = tr.after;
      const owner = state;
      const id = scheduler.setTimeout(() => {
        if (state === owner) send(ev);
      }, Math.max(1, Math.round(ms * getScale())));
      timers.push(id);
    }
    listeners.forEach((fn) => fn(info));
    return true;
  }

  return {
    send,
    get state() { return state; },
    get ctx() { return ctx; },
    get pendingTimers() { return timers.length; },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
