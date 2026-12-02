import { T } from './timing.js';
import { CONFIG } from './config.js';
import { PLAYER, other, blockedActor, stoppedActor } from './rules.js';
import { OBJECT_BY_ID } from './world/objects.js';
import { createTimers } from './core/timers.js';

export const initialContext = (run = 1) => ({
  run, // increments on every Replay; timers from older runs never fire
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
  view: { dist: Infinity, clear: false }, // ghost -> player, measured by the world
  walks: 0,
  stopped: null, // actor the ghost just stopped in 213
  // Lobby
  signed: false,
  // investigation
  inspected: {},
});

// States where the player has movement control. Everything else is a scripted beat.
export const FREE = new Set(['locked', 'unlocking', 'writing', 'ghost', 'lit', 'dark', 'desk']);
export const controlOf = (state) => (FREE.has(state) ? 'free' : 'locked');
// Before play: horror warning (audio unlocks on ENTER HOTEL), the intro, the title screen.
export const SHOTS = ['introMoon', 'introHotel', 'introArrive', 'introLobby', 'introCorridor', 'introTitle'];
export const PREGAME = new Set(['warning', ...SHOTS, 'title']);
const SHOT_MS = { introMoon: T.shotMoon, introHotel: T.shotHotel, introArrive: T.shotArrive, introLobby: T.shotLobby, introCorridor: T.shotCorridor, introTitle: T.shotTitle };
export const shotMs = (shot, scale = 1) => Math.max(SHOT_MS[shot] * scale, T.shotMin);

const same = (c) => c;
const FB = CONFIG.fallback; // walk-driven steps: the world sends the event on arrival, this is the safety net

// state -> event -> { to, apply(ctx, payload), after?: [ms, event, minMs?] }
const table = {
  warning: { ENTER: { to: SHOTS[0], apply: same, after: [SHOT_MS[SHOTS[0]], 'NEXT', T.shotMin] } },
  title: { NEW_GAME: { to: 'locked', apply: same } },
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
    TRY: { to: 'trying', apply: (c) => ({ ...c, tries: c.tries + 1, blocked: null }), after: [FB, 'TRY_BUMP'] },
  },
  trying: { TRY_BUMP: { to: 'tryBumped', apply: (c) => ({ ...c, blocked: blockedActor(c) }), after: [T.tryBounce, 'TRY_DONE'] } },
  tryBumped: { TRY_DONE: { to: 'ghost', apply: same } },
  swapping: { SWAP_DONE: { to: 'escaping', apply: same, after: [FB, 'BUMP'] } },
  escaping: { BUMP: { to: 'bumped', apply: (c) => ({ ...c, blocked: blockedActor(c) }), after: [FB, 'BUMP_DONE'] } },
  bumped: { BUMP_DONE: { to: 'revenge', apply: (c) => ({ ...c, clause3Visible: true }), after: [T.revenge, 'REVENGE_DONE'] } },
  revenge: { REVENGE_DONE: { to: 'falling', apply: same, after: [T.falling, 'FALL_DONE'] } },
  falling: { FALL_DONE: { to: 'landing', apply: (c) => ({ ...c, floor: 2 }), after: [T.land, 'LAND_DONE'] } },

  landing: { LAND_DONE: { to: 'writing2', apply: same, after: [T.writing2, 'WRITE2_DONE'] } },
  writing2: { WRITE2_DONE: { to: 'lit', apply: same } },
  lit: {
    WALK: { to: 'walking', apply: (c) => ({ ...c, walks: c.walks + 1, stopped: null }), after: [FB, 'WALK_STOP'] },
    LIGHTS_OFF: { to: 'sneaking', apply: (c) => ({ ...c, lights: 'OFF', stopped: null }), after: [T.sneaking, 'SNEAK_DONE'] },
  },
  walking: {
    // the rule decides: seen -> stopped and pushed back; unseen -> nothing happens
    WALK_STOP: { to: (c) => (c.stopped ? 'stopped' : 'lit'), apply: (c) => ({ ...c, stopped: stoppedActor(c) }), after: [T.stop2, 'STOP_DONE'] },
  },
  stopped: { STOP_DONE: { to: 'lit', apply: same } },
  sneaking: { SNEAK_DONE: { to: 'dark', apply: same } },
  dark: {
    EXIT: { to: 'relit', apply: (c) => ({ ...c, lights: 'ON' }), after: [T.relit, 'RELIT_DONE'] },
    SNEAK: { to: 'creeping', apply: same, after: [FB, 'EXIT'] },
  },
  creeping: { EXIT: { to: 'relit', apply: (c) => ({ ...c, lights: 'ON' }), after: [T.relit, 'RELIT_DONE'] } },
  relit: { RELIT_DONE: { to: 'descending', apply: same, after: [T.descend, 'DESC_DONE'] } },
  descending: { DESC_DONE: { to: 'lobby', apply: (c) => ({ ...c, floor: 1 }), after: [FB, 'ARRIVE_DONE'] } },

  lobby: { ARRIVE_DONE: { to: 'desk', apply: same } },
  desk: { SIGN: { to: 'toDesk', apply: same, after: [FB, 'AT_DESK'] } },
  toDesk: { AT_DESK: { to: 'signing', apply: (c) => ({ ...c, signed: true }), after: [T.sign, 'SIGN_DONE'] } },
  signing: { SIGN_DONE: { to: 'leaving', apply: same, after: [FB, 'LEAVE_DONE'] } },
  leaving: { LEAVE_DONE: { to: 'outro', apply: same, after: [T.outro, 'OUTRO_DONE'] } },
  outro: { OUTRO_DONE: { to: 'done', apply: same } },
  done: {},
};
// intro: each shot hands over to the next on a timer; SKIP goes straight to the title screen
SHOTS.forEach((shot, i) => {
  const next = SHOTS[i + 1];
  table[shot] = {
    NEXT: next ? { to: next, apply: same, after: [SHOT_MS[next], 'NEXT', T.shotMin] } : { to: 'title', apply: same },
    SKIP: { to: 'title', apply: same },
  };
});
// a transition whose `to` depends on the result keeps its timer only when it lands in the expected state
table.walking.WALK_STOP.afterIn = 'stopped';

// Context-only events: they change ctx but not the state, and do not notify listeners.
const silent = {
  SEEN: (state, c, p) => (c.floor === 2 && p && Number.isFinite(p.dist) ? { ...c, view: { dist: p.dist, clear: Boolean(p.clear) } } : null),
  INSPECT: (state, c, p) => {
    const o = OBJECT_BY_ID[p?.id];
    if (!FREE.has(state) || !o || o.floor !== c.floor) return null;
    return { ...c, inspected: { ...c.inspected, [o.id]: (c.inspected[o.id] ?? 0) + 1 } };
  },
};

export const STATES = Object.keys(table);

export function createMachine({ scheduler = globalThis, getScale = () => 1, start = 'locked' } = {}) {
  let state = start;
  let ctx = initialContext();
  const timers = createTimers({ scheduler });
  const listeners = new Set();

  function emit(info) { listeners.forEach((fn) => fn(info)); }

  function send(event, payload) {
    if (event === 'REPLAY') {
      if (state === 'locked' || PREGAME.has(state)) return false;
      const prev = state;
      timers.clear();
      state = 'locked';
      ctx = initialContext(ctx.run + 1);
      emit({ state, ctx, prev, event });
      return true;
    }
    if (silent[event]) {
      const next = silent[event](state, ctx, payload);
      if (!next) return false;
      ctx = next;
      return true;
    }
    const tr = table[state]?.[event];
    if (!tr) return false;
    const prev = state;
    timers.clear();
    ctx = tr.apply(ctx, payload);
    state = typeof tr.to === 'function' ? tr.to(ctx) : tr.to;
    if (tr.after && (!tr.afterIn || tr.afterIn === state)) {
      const [ms, ev, minMs = 0] = tr.after;
      const owner = state, run = ctx.run;
      const wait = Math.max(1, Math.round(Math.max(ms * getScale(), minMs)));
      timers.add(wait, () => { if (state === owner && ctx.run === run) send(ev); });
    }
    emit({ state, ctx, prev, event });
    return true;
  }

  return {
    send,
    get state() { return state; },
    get ctx() { return ctx; },
    get control() { return controlOf(state); },
    get pendingTimers() { return timers.size; },
    pause: () => timers.pause(),
    resume: () => timers.resume(),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
