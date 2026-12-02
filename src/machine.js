import { T } from './timing.js';
import { PLAYER, other, blockedActor, stoppedActor } from './rules.js';

export const initialContext = () => ({
  floor: 3,
  // Room 313
  doorOpen: false,
  clause1: 'LOCKED',
  clause2Visible: false,
  ghostVisible: false,
  tenant: PLAYER,
  tries: 0,
  blocked: null, // actor the 313 door just stopped
  clause3Visible: false,
  // Room 213
  lights: 'ON',
  walks: 0,
  stopped: null, // actor the ghost just stopped in 213
  // Lobby
  signed: false,
});

const same = (c) => c;

// state -> event -> { to, apply(ctx), after?: [ms, event, minMs?] }
const table = {
  locked: {
    UNLOCK: { to: 'unlocking', apply: (c) => ({ ...c, doorOpen: true, clause1: 'UNLOCKED' }), after: [T.unlocking, 'DOOR_DONE'] },
  },
  unlocking: {
    DOOR_DONE: { to: 'writing', apply: (c) => ({ ...c, clause2Visible: true }), after: [T.writing, 'WRITE_DONE'] },
  },
  writing: {
    WRITE_DONE: { to: 'scare', apply: (c) => ({ ...c, ghostVisible: true }), after: [T.scare, 'SCARE_DONE', T.scareMin] },
  },
  scare: { SCARE_DONE: { to: 'ghost', apply: same } },
  ghost: {
    SWAP: { to: 'swapping', apply: (c) => ({ ...c, tenant: other(c.tenant), blocked: null }), after: [T.swap, 'SWAP_DONE'] },
    TRY: { to: 'trying', apply: (c) => ({ ...c, tries: c.tries + 1, blocked: null }), after: [T.tryWalk, 'TRY_BUMP'] },
  },
  trying: { TRY_BUMP: { to: 'tryBumped', apply: (c) => ({ ...c, blocked: blockedActor(c) }), after: [T.tryBounce, 'TRY_DONE'] } },
  tryBumped: { TRY_DONE: { to: 'ghost', apply: same } },
  swapping: { SWAP_DONE: { to: 'escaping', apply: same, after: [T.escaping, 'BUMP'] } },
  escaping: { BUMP: { to: 'bumped', apply: (c) => ({ ...c, blocked: blockedActor(c) }), after: [T.bumped, 'BUMP_DONE'] } },
  bumped: { BUMP_DONE: { to: 'revenge', apply: (c) => ({ ...c, clause3Visible: true }), after: [T.revenge, 'REVENGE_DONE'] } },
  revenge: { REVENGE_DONE: { to: 'falling', apply: same, after: [T.falling, 'FALL_DONE'] } },
  falling: { FALL_DONE: { to: 'landing', apply: (c) => ({ ...c, floor: 2 }), after: [T.land, 'LAND_DONE'] } },

  landing: { LAND_DONE: { to: 'writing2', apply: same, after: [T.writing2, 'WRITE2_DONE'] } },
  writing2: { WRITE2_DONE: { to: 'lit', apply: same } },
  lit: {
    WALK: { to: 'walking', apply: (c) => ({ ...c, walks: c.walks + 1, stopped: null }), after: [T.walk2, 'WALK_STOP'] },
    LIGHTS_OFF: { to: 'sneaking', apply: (c) => ({ ...c, lights: 'OFF', stopped: null }), after: [T.sneaking, 'SNEAK_DONE'] },
  },
  walking: { WALK_STOP: { to: 'stopped', apply: (c) => ({ ...c, stopped: stoppedActor(c) }), after: [T.stop2, 'STOP_DONE'] } },
  stopped: { STOP_DONE: { to: 'lit', apply: same } },
  sneaking: { SNEAK_DONE: { to: 'relit', apply: (c) => ({ ...c, lights: 'ON' }), after: [T.relit, 'RELIT_DONE'] } },
  relit: { RELIT_DONE: { to: 'descending', apply: same, after: [T.descend, 'DESC_DONE'] } },
  descending: { DESC_DONE: { to: 'lobby', apply: (c) => ({ ...c, floor: 1 }), after: [T.arrive, 'ARRIVE_DONE'] } },

  lobby: { ARRIVE_DONE: { to: 'desk', apply: same } },
  desk: { SIGN: { to: 'signing', apply: (c) => ({ ...c, signed: true }), after: [T.sign, 'SIGN_DONE'] } },
  signing: { SIGN_DONE: { to: 'leaving', apply: same, after: [T.leave, 'LEAVE_DONE'] } },
  leaving: { LEAVE_DONE: { to: 'outro', apply: same, after: [T.outro, 'OUTRO_DONE'] } },
  outro: { OUTRO_DONE: { to: 'done', apply: same } },
  done: {},
};

export const STATES = Object.keys(table);

export function createMachine({ scheduler = globalThis, getScale = () => 1 } = {}) {
  let state = 'locked';
  let ctx = initialContext();
  let timers = [];
  const listeners = new Set();

  const clearTimers = () => {
    timers.forEach((id) => scheduler.clearTimeout(id));
    timers = [];
  };

  function emit(info) { listeners.forEach((fn) => fn(info)); }

  function send(event) {
    if (event === 'REPLAY') {
      if (state === 'locked') return false;
      const prev = state;
      clearTimers();
      state = 'locked';
      ctx = initialContext();
      emit({ state, ctx, prev, event });
      return true;
    }
    const tr = table[state]?.[event];
    if (!tr) return false;
    const prev = state;
    clearTimers();
    state = tr.to;
    ctx = tr.apply(ctx);
    if (tr.after) {
      const [ms, ev, minMs = 0] = tr.after;
      const owner = state;
      const wait = Math.max(1, Math.round(Math.max(ms * getScale(), minMs)));
      timers.push(scheduler.setTimeout(() => { if (state === owner) send(ev); }, wait));
    }
    emit({ state, ctx, prev, event });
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
