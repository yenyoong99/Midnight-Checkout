// Ghosts (R13): the Rulekeeper plus one extra ghost per floor, each with its own senses, transition table and
// movement. Pure JS; the world hands in an `api` with positions, light, noise and a few actions.
// Extra ghosts never collide with anyone, never act during story beats, and every chase ends (R13.6).
import { createFsm } from './fsm.js';
import { sense, playerLooks, inBeam } from './senses.js';
import { D2 } from '../world/layout.js';

const EXIT2 = [(D2.x0 + D2.x1) / 2, 0.2];
const dist2 = (a, x, z) => Math.hypot(a.x - x, a.z - z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function glide(b, tx, tz, speed, dt, face = true) {
  const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
  if (d < 1e-4) return 0;
  const s = Math.min(d, speed * dt);
  b.x += (dx / d) * s; b.z += (dz / d) * s;
  if (face) b.yaw = Math.atan2(dx, dz);
  b.speed = dt > 0 ? s / dt : 0;
  return d - s;
}
// path-following walk that re-plans now and then (furniture-aware ghosts)
function walkTo(g, api, tx, tz, speed, dt) {
  const b = g.body;
  g.repath = (g.repath ?? 0) - dt;
  if (!g.path || g.repath <= 0 || Math.hypot((g.goal?.[0] ?? 99) - tx, (g.goal?.[1] ?? 99) - tz) > 0.4) {
    g.path = api.grid(g.def.radius, g.floor).path([b.x, b.z], [tx, tz]) || [[tx, tz]];
    g.goal = [tx, tz];
    g.repath = 0.6;
  }
  while (g.path.length && Math.hypot(g.path[0][0] - b.x, g.path[0][1] - b.z) < 0.05) g.path.shift();
  if (!g.path.length) { b.speed = 0; return 0; }
  glide(b, g.path[0][0], g.path[0][1], speed, dt);
  return Math.hypot(tx - b.x, tz - b.z);
}
const fade = (b, to, rate, dt) => { b.opacity += clamp(to - b.opacity, -rate * dt, rate * dt); };
const face = (b, p) => { b.yaw = Math.atan2(p.x - b.x, p.z - b.z); };

// ---------------------------------------------------------------- types
// Mimic (313): your double. It copies your steps mirrored and late, has no shadow, no badge, and white eyes in a beam.
const MIMIC = {
  type: 'mimic', floor: 3, radius: 0.28, activeIn: new Set(['ghost']),
  profile: { sight: 0, hearing: 0, motion: 0 },
  table: {
    IDLE: { spawn: 'OBSERVE' },
    OBSERVE: { lit: 'DETECT', touched: 'DISAPPEAR', inspected: 'DISAPPEAR' },
    DETECT: { unlit: 'OBSERVE', touched: 'DISAPPEAR', inspected: 'DISAPPEAR' },
    DISAPPEAR: { gone: 'IDLE' },
  },
  init: (g) => { g.data = { shown: 0, trail: [] }; },
  update(g, dt, api) {
    const b = g.body, p = api.player, d = g.data, st = g.fsm.state;
    d.trail.push([p.x, p.z, p.yaw]);
    if (d.trail.length > 30) d.trail.shift(); // about half a second behind you
    const [lx, lz, lyaw] = d.trail[0];
    const mx = 6.1 - lx, mz = lz; // mirrored across the room's middle (x = 3.05)
    if (st === 'IDLE') {
      b.present = false;
      if (d.shown < 3 && g.fsm.time > (d.shown ? 10 : 5)) {
        [b.x, b.z] = api.free(g.def.radius, mx, mz);
        b.opacity = 0; b.present = true; d.shown++;
        g.fsm.fire('spawn');
        api.emit('appear', g);
        api.note('mimic');
      }
      return;
    }
    if (st === 'DISAPPEAR') {
      fade(b, 0, 2.5, dt);
      if (b.opacity <= 0.01) { b.present = false; g.fsm.fire('gone'); }
      return;
    }
    fade(b, 0.96, 2, dt);
    const [tx, tz] = api.free(g.def.radius, mx, mz);
    glide(b, tx, tz, 3, dt, false);
    b.yaw = -lyaw; // a mirror image turns the other way
    const lit = inBeam(api.flash, p, b.x, b.z, api.solids(g.floor));
    b.eyes = lit ? 1 : 0;
    if (lit && g.fsm.fire('lit')) { api.emit('giggle', g); api.note('mimicEyes'); }
    if (!lit && st === 'DETECT') g.fsm.fire('unlit');
    if (dist2(b, p.x, p.z) < 0.75) { g.fsm.fire('touched'); api.note('mimicFound'); api.emit('vanish', g); }
  },
  inspected(g, api) { if (g.fsm.fire('inspected')) api.emit('vanish', g); },
};

// Floater (213): a sheet ghost on a loop through walls and over your head. It feels movement, dives, and fears light.
const FLOATER = {
  type: 'floater', floor: 2, radius: 0.4, activeIn: new Set(['lit', 'dark']),
  profile: { motion: 2.4, motionMin: 1.4, throughWalls: true, hearing: 0 },
  table: {
    IDLE: { enter: 'PATROL' },
    PATROL: { felt: 'DETECT', lit: 'DISAPPEAR' },
    DETECT: { dive: 'CHASE', lost: 'PATROL', lit: 'DISAPPEAR' },
    CHASE: { reach: 'ATTACK', timeout: 'SEARCH', lost: 'SEARCH', lit: 'DISAPPEAR' },
    ATTACK: { done: 'SEARCH' },
    SEARCH: { felt: 'DETECT', timeout: 'PATROL', lit: 'DISAPPEAR' },
    DISAPPEAR: { back: 'PATROL' },
  },
  init: (g) => { g.data = { phase: 0 }; Object.assign(g.body, { x: -1, z: 4, y: 1.8 }); },
  update(g, dt, api, s) {
    const b = g.body, p = api.player, d = g.data, st = g.fsm.state;
    const loop = () => {
      d.phase += dt * 0.32;
      return [3.4 + 4.3 * Math.cos(d.phase), 3.4 + 3.7 * Math.sin(d.phase), 1.75 + 0.5 * Math.sin(d.phase * 2.3)];
    };
    if (st === 'IDLE') { b.present = true; b.opacity = 0; g.fsm.fire('enter'); api.note('floater'); return; }
    if (st === 'DISAPPEAR') {
      b.y += dt * 2.2;
      fade(b, 0, 1.6, dt);
      if (g.fsm.time > 7) { d.phase += 2.2; [b.x, b.z, b.y] = loop(); g.fsm.fire('back'); }
      return;
    }
    if (st !== 'ATTACK' && inBeam(api.flash, p, b.x, b.z, [])) { g.fsm.fire('lit'); api.emit('flee', g); api.note('floaterLight'); return; }
    // through walls it is fainter; upside down now and then
    const inWall = b.x < 0.1 || b.z < 0.1 || b.x > 6.9 || b.z > 6.9;
    fade(b, inWall ? 0.25 : 0.72, 1.5, dt);
    b.flip = st === 'PATROL' && Math.sin(d.phase * 0.5) > 0.85 ? 1 : 0;
    if (st === 'PATROL') {
      const [x, z, y] = loop();
      glide(b, x, z, 2.2, dt);
      b.y += (y - b.y) * Math.min(1, dt * 2);
      if (s.feels) { g.fsm.fire('felt'); api.emit('notice', g); }
    } else if (st === 'DETECT') {
      face(b, p);
      b.y += (1.3 - b.y) * Math.min(1, dt * 3); // a readable dip before the dive
      if (g.fsm.time > 0.6) g.fsm.fire(s.feels || s.dist < 2.6 ? 'dive' : 'lost');
      if (g.fsm.state === 'CHASE') api.emit('dive', g);
    } else if (st === 'CHASE') {
      glide(b, p.x, p.z, 2.3, dt);
      b.y += (0.95 - b.y) * Math.min(1, dt * 3);
      if (api.hidden()) g.fsm.fire('lost');
      else if (s.dist < 0.45) { g.fsm.fire('reach'); api.touch(g); }
      else if (g.fsm.time > 3) g.fsm.fire('timeout');
    } else if (st === 'ATTACK') {
      if (g.fsm.time > 0.4) g.fsm.fire('done');
    } else if (st === 'SEARCH') {
      b.y += (2.2 - b.y) * Math.min(1, dt * 1.5);
      glide(b, b.x + Math.cos(d.phase) * 0.3, b.z + Math.sin(d.phase) * 0.3, 0.6, dt);
      if (g.fsm.time > 1.2 && s.feels) g.fsm.fire('felt');
      else if (g.fsm.time > 3) g.fsm.fire('timeout');
    }
  },
};

// Watcher (lobby): stands at the far end of the room and comes closer only while you are not looking at it.
const SPAWNS1 = [[5.2, 0.55], [1.1, 0.55], [6.4, 4.8], [0.55, 6.4], [3.6, 6.5]];
const WATCHER = {
  type: 'watcher', floor: 1, radius: 0.34, activeIn: new Set(['desk']),
  profile: { sight: 9, needsLight: false, fov: Math.PI * 2, hearing: 1 },
  table: {
    IDLE: { spawn: 'OBSERVE', heard: 'INVESTIGATE' },
    OBSERVE: { close: 'DETECT', heard: 'INVESTIGATE', stared: 'DISAPPEAR', hidden: 'SEARCH' },
    INVESTIGATE: { arrived: 'OBSERVE', close: 'DETECT', stared: 'DISAPPEAR', hidden: 'SEARCH' },
    DETECT: { chase: 'CHASE', stared: 'DISAPPEAR', hidden: 'SEARCH' },
    CHASE: { reach: 'ATTACK', timeout: 'SEARCH', hidden: 'SEARCH', stared: 'DISAPPEAR' },
    ATTACK: { done: 'DISAPPEAR' },
    SEARCH: { found: 'DETECT', timeout: 'DISAPPEAR', stared: 'DISAPPEAR' },
    DISAPPEAR: { gone: 'IDLE' },
  },
  init: (g) => { g.data = { stare: 0, cooldown: 6, last: null, noise: null }; },
  update(g, dt, api, s) {
    const b = g.body, p = api.player, d = g.data, st = g.fsm.state;
    const solids = api.solids(g.floor);
    const spawnAt = () => {
      // far from you and outside the way you are facing; it fades in, it never pops up in front of you
      const spawns = g.def.spawns ?? SPAWNS1;
      const opts = spawns.filter(([x, z]) => !playerLooks(p, x, z, solids, 1.1)).sort((a, c) => dist2(p, c[0], c[1]) - dist2(p, a[0], a[1]));
      const [x, z] = opts[0] ?? spawns[0];
      Object.assign(b, { x, z, opacity: 0, present: true });
      face(b, p);
      d.stare = 0;
      api.note(g.def.type);
      api.emit('appear', g);
    };
    if (st === 'IDLE') {
      b.present = false;
      d.cooldown -= dt;
      if (s.hears) { d.noise = [s.hears.x, s.hears.z]; spawnAt(); g.fsm.fire('heard'); api.emit('investigate', g); return; }
      if (d.cooldown <= 0) { spawnAt(); g.fsm.fire('spawn'); }
      return;
    }
    if (st === 'DISAPPEAR') {
      b.speed = 0;
      fade(b, 0, 1.8, dt);
      if (b.opacity <= 0.01) { b.present = false; d.cooldown = 9; g.fsm.fire('gone'); }
      return;
    }
    fade(b, 0.95, 1.6, dt);
    const hidden = api.hidden();
    const looked = !hidden && playerLooks(p, b.x, b.z, solids, 0.6);
    const beam = inBeam(api.flash, p, b.x, b.z, solids);
    // a held look makes it go away (faster in the flashlight)
    d.stare = looked ? d.stare + dt * (beam ? 2.1 : 1) : Math.max(0, d.stare - dt * 0.5);
    if (d.stare >= 2.5) { g.fsm.fire('stared'); api.emit('vanish', g); api.note(`${g.def.type}Stare`); return; }
    if (s.sees) d.last = [p.x, p.z];
    if (hidden && ['OBSERVE', 'INVESTIGATE', 'DETECT', 'CHASE'].includes(st)) { d.last = api.hideSpot()?.exit ?? d.last; g.fsm.fire('hidden'); return; }
    if (st === 'OBSERVE') {
      face(b, p);
      if (!looked) walkTo(g, api, p.x, p.z, 0.7, dt); else b.speed = 0;
      if (s.dist < 3 && !looked) g.fsm.fire('close');
      else if (s.hears) { d.noise = [s.hears.x, s.hears.z]; g.fsm.fire('heard'); }
    } else if (st === 'INVESTIGATE') {
      const left = d.noise ? walkTo(g, api, d.noise[0], d.noise[1], 1.1, dt) : 0;
      if (left < 0.4) g.fsm.fire('arrived');
      else if (s.dist < 2.2 && !looked) g.fsm.fire('close');
    } else if (st === 'DETECT') {
      face(b, p);
      b.speed = 0;
      if (g.fsm.time > 0.6) { g.fsm.fire('chase'); api.emit('whisper', g); }
    } else if (st === 'CHASE') {
      if (!looked) walkTo(g, api, p.x, p.z, 1.55, dt); else { b.speed = 0; face(b, p); }
      if (s.dist < 0.6) { g.fsm.fire('reach'); api.touch(g); }
      else if (g.fsm.time > 8) g.fsm.fire('timeout');
    } else if (st === 'ATTACK') {
      if (g.fsm.time > 0.5) { g.fsm.fire('done'); api.emit('vanish', g); }
    } else if (st === 'SEARCH') {
      if (d.last) walkTo(g, api, d.last[0], d.last[1], 1.0, dt);
      if (!hidden && s.sees && g.fsm.time > 1) g.fsm.fire('found');
      else if (g.fsm.time > 4) { g.fsm.fire('timeout'); api.emit('vanish', g); }
    }
  },
};

// Rulekeeper: its AI state follows the story; it only acts on its own in the dark room, where it searches
// and follows footsteps, but keeps away from the exit so the way out is never blocked.
const STORY_AI = {
  scare: 'SCARE', ghost: 'OBSERVE', lit: 'OBSERVE', dark: 'SEARCH', outro: 'OBSERVE', done: 'OBSERVE',
  locked: 'DISAPPEAR', unlocking: 'DISAPPEAR', writing: 'DISAPPEAR', lobby: 'DISAPPEAR', desk: 'DISAPPEAR', toDesk: 'DISAPPEAR', signing: 'DISAPPEAR', leaving: 'DISAPPEAR',
};
const SEARCH2 = [[5.0, 3.2], [4.3, 4.9], [3.3, 2.9], [5.6, 4.9], [2.8, 4.3]].filter(([x, z]) => Math.hypot(x - EXIT2[0], z - EXIT2[1]) >= 1.8);
const RULE_STATES = ['IDLE', 'SCRIPTED_EVENT', 'SCARE', 'OBSERVE', 'SEARCH', 'INVESTIGATE', 'DISAPPEAR'];
const ruleTable = Object.fromEntries(RULE_STATES.map((s) => [s, Object.fromEntries(RULE_STATES.filter((t) => t !== 'IDLE').map((t) => [`story:${t}`, t]))]));
ruleTable.SEARCH.heard = 'INVESTIGATE';
ruleTable.INVESTIGATE.arrived = 'SEARCH';
const RULEKEEPER = {
  type: 'rulekeeper', floor: 0, radius: 0.42, story: true,
  profile: { sight: 8, needsLight: true, fov: Math.PI * 2, hearing: 1 },
  table: ruleTable,
  init: (g) => { g.data = { spot: 0, wait: 0, noise: null }; },
  update(g, dt, api, s) {
    if (!api.ruleIdle()) return; // a story walk is still running
    const b = api.rule, d = g.data, st = g.fsm.state;
    g.body = b;
    g.floor = b.floor;
    const near = dist2(b, api.player.x, api.player.z) < 1.0; // it does not walk into you
    if (st === 'SEARCH') {
      const [tx, tz] = SEARCH2[d.spot % SEARCH2.length];
      const left = Math.hypot(tx - b.x, tz - b.z);
      if (left > 0.08 && !near) walkTo(g, api, tx, tz, 0.8, dt);
      else if ((d.wait += dt) > 2.5) { d.wait = 0; d.spot++; }
      if (s.hears) {
        // walk towards the sound, but never closer than 1.2 to you, and never into the doorway
        let [nx, nz] = [s.hears.x, s.hears.z];
        const de = Math.hypot(nx - EXIT2[0], nz - EXIT2[1]);
        if (de < 1.8) { nx = EXIT2[0] + ((nx - EXIT2[0]) / (de || 1)) * 1.8; nz = Math.max(1.8, nz); }
        d.noise = [nx, nz];
        if (g.fsm.fire('heard')) api.emit('investigate', g);
      }
    } else if (st === 'INVESTIGATE') {
      const left = near ? 0 : walkTo(g, api, d.noise[0], d.noise[1], 1.1, dt);
      if (left < 0.3 || dist2(b, api.player.x, api.player.z) < 1.2 || g.fsm.time > 5) g.fsm.fire('arrived');
    }
  },
};

// V5 4F: the masked dancers of the 1987 ball move like the Watcher: only while you are not looking
const DANCER = { ...WATCHER, type: 'dancer', floor: 4, activeIn: new Set(['ball']), spawns: [[0.6, 3.2], [6.5, 3.6], [3.8, 6.6], [6.4, 1.6], [2.6, 6.6]] };
export const GHOST_TYPES = { mimic: MIMIC, floater: FLOATER, watcher: WATCHER, dancer: DANCER, rulekeeper: RULEKEEPER };

export function createGhosts(api) {
  const make = (def) => {
    // every ghost can be paused by a story beat and resumed afterwards
    const table = JSON.parse(JSON.stringify(def.table));
    if (!def.story) {
      for (const s of Object.keys(table)) table[s].pause = 'SCRIPTED_EVENT';
      table.SCRIPTED_EVENT = { resume: 'IDLE' };
      table.IDLE.pause = 'SCRIPTED_EVENT';
    }
    const g = { id: def.type, def, floor: def.floor, fsm: createFsm(table), body: { x: 0, z: 0, y: 0, yaw: 0, present: false, opacity: 0, speed: 0, flip: 0, eyes: 0 } };
    def.init(g);
    return g;
  };
  let list = [MIMIC, FLOATER, WATCHER, DANCER].map(make);
  let rule = make(RULEKEEPER);
  const extra = () => list;
  let calm = false; // story mode: the extra ghosts stay away (the Rulekeeper still follows the story)

  function update(dt, story) {
    // the Rulekeeper's AI state follows the story
    const want = STORY_AI[story] ?? 'SCRIPTED_EVENT';
    if (rule.fsm.state !== want && !(want === 'SEARCH' && rule.fsm.state === 'INVESTIGATE')) rule.fsm.fire(`story:${want}`);
    rule.fsm.tick(dt);
    if (story === 'dark') {
      const s = sense(RULEKEEPER.profile, api.rule, api.player, api.env(2));
      RULEKEEPER.update(rule, dt, api, s);
    }
    for (const g of list) {
      const active = !calm && g.def.activeIn.has(story) && api.player.floor === g.floor;
      if (!active) {
        if (g.fsm.state !== 'SCRIPTED_EVENT') { g.fsm.fire('pause'); g.body.present = false; g.body.opacity = 0; }
        continue;
      }
      if (g.fsm.state === 'SCRIPTED_EVENT') { g.fsm.fire('resume'); g.def.init(g); }
      g.fsm.tick(dt);
      // only ghosts on your floor think (R23.1)
      const s = sense(g.def.profile, g.body, api.player, api.env(g.floor));
      g.def.update(g, dt, api, s);
    }
  }
  // 0..3, for the heartbeat (R17.3)
  function tension() {
    let t = 0;
    for (const g of list) {
      if (!g.body.present) continue;
      const st = g.fsm.state, d = dist2(g.body, api.player.x, api.player.z);
      if (st === 'CHASE' || st === 'ATTACK') t = Math.max(t, 3);
      else if (st === 'DETECT') t = Math.max(t, 2.5);
      else if (d < 4) t = Math.max(t, st === 'INVESTIGATE' || st === 'SEARCH' ? 2 : 1);
    }
    if (rule.fsm.state === 'INVESTIGATE') t = Math.max(t, 2.5);
    return Math.round(t);
  }
  return {
    get list() { return extra(); },
    get rulekeeper() { return rule; },
    byType: (type) => list.find((g) => g.def.type === type),
    update, tension,
    get calm() { return calm; },
    set calm(v) { calm = Boolean(v); },
    inspected(type) { const g = list.find((x) => x.def.type === type); g?.def.inspected?.(g, api); },
    reset() { list = [MIMIC, FLOATER, WATCHER, DANCER].map(make); rule = make(RULEKEEPER); },
  };
}
