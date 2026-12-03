import { T } from './timing.js';
import { CONFIG } from './config.js';
import { PLAYER, other, blockedActor, stoppedActor } from './rules.js';
import { OBJECT_BY_ID } from './world/objects.js';
import { createTimers } from './core/timers.js';
import { EVIDENCE, ITEMS, NOTES, combine } from './clues.js';
import { PUZZLES, isRight, gateOpen } from './puzzles.js';
import { DANCE, tileName } from './world/layout.js';

export const initialContext = (run = 1, mode = 'hunt') => ({
  run, // increments on every Replay; timers from older runs never fire
  // V5 difficulty: 'hunt' (candles, the checkout clock, ghosts that hurt) or 'story' (none of that)
  mode,
  lives: CONFIG.hunt.lives,
  deaths: 0, // times the hotel took you back to the last checkpoint
  hits: 0, // candles put out over the whole night (the night report)
  elapsed: 0, // play time in ms, counts towards the checkout deadline
  checkpoint: null, // { state, after, ctx }: where a lost last candle sends you back to
  lastHit: -Infinity, // elapsed time of the last hit (grace period)
  solved: {}, // V5 R34 puzzles solved (Hunt mode gates)
  dance: { played: 0, progress: 0 }, // V5 4F: times the gramophone played, tiles of the last dance done in order
  fails: {}, // wrong answers per puzzle (a hint after three)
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
  // investigation (R11, R12, R14.3, R27)
  inspected: {},
  evidence: [], // ids from clues.js, in the order found
  items: [], // inventory ids
  insights: [], // combination results
  opened: {}, // items unlocked with a code
  batteries: 0, // spare batteries put into the flashlight
  burned: false, // V5.4b: the 1987 lease went into the boiler (the true ending)
  cat: { 4: false, 3: false, 2: false, 1: false }, // the black cat has led you to its spot on this floor
  history: [], // lease edits: { who: 'guest' | 'ghost', floor, text }
  sightings: [],
  observations: [],
});

// ---- small ctx helpers used by transitions
const uniq = (list, ...add) => [...list, ...add.filter((x) => x && !list.includes(x))];
const evid = (c, ...ids) => ({ ...c, evidence: uniq(c.evidence, ...ids) });
const edit = (c, who, text) => ({ ...c, history: [...c.history, { who, floor: c.floor, text }] });
const sight = (c, text) => ({ ...c, sightings: uniq(c.sightings, text) });
const observe = (c, text) => ({ ...c, observations: uniq(c.observations, text) });
const pipe = (c, ...fns) => fns.reduce((x, f) => f(x), c);
const pick = (c, keys) => Object.fromEntries(keys.map((k) => [k, c[k]]));

// States where the player has movement control. Everything else is a scripted beat.
export const FREE = new Set(['ball', 'locked', 'unlocking', 'writing', 'ghost', 'lit', 'dark', 'desk', 'archive']);
// The checkout clock runs in these states (not before play, not once you have signed, not while caught).
const CLOCKED = new Set(['ball', 'ballExit', 'locked', 'unlocking', 'writing', 'scare', 'ghost', 'trying', 'tryBumped', 'swapping', 'escaping', 'bumped', 'revenge', 'falling',
  'landing', 'writing2', 'lit', 'walking', 'stopped', 'sneaking', 'dark', 'creeping', 'relit', 'descending', 'lobby', 'desk', 'toDesk', 'toArchive', 'archive', 'toBoiler', 'toLobby']);
// what survives being sent back to a checkpoint: everything you found, and the clock
const KEEP = ['hits', 'evidence', 'items', 'insights', 'opened', 'batteries', 'inspected', 'cat', 'history', 'sightings', 'observations', 'elapsed', 'mode', 'run', 'solved', 'fails', 'dance'];
export const hotelTime = (elapsed, deadline = CONFIG.hunt.deadline) => {
  // 12:02 AM when you arrive, 1:00 AM when the front desk closes
  const min = 2 + Math.min(58, Math.floor((Math.max(0, elapsed) / deadline) * 58));
  return min >= 60 ? '1:00 AM' : `12:${String(min).padStart(2, '0')} AM`;
};
export const controlOf = (state) => (FREE.has(state) ? 'free' : 'locked');
// Before play: horror warning (audio unlocks on ENTER HOTEL), the intro, the title screen.
export const SHOTS = ['introMoon', 'introHotel', 'introArrive', 'introLobby', 'introCorridor', 'introTitle'];
export const PREGAME = new Set(['warning', ...SHOTS, 'title']);
const SHOT_MS = { introMoon: T.shotMoon, introHotel: T.shotHotel, introArrive: T.shotArrive, introLobby: T.shotLobby, introCorridor: T.shotCorridor, introTitle: T.shotTitle };
export const shotMs = (shot, scale = 1) => Math.max(SHOT_MS[shot] * scale, T.shotMin);

const same = (c) => c;
const relight = (c) => pipe({ ...c, lights: 'ON' }, (x) => edit(x, 'ghost', 'Room 213, clause 1: OFF → ON, once you were through the door.'), (x) => observe(x, 'It changed the light back only after you had crossed the exit.'));
const FB = CONFIG.fallback; // walk-driven steps: the world sends the event on arrival, this is the safety net

// state -> event -> { to, apply(ctx, payload), after?: [ms, event, minMs?] }
const table = {
  warning: { ENTER: { to: SHOTS[0], apply: same, after: [SHOT_MS[SHOTS[0]], 'NEXT', T.shotMin] } },
  title: { NEW_GAME: { to: 'locked', apply: (c, p) => initialContext(c.run, p?.mode === 'story' ? 'story' : 'hunt') } },
  // V5 R35 4F Ballroom, the opening floor: leave once the last dance is danced (Hunt mode), then down to 313
  ball: { LEAVE_BALL: { to: 'ballExit', apply: (c) => sight(c, '4F Ballroom: the 1987 Halloween ball, still dancing.'), after: [FB, 'BALL_DONE'] } },
  ballExit: { BALL_DONE: { to: 'locked', apply: (c) => ({ ...c, floor: 3 }), checkpoint: true } },
  locked: {
    UNLOCK: { to: 'unlocking', apply: (c) => pipe({ ...c, doorOpen: true, clause1: 'UNLOCKED' }, (x) => edit(x, 'guest', 'Clause 1: LOCKED → UNLOCKED.'), (x) => evid(x, 'lease313')), after: [T.unlocking, 'DOOR_DONE'] },
  },
  unlocking: {
    DOOR_DONE: { to: 'writing', apply: (c) => edit({ ...c, clause2Visible: true }, 'ghost', 'Clause 2: The TENANT may not leave.'), after: [T.writing, 'WRITE_DONE'] },
  },
  writing: {
    WRITE_DONE: { to: 'scare', apply: (c) => ({ ...c, ghostVisible: true }), after: [T.scare, 'SCARE_DONE', T.scareMin] },
  },
  scare: { SCARE_DONE: { to: 'ghost', apply: (c) => sight(c, 'Room 313: right behind you, after the lights went out.') } },
  ghost: {
    SWAP: { to: 'swapping', apply: (c) => edit({ ...c, tenant: other(c.tenant), blocked: null }, 'guest', 'Signatures swapped: the Ghost is TENANT, the Guest is LANDLORD.'), after: [T.swap, 'SWAP_DONE'] },
    TRY: { to: 'trying', apply: (c) => ({ ...c, tries: c.tries + 1, blocked: null }), after: [FB, 'TRY_BUMP'] },
  },
  trying: { TRY_BUMP: { to: 'tryBumped', apply: (c) => observe({ ...c, blocked: blockedActor(c) }, 'The 313 door blocks whoever holds TENANT.'), after: [T.tryBounce, 'TRY_DONE'] } },
  tryBumped: { TRY_DONE: { to: 'ghost', apply: same } },
  swapping: { SWAP_DONE: { to: 'escaping', apply: same, after: [FB, 'BUMP'] } },
  escaping: { BUMP: { to: 'bumped', apply: (c) => observe({ ...c, blocked: blockedActor(c) }, 'After the swap the door blocked the ghost, not you.'), after: [FB, 'BUMP_DONE'] } },
  bumped: { BUMP_DONE: { to: 'revenge', apply: (c) => edit({ ...c, clause3Visible: true }, 'ghost', 'Clause 3: The LANDLORD shall go DOWN.'), after: [T.revenge, 'REVENGE_DONE'] } },
  revenge: { REVENGE_DONE: { to: 'falling', apply: same, after: [T.falling, 'FALL_DONE'] } },
  falling: { FALL_DONE: { to: 'landing', apply: (c) => ({ ...c, floor: 2 }), after: [T.land, 'LAND_DONE'], checkpoint: true } },

  landing: { LAND_DONE: { to: 'writing2', apply: (c) => sight(c, 'Room 213: already here, guarding the door.'), after: [T.writing2, 'WRITE2_DONE'] } },
  writing2: { WRITE2_DONE: { to: 'lit', apply: (c) => evid(edit(c, 'ghost', 'Room 213, clause 2: The ghost may stop any guest it can see.'), 'lease213') } },
  lit: {
    WALK: { to: 'walking', apply: (c) => ({ ...c, walks: c.walks + 1, stopped: null }), after: [FB, 'WALK_STOP'] },
    LIGHTS_OFF: { to: 'sneaking', apply: (c) => pipe({ ...c, lights: 'OFF', stopped: null }, (x) => edit(x, 'guest', 'Room 213, clause 1: ON → OFF.'), (x) => observe(x, 'With the lights OFF the ghost cannot see you.')), after: [T.sneaking, 'SNEAK_DONE'] },
  },
  walking: {
    // the rule decides: seen -> stopped and pushed back; unseen -> nothing happens
    WALK_STOP: { to: (c) => (c.stopped ? 'stopped' : 'lit'), apply: (c) => { const n = { ...c, stopped: stoppedActor(c) }; return n.stopped ? observe(n, 'In Room 213 the ghost stops any guest it can see.') : n; }, after: [T.stop2, 'STOP_DONE'] },
  },
  stopped: { STOP_DONE: { to: 'lit', apply: same } },
  sneaking: { SNEAK_DONE: { to: 'dark', apply: (c) => sight(c, 'Room 213 in the dark: only its eyes, away from the door.') } },
  dark: {
    EXIT: { to: 'relit', apply: (c) => relight(c), after: [T.relit, 'RELIT_DONE'] },
    SNEAK: { to: 'creeping', apply: same, after: [FB, 'EXIT'] },
  },
  creeping: { EXIT: { to: 'relit', apply: (c) => relight(c), after: [T.relit, 'RELIT_DONE'] } },
  relit: { RELIT_DONE: { to: 'descending', apply: same, after: [T.descend, 'DESC_DONE'] } },
  descending: { DESC_DONE: { to: 'lobby', apply: (c) => ({ ...c, floor: 1 }), after: [FB, 'ARRIVE_DONE'], checkpoint: true } },

  lobby: { ARRIVE_DONE: { to: 'desk', apply: same } },
  desk: {
    SIGN: { to: 'toDesk', apply: same, after: [FB, 'AT_DESK'] },
    // V5.4b: the iron key from the diary opens the hatch in the lobby floor
    DESCEND_B1: { to: 'toArchive', guard: (c) => c.items.includes('b1key'), apply: (c) => sight(c, 'Lobby: a hatch under the rug, and a ladder into the dark.'), after: [T.descend + 600, 'ARCHIVE_DONE'] },
  },
  toArchive: { ARCHIVE_DONE: { to: 'archive', apply: (c) => ({ ...c, floor: 0 }), checkpoint: true } },
  archive: {
    // R36 the true ending: the original lease goes into the boiler
    BURN: { to: 'toBoiler', guard: (c) => c.items.includes('lease1987'), apply: same, after: [FB, 'AT_BOILER'] },
    // back up the ladder to the lobby (you may keep the lease and sign out instead)
    CLIMB: { to: 'toLobby', apply: same, after: [T.descend, 'LOBBY_DONE'] },
  },
  toLobby: { LOBBY_DONE: { to: 'desk', apply: (c) => ({ ...c, floor: 1 }) } },
  toBoiler: { AT_BOILER: { to: 'burning', apply: (c) => evid(edit({ ...c, items: c.items.filter((i) => i !== 'lease1987'), burned: true }, 'guest', 'The 1987 lease of Room 313: burned.'), 'burned'), after: [T.burn, 'BURN_DONE'] } },
  burning: { BURN_DONE: { to: 'trueOutro', apply: (c) => sight(c, 'Room 313, from the street: an empty window, the light off. Nobody is waiting there.'), after: [T.outro + 1200, 'OUTRO_DONE'] } },
  trueOutro: { OUTRO_DONE: { to: 'trueDone', apply: same } },
  trueDone: {},
  toDesk: { AT_DESK: { to: 'signing', apply: (c) => evid(edit({ ...c, signed: true }, 'guest', 'Guest Ledger: signed out of Room 313.'), 'ledgerRecord'), after: [T.sign, 'SIGN_DONE'] } },
  signing: { SIGN_DONE: { to: 'leaving', apply: (c) => evid(edit(c, 'ghost', 'Guest Ledger: 313 · Ghost · tonight · never.'), 'ghostEntry'), after: [FB, 'LEAVE_DONE'] } },
  leaving: { LEAVE_DONE: { to: 'outro', apply: (c) => sight(c, 'Room 313, from the street: in the window where you used to stand.'), after: [T.outro, 'OUTRO_DONE'] } },
  outro: { OUTRO_DONE: { to: 'done', apply: same } },
  done: {},
  // V5: the last candle went out, or the front desk closed
  caught: {},
  expired: {},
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

// The notebook and inventory stay usable while you can move, and at the end.
export const CASE_OK = new Set([...FREE, 'done', 'trueDone']);

// Context-only events: they change ctx but not the state. State listeners are not called; ctx listeners are.
const silent = {
  SEEN: (state, c, p) => (c.floor === 2 && p && Number.isFinite(p.dist) ? { ...c, view: { dist: p.dist, clear: Boolean(p.clear) } } : null),
  INSPECT: (state, c, p) => {
    const o = OBJECT_BY_ID[p?.id];
    if (!FREE.has(state) || !o || o.floor !== c.floor || o.hidden?.(c, state)) return null;
    const n = (c.inspected[o.id] ?? 0) + 1;
    let next = { ...c, inspected: { ...c.inspected, [o.id]: n } };
    if (o.id === 'gramophone') next = { ...next, dance: { played: next.dance.played + 1, progress: 0 } };
    const f = o.finds?.({ state, ctx: next, n }) ?? {};
    if (f.evidence) next = evid(next, ...[].concat(f.evidence));
    if (f.items) next = { ...next, items: uniq(next.items, ...[].concat(f.items)) };
    if (f.cat) next = { ...next, cat: { ...next.cat, [f.cat]: true } };
    return next;
  },
  // R12.4: compare evidence you hold; only an exact, new combination is accepted
  COMBINE: (state, c, p) => {
    const ids = p?.ids ?? [];
    if (!CASE_OK.has(state) || ids.length < 2 || !ids.every((id) => c.evidence.includes(id))) return null;
    const hit = combine(ids);
    if (!hit || c.insights.includes(hit.id)) return null;
    return { ...c, insights: [...c.insights, hit.id] };
  },
  // R27.3/27.5: offer the lobby candy to the black cat; R15.1: a spare battery refills the flashlight
  USE: (state, c, p) => {
    if (p?.item === 'battery') {
      if (!CASE_OK.has(state) || !c.items.includes('battery') || !c.items.includes('flashlight')) return null;
      return { ...c, items: c.items.filter((i) => i !== 'battery'), batteries: c.batteries + 1 };
    }
    if (!FREE.has(state) || p?.item !== 'candy' || p?.on !== 'cat1' || c.floor !== 1 || !c.items.includes('candy') || c.cat[1]) return null;
    return { ...c, items: c.items.filter((i) => i !== 'candy'), cat: { ...c.cat, 1: true } };
  },
  // a ghost encounter for the notebook, sent by the world; may carry evidence
  NOTE: (state, c, p) => {
    const n = NOTES[p?.id];
    if (!n || !FREE.has(state)) return null;
    let next = n.kind === 'sighting' ? sight(c, n.text) : observe(c, n.text);
    if (n.evidence) next = evid(next, n.evidence);
    return next === c ? null : next;
  },
  // V5 4F: the world reports the dance-floor tile you settle on; the last dance counts once the gramophone has played
  STEP: (state, c, p) => {
    if (state !== 'ball' || !c.dance.played || c.solved.dance4 || !Number.isInteger(p?.tile)) return null;
    const want = DANCE.steps[c.dance.progress];
    if (c.dance.progress > 0 && p.tile === DANCE.steps[c.dance.progress - 1]) return null; // still on the step you danced
    if (p.tile !== want) return c.dance.progress ? { ...c, dance: { ...c.dance, progress: 0 } } : null;
    const progress = c.dance.progress + 1;
    let next = { ...c, dance: { ...c.dance, progress } };
    if (progress === DANCE.steps.length) next = observe({ ...next, solved: { ...next.solved, dance4: true } }, 'The last dance ends where the doors are.');
    return next;
  },
  // a password clue opens a locked item
  CODE: (state, c, p) => {
    const it = ITEMS[p?.item];
    if (!CASE_OK.has(state) || !it?.code || !c.items.includes(p.item) || c.opened[p.item] || String(p.code) !== it.code) return null;
    // V5.4b: the diary holds the key to the archive hatch
    return evid({ ...c, opened: { ...c.opened, [p.item]: true }, items: uniq(c.items, 'b1key') }, 'staffDiary');
  },
};
// the run starts on floor 4; being caught there brings you back to the ballroom doors
function ballStart(c) {
  const b = { ...c, floor: 4 };
  return { ...b, checkpoint: { state: 'ball', after: null, ctx: b } };
}
export const dancePlan = () => DANCE.steps.map(tileName);
export const evidenceTitle = (id) => EVIDENCE[id]?.title ?? id;

export const STATES = Object.keys(table);

// puzzles: false switches the Hunt-mode puzzle gates off (unit tests of the original story, browser checks)
// prologue: false starts New Game and Replay in Room 313 (the original story) instead of the 4F Ballroom
export function createMachine({ scheduler = globalThis, getScale = () => 1, start = 'locked', puzzles = true, prologue = true } = {}) {
  const first = prologue ? 'ball' : 'locked';
  const fresh = (run, mode) => (prologue ? ballStart(initialContext(run, mode)) : initialContext(run, mode));
  let state = start;
  let ctx = initialContext();
  const timers = createTimers({ scheduler });
  const listeners = new Set();
  const ctxListeners = new Set();

  function emit(info) { listeners.forEach((fn) => fn(info)); }

  function send(event, payload) {
    if (event === 'REPLAY') {
      if (state === first || PREGAME.has(state)) return false;
      const prev = state;
      timers.clear();
      state = first;
      ctx = fresh(ctx.run + 1, ctx.mode);
      emit({ state, ctx, prev, event });
      return true;
    }
    // R19.1 pause menu: back to the title screen from anywhere in play
    if (event === 'QUIT') {
      if (PREGAME.has(state)) return false;
      return go('title', initialContext(ctx.run + 1, ctx.mode), event);
    }
    // a ghost reached you (Hunt mode): one candle goes out; the last one sends you back to the checkpoint
    if (event === 'HURT') {
      if (ctx.mode !== 'hunt' || !FREE.has(state) || ctx.elapsed - ctx.lastHit < CONFIG.hunt.grace) return false;
      const lives = ctx.lives - 1;
      const before = ctx;
      ctx = { ...ctx, lives, lastHit: ctx.elapsed, hits: ctx.hits + 1 };
      if (lives > 0) { ctxListeners.forEach((fn) => fn({ event, payload, ctx, before })); return true; }
      return go('caught', { ...ctx, deaths: ctx.deaths + 1 }, event, [T.caught, 'RESPAWN']);
    }
    // R34: an answer to a floor puzzle. Right: solved, with what it gives. Wrong: counted (a hint after three);
    // the fuse box also lets the ghost see you, which costs a candle.
    if (event === 'PUZZLE') {
      const id = payload?.id, pz = PUZZLES[id];
      if (!pz || !FREE.has(state) || pz.floor !== ctx.floor || ctx.solved[id] || ctx.mode !== 'hunt') return false;
      const before = ctx;
      if (isRight(id, payload.answer)) {
        let next = { ...ctx, solved: { ...ctx.solved, [id]: true } };
        if (pz.gives?.items) next = { ...next, items: uniq(next.items, pz.gives.items) };
        ctx = observe(next, `Solved: ${pz.title}.`);
        ctxListeners.forEach((fn) => fn({ event, payload, ctx, before }));
        return 'solved';
      }
      ctx = { ...ctx, fails: { ...ctx.fails, [id]: (ctx.fails[id] ?? 0) + 1 } };
      ctxListeners.forEach((fn) => fn({ event, payload, ctx, before }));
      if (pz.wrongHurts) send('HURT', { by: id });
      return 'wrong';
    }
    if (event === 'RESPAWN') {
      const cp = ctx.checkpoint;
      if (state !== 'caught') return false;
      if (!cp) return go('locked', { ...initialContext(ctx.run, ctx.mode), ...pick(ctx, KEEP), deaths: ctx.deaths }, event);
      if (cp.state === 'ball') return go('ball', { ...cp.ctx, ...pick(ctx, KEEP), dance: { ...ctx.dance, progress: 0 }, deaths: ctx.deaths, lives: CONFIG.hunt.lives, lastHit: -Infinity, checkpoint: cp }, event);
      return go(cp.state, { ...cp.ctx, ...pick(ctx, KEEP), deaths: ctx.deaths, lives: CONFIG.hunt.lives, lastHit: -Infinity, checkpoint: cp }, event, cp.after);
    }
    if (silent[event]) {
      const next = silent[event](state, ctx, payload);
      if (!next) return false;
      const before = ctx;
      ctx = next;
      ctxListeners.forEach((fn) => fn({ event, payload, ctx, before }));
      return true;
    }
    if (event === 'NEW_GAME' && state === 'title') return go(first, fresh(ctx.run, payload?.mode === 'story' ? 'story' : 'hunt'), event);
    const tr = table[state]?.[event];
    if (!tr) return false;
    if (!gateOpen(ctx, event, puzzles)) return false; // R34: a Hunt-mode puzzle still closes this
    if (tr.guard && !tr.guard(ctx)) return false; // needs something you have to find first
    let next = tr.apply(ctx, payload);
    const to = typeof tr.to === 'function' ? tr.to(next) : tr.to;
    const after = tr.after && (!tr.afterIn || tr.afterIn === to) ? tr.after : null;
    // entering a new floor saves a checkpoint (the arrival beat replays when you are sent back)
    if (tr.checkpoint) next = { ...next, checkpoint: { state: to, after: tr.after, ctx: { ...next, checkpoint: null } } };
    return go(to, next, event, after);
  }
  function go(to, next, event, after) {
    const prev = state;
    timers.clear();
    ctx = next;
    state = to;
    if (after) {
      const [ms, ev, minMs = 0] = after;
      const owner = state, run = ctx.run;
      const wait = Math.max(1, Math.round(Math.max(ms * getScale(), minMs)));
      timers.add(wait, () => { if (state === owner && ctx.run === run) send(ev); });
    }
    emit({ state, ctx, prev, event });
    return true;
  }
  // The checkout clock (Hunt mode). Called every frame with the frame time; it is paused with the game.
  // Listeners hear about it once per second of hotel time, and when the front desk closes.
  function tick(ms) {
    if (ctx.mode !== 'hunt' || !CLOCKED.has(state) || paused) return false;
    const before = ctx;
    ctx = { ...ctx, elapsed: ctx.elapsed + ms };
    if (ctx.elapsed >= CONFIG.hunt.deadline) return go('expired', ctx, 'EXPIRE');
    if (Math.floor(ctx.elapsed / 1000) !== Math.floor(before.elapsed / 1000)) ctxListeners.forEach((fn) => fn({ event: 'TICK', ctx, before }));
    return true;
  }

  let paused = false;
  return {
    send, tick,
    get state() { return state; },
    get ctx() { return ctx; },
    get control() { return controlOf(state); },
    get puzzles() { return puzzles; },
    get prologue() { return prologue; },
    get pendingTimers() { return timers.size; },
    pause: () => { paused = true; timers.pause(); },
    resume: () => { paused = false; timers.resume(); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    onCtx(fn) { ctxListeners.add(fn); return () => ctxListeners.delete(fn); },
  };
}
