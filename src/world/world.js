// The world layer: actor positions, free movement, scripted walks, triggers and interaction focus.
// It reads the machine, and it talks back only by sending events from step() (never inside a listener).
// Story state stays in the machine; positions live here; the scene only draws them.
import { CONFIG } from '../config.js';
import { T } from '../timing.js';
import { PLAYER, GHOST, other, blocksActor, ghostSees } from '../rules.js';
import { FREE, PREGAME } from '../machine.js';
import { D2, D3, DB4, DOORS, SPOTS, ZONES, GUARD_RADIUS, HIDES, inRect, tileAt } from './layout.js';
import { createGhosts } from '../ai/ghosts.js';
import { solidsFor, createGrid, resolve, lineOfSight, rectDist } from './nav.js';
import { objectsOn, OBJECT_BY_ID, isHidden } from './objects.js';

const YAW_DOOR = Math.PI; // facing the back wall (-z)
const YAW_CAMERA = Math.PI / 4;
const YAW_DESK = -Math.PI / 2;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const faceYaw = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function makeBody(kind, cfg) {
  return { kind, x: 0, z: 0, yaw: 0, floor: 3, present: false, speed: 0, vx: 0, vz: 0, radius: cfg.radius };
}

// getViewYaw: the camera's angle around the room (radians; 45° is the classic view), so keys stay screen-relative
export function createWorld({ machine, config = CONFIG, getScale = () => 1, input = null, getViewYaw = () => Math.PI / 4 }) {
  const C = config;
  const CAT = 'cat';
  const bodies = { [PLAYER]: makeBody(PLAYER, C.player), [GHOST]: makeBody(GHOST, C.ghost), [CAT]: makeBody(CAT, C.cat) };
  const jobs = { [PLAYER]: [], [GHOST]: [], [CAT]: [] };
  const ACTORS = [PLAYER, GHOST, CAT];
  let catLed = { 3: false, 2: false, 1: false }; // last cat guide state the world acted on
  let state = machine.state;
  let ctx = machine.ctx;
  let path = null; // free-control click path: { pts, i, interact, still }
  let pending = null; // { state, event, actors, min, t }
  let outbox = [];
  let hold = false;
  let paused = false;
  let focus = null;
  let zoneWas = {};
  let lastView = null;
  let intercepted = false;
  let onInteract = () => {};
  const grids = new Map();
  // Phase 3: hiding, flashlight, noise, ghost cues
  let hidden = null; // { id, spot, back: [x, z] }
  const flash = { on: false, charge: 1, range: C.flash.range, half: C.flash.half };
  let noises = []; // this step's noise events: { x, z, radius, kind }
  let aiEvents = []; // cues for audio and UI: { kind, type }
  let stride = 0;
  let seenBatteries = 0;
  let seenMimic = 0;

  const instant = () => getScale() < 0.1;
  const queue = (event, payload) => outbox.push([event, payload]);
  let forcedCalm = false; // set from outside (checks); Story mode calms the ghosts by itself

  // ---- walkability (the same solids feed collision and pathfinding)
  function openDoors(floor) {
    if (floor === 4 && state === 'ballExit') return [DB4];
    if (floor === 3 && ctx.doorOpen) return [D3];
    if (floor === 2 && (state === 'dark' || state === 'creeping')) return [D2];
    return [];
  }
  function solids(floor) { return solidsFor(floor, openDoors(floor)); }
  function grid(kind, floor) {
    const open = openDoors(floor);
    const key = `${kind}|${floor}|${open.map((d) => DOORS[floor].indexOf(d)).join(',')}`;
    if (!grids.has(key)) grids.set(key, createGrid(solidsFor(floor, open), bodies[kind].radius, { cell: C.nav.cell }));
    return grids.get(key);
  }
  function gridR(radius, floor) {
    const key = `r${radius}|${floor}|${openDoors(floor).length}`;
    if (!grids.has(key)) grids.set(key, createGrid(solidsFor(floor, openDoors(floor)), radius, { cell: C.nav.cell }));
    return grids.get(key);
  }
  const sameFloor = () => bodies[GHOST].present && bodies[PLAYER].present && bodies[GHOST].floor === bodies[PLAYER].floor;
  const avoidOther = (kind) => {
    if (kind === CAT) return [];
    const o = bodies[other(kind)];
    return o.present && o.floor === bodies[kind].floor ? [{ x: o.x, z: o.z, r: o.radius + 0.05 }] : [];
  };

  // ---- scripted jobs (one queue per actor)
  function plan(kind, to, { avoid = avoidOther(kind) } = {}) {
    const b = bodies[kind];
    const g = grid(kind, b.floor);
    return g.path([b.x, b.z], to, { avoid }) || g.path([b.x, b.z], to) || [to];
  }
  const walk = (kind, pts, opts = {}) => jobs[kind].push({ type: 'walk', pts, i: 0, speed: opts.speed ?? (kind === PLAYER ? C.player.scripted : kind === CAT ? C.cat.trot : C.ghost.glide), face: opts.face ?? true, delay: opts.delay ?? 0 });
  const walkTo = (kind, to, opts = {}) => walk(kind, plan(kind, to, opts), opts);
  const push = (kind, to, ms, delay = 0) => jobs[kind].push({ type: 'push', to, dur: ms / 1000, t: 0, from: null, delay });
  const call = (kind, fn) => jobs[kind].push({ type: 'call', fn });
  const wait = (kind, ms) => jobs[kind].push({ type: 'wait', delay: ms });
  const awaitJobs = (event, actors, min = 0) => { pending = { state, event, actors, min: min / 1000, t: 0 }; };
  const idle = (kind) => jobs[kind].length === 0;

  function advance(b, j, dt) {
    if (j.delay > 0) {
      const d = instant() ? j.delay : Math.min(j.delay, dt * 1000);
      j.delay -= d;
      if (j.delay > 0) return 0;
      dt = Math.max(0, dt - d / 1000);
    }
    if (j.type === 'wait') { j.finished = true; return dt; }
    if (j.type === 'call') { j.fn(); j.finished = true; return dt; }
    if (j.type === 'push') {
      if (!j.from) j.from = [b.x, b.z];
      j.t = instant() ? j.dur : j.t + dt;
      const k = Math.min(1, j.dur ? j.t / j.dur : 1);
      const e = 1 - (1 - k) ** 3;
      const px = b.x, pz = b.z;
      b.x = j.from[0] + (j.to[0] - j.from[0]) * e;
      b.z = j.from[1] + (j.to[1] - j.from[1]) * e;
      b.speed = dt > 0 ? Math.hypot(b.x - px, b.z - pz) / dt : 0;
      if (k >= 1) j.finished = true;
      return 0;
    }
    // walk
    let budget = instant() ? Infinity : j.speed * dt;
    let moved = 0;
    while (j.i < j.pts.length && budget > 0) {
      const [tx, tz] = j.pts[j.i];
      const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
      if (d > 1e-6 && j.face) b.yaw = Math.atan2(dx, dz);
      if (d <= budget) { b.x = tx; b.z = tz; budget -= d; moved += d; j.i++; } else { b.x += (dx / d) * budget; b.z += (dz / d) * budget; moved += budget; budget = 0; }
    }
    b.speed = dt > 0 && Number.isFinite(moved) ? moved / dt : 0;
    if (j.i >= j.pts.length) { j.finished = true; return instant() ? dt : Math.max(0, budget / j.speed); }
    return 0;
  }
  function runJobs(dt) {
    for (const kind of ACTORS) {
      const q = jobs[kind];
      const b = bodies[kind];
      if (!q.length) continue;
      let left = dt, guard = 0;
      while (q.length && guard++ < 50) {
        left = advance(b, q[0], left);
        if (q[0].finished) q.shift(); else break;
      }
      if (!q.length) b.speed = 0;
    }
  }

  // ---- story choreography: where actors go in each beat
  // the black cat is already sitting on each floor when you arrive; it never blocks anyone
  function placeCat(floor) {
    jobs[CAT] = [];
    const [x, z] = ctx.cat?.[floor] ? SPOTS.catSpot[floor] : SPOTS.catSit[floor];
    Object.assign(bodies[CAT], { floor, x, z, yaw: YAW_CAMERA, present: true, speed: 0 });
    catLed = { ...ctx.cat };
  }
  function resetAll() {
    for (const k of ACTORS) { jobs[k] = []; Object.assign(bodies[k], { vx: 0, vz: 0, speed: 0 }); }
    Object.assign(bodies[PLAYER], { floor: 3, x: SPOTS.start3[0], z: SPOTS.start3[1], yaw: YAW_DOOR, present: true });
    Object.assign(bodies[GHOST], { floor: 3, x: SPOTS.ghostOutside3[0], z: SPOTS.ghostOutside3[1], yaw: YAW_CAMERA, present: false });
    path = null; pending = null; outbox = []; focus = null; lastView = null; intercepted = false;
    grids.clear();
    placeCat(3);
    hidden = null;
    Object.assign(flash, { on: false, charge: 1 });
    noises = []; aiEvents = []; stride = 0; seenBatteries = 0; seenMimic = 0;
    ghosts?.reset();
  }
  // R2.4: one tile behind the player, or the nearest free spot around that if furniture is in the way.
  function behindSpot() {
    const p = bodies[PLAYER];
    const g = grid(GHOST, p.floor);
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI]) {
      const bx = -(fx * Math.cos(a) - fz * Math.sin(a)), bz = -(fx * Math.sin(a) + fz * Math.cos(a));
      const x = p.x + bx * C.tile, z = p.z + bz * C.tile;
      if (z > 0.3 && g.walkable(x, z)) return [x, z];
    }
    return g.nearest(p.x - fx * C.tile, p.z - fz * C.tile, [{ x: p.x, z: p.z, r: p.radius + 0.2 }]) || [p.x, p.z + C.tile];
  }
  const ghostDoorSpot = (kind) => (kind === GHOST ? SPOTS.ghostDoor3 : [clamp(bodies[kind].x, D3.x0 + 0.4, D3.x1 - 0.4), SPOTS.doorFront3[1]]);

  const enter = {
    locked: resetAll,
    scare() {
      const p = bodies[PLAYER], g = bodies[GHOST];
      Object.assign(g, { floor: 3, present: true });
      [g.x, g.z] = behindSpot();
      g.yaw = faceYaw(g, p);
    },
    ghost(prev) { if (prev === 'scare') bodies[PLAYER].yaw = faceYaw(bodies[PLAYER], bodies[GHOST]); },
    trying() {
      const k = ctx.tenant;
      walkTo(k, ghostDoorSpot(k));
      call(k, () => { bodies[k].yaw = YAW_DOOR; });
      awaitJobs('TRY_BUMP', [k]);
    },
    tryBumped() {
      const k = ctx.blocked ?? ctx.tenant, b = bodies[k];
      const to = grid(k, b.floor).nearest(b.x, 1.75, avoidOther(k)) || [b.x, 1.75];
      push(k, to, T.tryBounce);
      call(k, () => { b.yaw = faceYaw(b, bodies[other(k)]); });
    },
    swapping() { for (const k of [PLAYER, GHOST]) bodies[k].yaw = YAW_DOOR; },
    escaping() {
      const k = ctx.tenant;
      walkTo(k, ghostDoorSpot(k));
      call(k, () => { bodies[k].yaw = YAW_DOOR; });
      awaitJobs('BUMP', [k]);
    },
    bumped() {
      const k = ctx.blocked ?? ctx.tenant, l = other(k);
      const back = grid(k, 3).nearest(SPOTS.ghostBack3[0], SPOTS.ghostBack3[1], avoidOther(k)) || SPOTS.ghostBack3;
      push(k, back, T.bounce);
      // the LANDLORD heads for the open door, and stops on the spot clause 3 is about to open
      walk(l, plan(l, SPOTS.hole, { avoid: [{ x: back[0], z: back[1], r: bodies[k].radius + 0.05 }] }), { delay: 200 });
      call(l, () => { bodies[l].yaw = YAW_DOOR; });
      awaitJobs('BUMP_DONE', [k, l], T.bounce);
    },
    revenge() {
      const p = bodies[PLAYER];
      if (Math.hypot(p.x - SPOTS.hole[0], p.z - SPOTS.hole[1]) > 0.15) walk(PLAYER, [SPOTS.hole], { speed: 4 });
      call(PLAYER, () => { p.yaw = YAW_CAMERA; });
    },
    landing() {
      Object.assign(bodies[PLAYER], { floor: 2, x: SPOTS.land2[0], z: SPOTS.land2[1], yaw: YAW_CAMERA, present: true });
      Object.assign(bodies[GHOST], { floor: 2, x: SPOTS.guard2[0], z: SPOTS.guard2[1], yaw: YAW_CAMERA, present: true });
      lastView = null;
      placeCat(2);
    },
    walking() {
      intercepted = false;
      walkTo(PLAYER, SPOTS.doorFront2, { avoid: [] });
    },
    stopped() {
      const p = bodies[PLAYER], g = bodies[GHOST];
      const d = Math.max(1e-3, dist(p, g));
      const to = grid(PLAYER, 2).nearest(p.x + ((p.x - g.x) / d) * 1.3, p.z + ((p.z - g.z) / d) * 1.3) || [p.x, p.z];
      push(PLAYER, to, T.stop2);
      call(PLAYER, () => { p.yaw = faceYaw(p, g); });
      walkTo(GHOST, SPOTS.guard2, { avoid: [{ x: to[0], z: to[1], r: p.radius + 0.05 }], speed: C.ghost.drift, face: false });
      call(GHOST, () => { g.yaw = faceYaw(g, p); });
    },
    sneaking() {
      // blind now, the ghost drifts away from the door towards a spot away from you
      const p = bodies[PLAYER];
      const spot = SPOTS.wander2.find(([x, z]) => Math.hypot(x - p.x, z - p.z) > 1.6) || SPOTS.wander2[0];
      walk(GHOST, plan(GHOST, spot), { delay: 300, speed: C.ghost.drift });
    },
    creeping() {
      walkTo(PLAYER, SPOTS.exit2, { speed: C.player.sneak * 1.4 });
      awaitJobs('EXIT', [PLAYER]);
    },
    relit() {
      const p = bodies[PLAYER];
      jobs[PLAYER] = [];
      walk(PLAYER, [[clamp(p.x, D2.x0 + 0.35, D2.x1 - 0.35), SPOTS.out2[1]]], { speed: 2.2 });
      walk(GHOST, [SPOTS.ghostDash2], { delay: 400, speed: 4.5 });
      call(GHOST, () => { bodies[GHOST].yaw = YAW_CAMERA; });
    },
    toDesk() {
      const p = bodies[PLAYER];
      if (Math.hypot(p.x - SPOTS.deskFront1[0], p.z - SPOTS.deskFront1[1]) > 0.1) walkTo(PLAYER, SPOTS.deskFront1);
      call(PLAYER, () => { p.yaw = YAW_DESK; });
      awaitJobs('AT_DESK', [PLAYER]);
    },
    signing() { bodies[PLAYER].yaw = YAW_DESK; },
    leaving() {
      walkTo(PLAYER, SPOTS.frontDoor1, { delay: 200 });
      walk(PLAYER, [SPOTS.out1]);
      awaitJobs('LEAVE_DONE', [PLAYER]);
    },
    outro() {
      jobs[PLAYER] = [];
      bodies[PLAYER].present = false;
      Object.assign(bodies[GHOST], { floor: 3, x: SPOTS.outroGhost3[0], z: SPOTS.outroGhost3[1], yaw: YAW_CAMERA, present: true });
    },
  };
  // A call() job that queues more jobs runs them before the rest of the queue.
  const nestedCall = (kind, fn) => () => {
    const rest = jobs[kind].splice(1);
    fn();
    jobs[kind].push(...rest);
  };
  // V5 4F Ballroom: you come in through the double doors; leaving walks you back out through them
  enter.ball = () => {
    resetAll();
    Object.assign(bodies[PLAYER], { floor: 4, x: SPOTS.start4[0], z: SPOTS.start4[1], yaw: 0, present: true });
    Object.assign(bodies[GHOST], { floor: 4, present: false });
    placeCat(4);
    dance = { tile: -1, t: 0, sent: false };
  };
  enter.ballExit = () => {
    walkTo(PLAYER, [SPOTS.start4[0], 0.45]);
    call(PLAYER, () => { bodies[PLAYER].yaw = YAW_DOOR; });
    walk(PLAYER, [SPOTS.out4]);
    awaitJobs('BALL_DONE', [PLAYER]);
  };
  // V5.4b: down through the lobby hatch into the B1 Archive; the true ending at the boiler
  enter.toArchive = () => {
    walkTo(PLAYER, SPOTS.hatch1);
    call(PLAYER, () => { bodies[PLAYER].yaw = YAW_DOOR; });
  };
  enter.archive = () => {
    for (const k of ACTORS) jobs[k] = [];
    path = null; hidden = null;
    Object.assign(bodies[PLAYER], { floor: 0, x: SPOTS.start0[0], z: SPOTS.start0[1], yaw: 0, present: true });
    // the ghost is already down here, waiting by the fire
    Object.assign(bodies[GHOST], { floor: 0, x: SPOTS.ghost0[0], z: SPOTS.ghost0[1], present: true });
    bodies[GHOST].yaw = faceYaw(bodies[GHOST], bodies[PLAYER]);
    placeCat(0);
  };
  enter.toLobby = () => { walkTo(PLAYER, SPOTS.start0); };
  enter.desk = (prev) => {
    if (prev !== 'toLobby') return;
    for (const k of ACTORS) jobs[k] = [];
    Object.assign(bodies[PLAYER], { floor: 1, x: SPOTS.hatch1[0], z: SPOTS.hatch1[1], yaw: 0, present: true });
    Object.assign(bodies[GHOST], { floor: 0, present: false });
    placeCat(1);
  };
  enter.toBoiler = () => {
    walkTo(PLAYER, SPOTS.boiler0);
    call(PLAYER, () => { bodies[PLAYER].yaw = YAW_DOOR; });
    awaitJobs('AT_BOILER', [PLAYER]);
  };
  enter.burning = () => { bodies[GHOST].yaw = faceYaw(bodies[GHOST], bodies[PLAYER]); };
  enter.trueOutro = () => {
    for (const k of ACTORS) jobs[k] = [];
    bodies[PLAYER].present = false;
    bodies[GHOST].present = false;
  };
  // the dance floor: report a tile once you have settled on it (passing over a corner does not count)
  let dance = { tile: -1, t: 0, sent: false };
  function danceFloor(dt) {
    const p = bodies[PLAYER];
    if (state !== 'ball' || p.floor !== 4) return;
    const t = tileAt(p.x, p.z);
    if (t !== dance.tile) { dance = { tile: t, t: 0, sent: false }; return; }
    dance.t += dt;
    if (t >= 0 && !dance.sent && dance.t >= 0.22) { dance.sent = true; queue('STEP', { tile: t }); }
  }
  // Lobby: down the stairs, in through the stair door, then a planned path to the desk.
  enter.lobby = () => {
    const p = bodies[PLAYER];
    Object.assign(p, { floor: 1, x: SPOTS.stair1[0], z: SPOTS.stair1[1], yaw: 0, present: true });
    Object.assign(bodies[GHOST], { present: false });
    jobs[GHOST] = [];
    placeCat(1);
    walk(PLAYER, [SPOTS.stairIn1]);
    call(PLAYER, nestedCall(PLAYER, () => walk(PLAYER, plan(PLAYER, SPOTS.deskFront1))));
    call(PLAYER, () => { p.yaw = YAW_DESK; });
    awaitJobs('ARRIVE_DONE', [PLAYER]);
  };

  function onState(info) {
    const prev = state;
    state = info.state;
    ctx = info.ctx;
    ghosts.calm = forcedCalm || ctx.mode === 'story'; // Story mode: no extra ghosts
    if (info.event === 'REPLAY' || state === 'locked') { resetAll(); if (state === 'ball') enter.ball(); return; }
    if (state === prev) return;
    // sent back to a checkpoint: clear the floor (ghosts, hiding, paths) and replay the arrival
    if (info.event === 'RESPAWN') {
      for (const k of ACTORS) { jobs[k] = []; Object.assign(bodies[k], { vx: 0, vz: 0, speed: 0 }); }
      path = null; pending = null; focus = null; hidden = null; lastView = null; intercepted = false;
      noises = []; flash.on = false;
      ghosts.reset();
    }
    if (pending && pending.state !== state) pending = null;
    if (!FREE.has(state)) { path = null; bodies[PLAYER].vx = bodies[PLAYER].vz = 0; unhide(); } // story beats bring you out of hiding first
    enter[state]?.(info.prev);
    // zones count only when entered after this point
    const p = bodies[PLAYER];
    zoneWas = { door: inRect(ZONES.door3, p.x, p.z), guard: sameFloor() && dist(p, bodies[GHOST]) < GUARD_RADIUS, exit: inRect(ZONES.exit2, p.x, p.z) };
  }
  // ---- R15.2 hiding: crouch into furniture; any story beat, E, Esc or the button brings you out where you went in
  function hide(id) {
    ctx = machine.ctx;
    const spot = HIDES[id], o = OBJECT_BY_ID[spot?.object], p = bodies[PLAYER];
    if (!spot || !canControl() || p.floor !== spot.floor || !inRange(o)) return false;
    hidden = { id, spot, back: [p.x, p.z] };
    path = null; p.vx = p.vz = 0;
    walk(PLAYER, [spot.at], { speed: 3 });
    noises.push({ x: p.x, z: p.z, radius: o.noise ?? 1, kind: 'hide' });
    aiEvents.push({ kind: 'hide', type: id });
    return true;
  }
  function unhide() {
    if (!hidden) return false;
    const p = bodies[PLAYER];
    jobs[PLAYER] = [];
    [p.x, p.z] = hidden.back;
    hidden = null;
    aiEvents.push({ kind: 'unhide' });
    return true;
  }
  // ---- R15.1 flashlight
  function toggleFlash() {
    ctx = machine.ctx;
    if (!ctx.items.includes('flashlight') || !FREE.has(state) && state !== 'sneaking') return false;
    if (!flash.on && flash.charge <= 0) { aiEvents.push({ kind: 'dead' }); return false; }
    flash.on = !flash.on;
    const p = bodies[PLAYER];
    noises.push({ x: p.x, z: p.z, radius: C.noise.click, kind: 'click' });
    aiEvents.push({ kind: flash.on ? 'flashOn' : 'flashOff' });
    return true;
  }

  // ---- ghosts (R13): the world gives them senses and a few actions
  const lightOf = (floor) => (floor === 2 ? (ctx.lights === 'ON' ? 1 : 0.1) : floor === 3 && state === 'scare' ? 0.1 : 1);
  const api = {
    player: bodies[PLAYER], rule: bodies[GHOST], flash,
    solids, grid: gridR,
    free: (r, x, z) => resolve(x, z, r, solids(bodies[PLAYER].floor)),
    hidden: () => Boolean(hidden),
    hideSpot: () => (hidden ? { exit: hidden.back } : null),
    ruleIdle: () => idle(GHOST),
    env: (floor) => ({ light: lightOf(floor), hidden: Boolean(hidden), playerSpeed: bodies[PLAYER].speed, flash, solids: solids(floor), noises }),
    note: (id) => queue('NOTE', { id }),
    emit: (kind, g) => aiEvents.push({ kind, type: g.def.type }),
    // a touch pushes you a tile away, the screen chills, the notebook remembers; in Hunt mode a candle goes out
    touch(g) {
      const p = bodies[PLAYER];
      if (!FREE.has(state) || hidden) return;
      const dx = p.x - g.body.x, dz = p.z - g.body.z, d = Math.hypot(dx, dz) || 1;
      const to = grid(PLAYER, p.floor).nearest(p.x + (dx / d) * C.tile, p.z + (dz / d) * C.tile) || [p.x, p.z];
      path = null;
      jobs[PLAYER] = [];
      push(PLAYER, to, 320);
      aiEvents.push({ kind: 'touch', type: g.def.type });
      queue('NOTE', { id: `${g.def.type}Touch` });
      queue('HURT', { by: g.def.type });
    },
  };
  const ghosts = createGhosts(api);

  machine.subscribe(onState);
  resetAll();

  // ---- free movement
  const canControl = () => FREE.has(state) && !hold && !hidden && idle(PLAYER) && bodies[PLAYER].present;
  function control(dt) {
    const p = bodies[PLAYER];
    let wish = null;
    const sneaking = Boolean(input?.sneak?.());
    p.sneak = sneaking;
    let speed = sneaking ? C.player.sneak : C.player.walk;
    const d = input?.dir?.() ?? { x: 0, y: 0 };
    if (d.x || d.y) {
      path = null;
      const l = Math.hypot(d.x, d.y), sx = d.x / l, sy = d.y / l;
      // screen right is (sin a, -cos a) and screen up is -(cos a, sin a) for a camera at angle a around the room
      const a = getViewYaw(), sa = Math.sin(a), ca = Math.cos(a);
      wish = [sx * sa - sy * ca, -sx * ca - sy * sa];
    } else if (path) {
      const [tx, tz] = path.pts[path.i];
      const dx = tx - p.x, dz = tz - p.z, dd = Math.hypot(dx, dz);
      const last = path.i === path.pts.length - 1;
      if (dd < (last ? 0.05 : 0.15)) {
        path.i++;
        if (path.i >= path.pts.length) { const id = path.interact; path = null; if (id) tryInteract(id); }
      } else {
        wish = [dx / dd, dz / dd];
        if (last) speed = Math.min(speed, 0.5 + dd * 5);
      }
    }
    const tvx = wish ? wish[0] * speed : 0, tvz = wish ? wish[1] * speed : 0;
    const ax = tvx - p.vx, az = tvz - p.vz, al = Math.hypot(ax, az);
    const step = (wish ? C.player.accel : C.player.decel) * dt;
    if (al <= step) { p.vx = tvx; p.vz = tvz; } else { p.vx += (ax / al) * step; p.vz += (az / al) * step; }
    if (Math.hypot(p.vx, p.vz) < 1e-3) { p.vx = p.vz = 0; p.speed = 0; return; }
    const circles = sameFloor() ? [{ x: bodies[GHOST].x, z: bodies[GHOST].z, r: bodies[GHOST].radius }] : [];
    const [nx, nz] = resolve(p.x + p.vx * dt, p.z + p.vz * dt, p.radius, solids(p.floor), circles);
    const mx = nx - p.x, mz = nz - p.z, moved = Math.hypot(mx, mz);
    p.x = nx; p.z = nz;
    p.speed = moved / dt;
    // R15.3/15.4: footsteps carry; sneaking keeps them quiet
    stride += moved;
    if (stride >= C.noise.stride) {
      stride = 0;
      noises.push({ x: p.x, z: p.z, radius: sneaking ? C.noise.sneakStep : C.noise.step, kind: 'step' });
      aiEvents.push({ kind: 'step', sneak: sneaking });
    }
    // keep only the velocity that actually happened (sliding along walls)
    p.vx = mx / dt; p.vz = mz / dt;
    if (moved > 1e-4 && wish) p.yaw = Math.atan2(wish[0], wish[1]);
    if (path) {
      path.still = moved < 0.002 ? path.still + dt : 0;
      if (path.still > 0.5) {
        // stuck against a corner: if the thing you clicked is already within reach, look at it anyway
        const o = path.interact ? OBJECT_BY_ID[path.interact] : null;
        path = null; // failed path: stop safely
        if (o && available(o) && inRange(o)) tryInteract(o.id);
      }
    }
  }

  // ---- interaction
  const followed = (o) => (o.follows === 'cat' ? bodies[CAT] : o.follows === 'mimic' ? ghosts.byType('mimic').body : null);
  const rectOf = (o) => {
    const k = followed(o);
    if (!k) return o.rect;
    return [k.x - 0.28, k.z - 0.28, k.x + 0.28, k.z + 0.28];
  };
  const available = (o) => {
    if (isHidden(o, ctx, state)) return false;
    if (o.follows === 'cat') return bodies[CAT].present && bodies[CAT].floor === o.floor;
    if (o.follows === 'mimic') { const m = ghosts.byType('mimic'); return m.body.present && m.body.opacity > 0.5 && m.floor === bodies[PLAYER].floor; }
    return true;
  };
  const visibleObjects = (floor) => objectsOn(floor).filter(available);
  const inRange = (o, p = bodies[PLAYER]) => rectDist(rectOf(o), p.x, p.z) <= o.range;
  function updateFocus() {
    const p = bodies[PLAYER];
    if (hidden && FREE.has(state) && !hold && idle(PLAYER)) {
      focus = { id: 'leaveHide', name: 'Leave hiding', floor: p.floor, rect: [p.x - 0.2, p.z - 0.2, p.x + 0.2, p.z + 0.2], y: [0, 1.0], leave: true };
      return;
    }
    if (!canControl()) { focus = null; return; }
    let best = null;
    for (const o of visibleObjects(p.floor)) {
      if (!inRange(o)) continue;
      const d = rectDist(rectOf(o), p.x, p.z);
      if (!best || (o.priority ?? 1) > (best.o.priority ?? 1) || ((o.priority ?? 1) === (best.o.priority ?? 1) && d < best.d)) best = { o, d };
    }
    focus = best?.o ?? null;
  }
  function tryInteract(id) {
    ctx = machine.ctx;
    const o = OBJECT_BY_ID[id];
    if (!o || !FREE.has(state) || hold || o.floor !== bodies[PLAYER].floor || !available(o) || !inRange(o)) return false;
    if (o.noise) { const [x0, z0, x1, z1] = rectOf(o); noises.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, radius: o.noise, kind: o.id }); }
    onInteract(id);
    return true;
  }

  // ---- triggers and the ghost's view
  function zones() {
    const p = bodies[PLAYER], g = bodies[GHOST];
    if (!canControl()) return;
    const door = inRect(ZONES.door3, p.x, p.z);
    const guard = sameFloor() && dist(p, g) < GUARD_RADIUS;
    const exit = inRect(ZONES.exit2, p.x, p.z);
    if (state === 'ghost' && door && !zoneWas.door && blocksActor(ctx, PLAYER)) { path = null; queue('TRY'); }
    if (state === 'lit' && guard && !zoneWas.guard) { path = null; queue('WALK'); }
    if (state === 'dark' && exit && !zoneWas.exit) { path = null; queue('EXIT'); }
    zoneWas = { door, guard, exit };
  }
  function updateView() {
    const p = bodies[PLAYER], g = bodies[GHOST];
    if (p.floor !== 2 || !sameFloor()) return;
    // hiding counts as a blocked line of sight for the sight rule
    const v = { dist: Math.round(dist(p, g) * 100) / 100, clear: !hidden && lineOfSight([g.x, g.z], [p.x, p.z], solids(2)) };
    if (!lastView || lastView.clear !== v.clear || Math.abs(lastView.dist - v.dist) >= 0.25) { lastView = v; queue('SEEN', v); }
  }
  function walkingBeat() {
    if (state !== 'walking' || intercepted || pending) return;
    const p = bodies[PLAYER], g = bodies[GHOST];
    if (ghostSees(ctx) && dist(p, g) <= 1.25) {
      // the ghost steps into your path
      intercepted = true;
      jobs[PLAYER] = [];
      p.speed = 0;
      const d = Math.max(1e-3, dist(p, g));
      push(GHOST, [g.x + ((p.x - g.x) / d) * 0.45, g.z + ((p.z - g.z) / d) * 0.45], 260);
      g.yaw = faceYaw(g, p);
      awaitJobs('WALK_STOP', [GHOST]);
    } else if (idle(PLAYER)) {
      awaitJobs('WALK_STOP', [PLAYER]);
    }
  }
  // when the machine records that the cat should lead you, it trots to its spot and waits there
  function catBeat() {
    const k = bodies[CAT], p = bodies[PLAYER];
    if (!k.present) return;
    const f = k.floor;
    if (ctx.cat[f] && !catLed[f]) {
      catLed = { ...ctx.cat };
      walk(CAT, plan(CAT, SPOTS.catSpot[f]));
      call(CAT, () => { k.yaw = faceYaw(k, p); });
    }
    if (idle(CAT) && p.floor === f && dist(k, p) < 2.5 && state !== 'dark') k.yaw = faceYaw(k, p);
  }
  function ghostAttention() {
    const p = bodies[PLAYER], g = bodies[GHOST];
    if (!sameFloor() || !idle(GHOST) || state === 'dark' || state === 'sneaking') return;
    if (FREE.has(state)) g.yaw = faceYaw(g, p);
  }

  function step(dtMs) {
    if (paused) return;
    ctx = machine.ctx; // silent events (inspections, clues) change ctx without a state change
    const dt = Math.min(50, Math.max(0, dtMs)) / 1000;
    if (canControl()) control(dt); else if (idle(PLAYER)) bodies[PLAYER].speed = 0;
    runJobs(dt);
    walkingBeat();
    danceFloor(dt);
    catBeat();
    ghostAttention();
    updateFocus();
    updateView();
    zones();
    // flashlight battery, spare batteries, the Mimic being inspected
    if (flash.on) {
      flash.charge = Math.max(0, flash.charge - dt / C.flash.capacity);
      if (flash.charge <= 0) { flash.on = false; aiEvents.push({ kind: 'dead' }); }
    }
    if (ctx.batteries > seenBatteries) { seenBatteries = ctx.batteries; flash.charge = 1; aiEvents.push({ kind: 'recharged' }); }
    if ((ctx.inspected.mimic313 ?? 0) > seenMimic) { seenMimic = ctx.inspected.mimic313; ghosts.inspected('mimic'); }
    if (!PREGAME.has(state)) ghosts.update(dt, state);
    noises = [];
    if (pending && pending.state === state) {
      pending.t += dt;
      if (pending.actors.every(idle) && (instant() || pending.t >= pending.min)) { queue(pending.event); pending = null; }
    }
    const out = outbox;
    outbox = [];
    for (const [e, p] of out) machine.send(e, p);
  }

  return {
    bodies,
    step,
    get focus() { return focus; },
    get moving() { return Boolean(path) || bodies[PLAYER].speed > 0.05; },
    get path() { return path ? path.pts.slice(path.i) : null; },
    set onInteract(fn) { onInteract = fn; },
    setHold(v) { hold = Boolean(v); if (hold) { path = null; bodies[PLAYER].vx = bodies[PLAYER].vz = 0; } },
    pause() { paused = true; },
    resume() { paused = false; },
    // Click or tap: walk to a point, or to an object and inspect it on arrival.
    clickAt(x, z, id = null) {
      ctx = machine.ctx;
      if (!canControl()) return false;
      const p = bodies[PLAYER];
      const o = id ? OBJECT_BY_ID[id] : null;
      if (o && o.floor === p.floor && available(o)) {
        if (inRange(o)) return tryInteract(o.id);
        const r = rectOf(o);
        const g = grid(PLAYER, p.floor), avoid = avoidOther(PLAYER);
        let goal = g.nearest(clamp(p.x, r[0], r[2]), clamp(p.z, r[1], r[3]), avoid);
        // behind furniture (the 213 mirror over the tub): walk to the closest spot that is within reach instead
        if (!goal || rectDist(r, goal[0], goal[1]) > o.range) goal = g.nearest(p.x, p.z, avoid, (x, z) => rectDist(r, x, z) <= o.range - 0.05) ?? goal;
        if (!goal) return false;
        const pts = g.path([p.x, p.z], goal, { avoid });
        if (!pts) return false;
        path = { pts, i: 0, interact: o.id, still: 0 };
        return true;
      }
      const pts = grid(PLAYER, p.floor).path([p.x, p.z], [x, z], { avoid: avoidOther(PLAYER) });
      if (!pts) return false;
      path = { pts, i: 0, interact: null, still: 0 };
      return true;
    },
    interact() {
      if (hidden) return unhide();
      return focus ? tryInteract(focus.id) : false;
    },
    hide, unhide, toggleFlash,
    get hidden() { return hidden?.id ?? null; },
    get flash() { return flash; },
    get ghosts() { return ghosts.list; },
    get rulekeeper() { return ghosts.rulekeeper; },
    get tension() { return ghosts.tension(); },
    get calm() { return ghosts.calm; },
    set calm(v) { forcedCalm = Boolean(v); ghosts.calm = forcedCalm || machine.ctx.mode === 'story'; },
    takeEvents() { const e = aiEvents; aiEvents = []; return e; },
    solids, rectOf, visibleObjects,
  };
}
