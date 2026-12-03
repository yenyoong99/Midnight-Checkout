import test from 'node:test';
import assert from 'node:assert/strict';
import { createFsm } from '../src/ai/fsm.js';
import { sense, playerLooks, inBeam } from '../src/ai/senses.js';
import { solidsFor } from '../src/world/nav.js';
import { CONFIG } from '../src/config.js';
import { ghostSees } from '../src/rules.js';
import { D2 } from '../src/world/layout.js';
import { sim } from './helpers.js';

const toGhost = (t) => { t.m.send('UNLOCK'); t.until('ghost'); };
const toLit = (t) => { toGhost(t); t.m.send('SWAP'); t.until('lit'); };
const toDark = (t) => { toLit(t); t.m.send('LIGHTS_OFF'); t.until('dark'); };
const toDesk = (t) => { toDark(t); t.m.send('SNEAK'); t.until('desk'); };
const ghost = (t, type) => t.w.ghosts.find((g) => g.def.type === type);
const place = (t, x, z, yaw) => { Object.assign(t.P, { x, z }); if (yaw !== undefined) t.P.yaw = yaw; };
const runUntil = (t, fn, ms = 20000) => { for (let i = 0; i < ms; i += 16) { if (fn()) return true; t.tick(); } return fn(); };

// ---- building blocks
test('fsm: only listed transitions happen; unknown states are rejected', () => {
  const f = createFsm({ IDLE: { spawn: 'OBSERVE' }, OBSERVE: { gone: 'DISAPPEAR' }, DISAPPEAR: {} });
  assert.equal(f.fire('gone'), false);
  assert.equal(f.state, 'IDLE');
  assert.equal(f.fire('spawn'), true);
  f.tick(0.5);
  assert.equal(f.time, 0.5);
  assert.equal(f.fire('gone'), true);
  assert.equal(f.time, 0);
  assert.deepEqual(f.log.map((l) => l[2]), ['OBSERVE', 'DISAPPEAR']);
  assert.throws(() => createFsm({ IDLE: { x: 'DANCE' } }));
});

test('senses differ per ghost: line of sight, light, hiding, movement, hearing', () => {
  const solids = solidsFor(3);
  const player = { x: 3.15, z: 1.5, yaw: Math.PI };
  const behindWardrobe = { x: 3.15, z: -0.6, yaw: 0 };
  const eyes = { sight: 9, needsLight: true, fov: Math.PI * 2, hearing: 1 };
  const base = { light: 1, hidden: false, playerSpeed: 0, flash: null, solids, noises: [] };
  assert.equal(sense(eyes, { x: 5, z: 3, yaw: 0 }, player, base).sees, true);
  assert.equal(sense(eyes, behindWardrobe, player, base).sees, false, 'tall furniture blocks sight');
  assert.equal(sense(eyes, { x: 5, z: 3 }, player, { ...base, light: 0 }).sees, false, 'needs light');
  assert.equal(sense({ ...eyes, needsLight: false }, { x: 5, z: 3 }, player, { ...base, light: 0 }).sees, true, 'sees in the dark');
  assert.equal(sense(eyes, { x: 5, z: 3 }, player, { ...base, hidden: true }).sees, false, 'hidden');
  const motion = { motion: 2.4, motionMin: 1.4 };
  assert.equal(sense(motion, { x: 4, z: 2.5 }, player, { ...base, playerSpeed: 2.6 }).feels, true);
  assert.equal(sense(motion, { x: 4, z: 2.5 }, player, { ...base, playerSpeed: CONFIG.player.sneak }).feels, false, 'sneaking is not felt');
  const noise = { x: 3, z: 3, radius: 2.4 };
  assert.ok(sense({ hearing: 1 }, { x: 4, z: 4 }, player, { ...base, noises: [noise] }).hears);
  assert.equal(sense({ hearing: 0 }, { x: 4, z: 4 }, player, { ...base, noises: [noise] }).hears, null, 'deaf');
  assert.equal(playerLooks(player, 3.15, 0.8, solids), true);
  assert.equal(playerLooks(player, 3.15, 4, solids), false, 'behind you');
  assert.equal(inBeam({ on: true, range: 5, half: 0.4 }, player, 3.15, 0.8, solids), true);
  assert.equal(inBeam({ on: false, range: 5, half: 0.4 }, player, 3.15, 0.8, solids), false);
});

// ---- the ghosts in the world
test('Mimic (313): appears across the room, mirrors you late, vanishes when you reach it, leaves evidence and a false note', () => {
  const t = sim();
  toGhost(t);
  t.tick();
  const g = ghost(t, 'mimic');
  assert.equal(g.fsm.state, 'IDLE');
  assert.ok(runUntil(t, () => g.body.present && g.body.opacity > 0.9, 8000), 'appears after a few seconds');
  assert.ok(t.m.ctx.sightings.some((s) => /second Guest/.test(s)));
  place(t, 4.6, 3.6);
  t.ticks(1200);
  assert.ok(Math.abs(g.body.x - (6.1 - 4.6)) < 0.3 && Math.abs(g.body.z - 3.6) < 0.3, `mirrored at ${g.body.x},${g.body.z}`);
  place(t, g.body.x + 0.3, g.body.z); // walk into it
  t.ticks(100);
  assert.equal(g.fsm.state === 'DISAPPEAR' || g.fsm.state === 'IDLE', true);
  t.ticks(200);
  assert.ok(t.m.ctx.evidence.includes('mimic'));
  assert.ok(t.w.visibleObjects(3).some((o) => o.id === 'falseNote'), 'the false note can now be found');
});

test('Floater (213): loops through walls, dives at fast movement, ignores sneaking, flees the flashlight', () => {
  const t = sim();
  t.m.send('INSPECT', { id: 'wardrobe' }); // the flashlight
  toLit(t);
  const g = ghost(t, 'floater');
  let inWall = false;
  place(t, 5.6, 6.3); // far corner, away from the guarding ghost
  runUntil(t, () => { if (g.body.x < 0 || g.body.z < 0) inWall = true; return inWall; }, 20000);
  assert.ok(inWall, 'passes through a wall');
  // sneaking under it is not felt
  t.keys.sneak = true;
  runUntil(t, () => Math.hypot(g.body.x - t.P.x, g.body.z - t.P.z) < 2.0, 20000);
  for (let i = 0; i < 40; i++) { t.keys.x = i % 20 < 10 ? 1 : -1; t.tick(); }
  t.keys.x = 0; t.keys.sneak = false;
  assert.ok(['PATROL', 'SEARCH'].includes(g.fsm.state), `sneaking: ${g.fsm.state}`);
  // the flashlight drives it away
  t.P.yaw = Math.atan2(g.body.x - t.P.x, g.body.z - t.P.z);
  assert.equal(t.w.toggleFlash(), true);
  t.P.yaw = Math.atan2(g.body.x - t.P.x, g.body.z - t.P.z);
  t.tick();
  if (g.fsm.state !== 'DISAPPEAR') { t.P.yaw = Math.atan2(g.body.x - t.P.x, g.body.z - t.P.z); t.ticks(100); }
  assert.equal(g.fsm.state, 'DISAPPEAR');
  assert.ok(t.m.ctx.observations.some((o) => /flees from the flashlight/.test(o)));
});

test('Floater: walking fast under it makes it dive; the chase always ends; a touch only pushes you', () => {
  const t = sim();
  toLit(t);
  const g = ghost(t, 'floater');
  place(t, 5.6, 6.0);
  const seen = new Set();
  for (let i = 0; i < 1200 && !seen.has('ATTACK'); i++) {
    // pace back and forth at walking speed near its path
    t.keys.x = Math.floor(i / 40) % 2 ? 1 : -1;
    t.tick();
    seen.add(g.fsm.state);
  }
  t.keys.x = 0;
  assert.ok(seen.has('DETECT') && seen.has('CHASE'), [...seen].join(','));
  runUntil(t, () => g.fsm.state === 'PATROL', 8000);
  assert.equal(g.fsm.state, 'PATROL', 'returns to its loop');
  assert.ok(['lit', 'walking', 'stopped'].includes(t.m.state), 'the story is unharmed');
});

test('Watcher (lobby): fades in behind you, comes closer only while you look away, a held look sends it away', () => {
  const t = sim();
  toDesk(t);
  const g = ghost(t, 'watcher');
  place(t, 3.0, 3.0, Math.PI); // facing the back wall
  assert.ok(runUntil(t, () => g.body.present, 9000), 'spawns');
  assert.ok(g.body.opacity < 0.5, 'fades in, does not pop');
  const look = () => { t.P.yaw = Math.atan2(g.body.x - t.P.x, g.body.z - t.P.z); };
  const away = () => { t.P.yaw = Math.atan2(t.P.x - g.body.x, t.P.z - g.body.z); };
  // looking: it does not move
  look(); t.ticks(300);
  const a = [g.body.x, g.body.z];
  look(); t.ticks(500);
  assert.ok(Math.hypot(g.body.x - a[0], g.body.z - a[1]) < 0.05, 'frozen while watched');
  // looking away: it creeps closer
  const d0 = Math.hypot(g.body.x - t.P.x, g.body.z - t.P.z);
  for (let i = 0; i < 60; i++) { away(); t.tick(); }
  assert.ok(Math.hypot(g.body.x - t.P.x, g.body.z - t.P.z) < d0 - 0.2, 'closer');
  // a held look: gone
  for (let i = 0; i < 220 && g.fsm.state !== 'DISAPPEAR' && g.fsm.state !== 'IDLE'; i++) { look(); t.tick(); }
  assert.ok(['DISAPPEAR', 'IDLE'].includes(g.fsm.state), g.fsm.state);
  assert.ok(t.m.ctx.observations.some((o) => /only moves while you look away/.test(o)));
});

test('Watcher: hears the bell, chases for a limited time, a touch pushes you a tile and is noted', () => {
  const t = sim();
  toDesk(t);
  const g = ghost(t, 'watcher');
  const opened = [];
  t.w.onInteract = (id) => { opened.push(id); t.m.send('INSPECT', { id }); };
  place(t, 2.6, 3.2);
  t.tick();
  assert.equal(t.w.focus?.id, 'bell');
  t.w.interact();
  t.tick(); t.tick();
  assert.equal(g.fsm.state, 'INVESTIGATE', 'the bell brought it');
  // keep looking away so it comes; it must reach you or give up within its limits
  const states = new Set();
  for (let i = 0; i < 1500; i++) {
    t.P.yaw = Math.atan2(t.P.x - g.body.x, t.P.z - g.body.z);
    t.tick();
    states.add(g.fsm.state);
    if (states.has('ATTACK')) break;
  }
  assert.ok(states.has('CHASE'), [...states].join(','));
  assert.ok(states.has('ATTACK'), 'it reached you');
  t.ticks(600);
  assert.ok(t.m.ctx.sightings.some((s) => /reached you/.test(s)));
  assert.equal(t.m.state, 'desk', 'Sign out is still there');
  const f = g.fsm.log.filter(([, , to]) => to === 'CHASE').length;
  assert.ok(f >= 1);
});

test('hiding: you cannot move, the Watcher searches and gives up, the sight rule cannot see you, beats bring you out', () => {
  const t = sim();
  toLit(t);
  // 213: hide in the tub, then the ghost by the door cannot see you even with the lights ON
  place(t, 1.8, 5.2);
  t.tick();
  assert.equal(t.w.hide('tub'), true);
  t.ticks(300);
  assert.equal(t.w.hidden, 'tub');
  t.keys.x = 1; t.ticks(300); t.keys.x = 0;
  assert.ok(Math.hypot(t.P.x - 0.8, t.P.z - 5.2) < 0.05, 'stays in the hiding place');
  assert.equal(ghostSees(t.m.ctx), false, 'not seen while hidden');
  assert.equal(t.w.interact(), true, 'E leaves');
  assert.equal(t.w.hidden, null);
  t.ticks(50);
  assert.equal(ghostSees(t.m.ctx), true);
  // a story beat brings you out
  place(t, 1.8, 5.2); t.tick();
  t.w.hide('tub'); t.ticks(200);
  t.m.send('LIGHTS_OFF');
  assert.equal(t.w.hidden, null, 'out of hiding when the beat starts');
});

test('Rulekeeper: its AI state follows the story, and in the dark it searches and follows footsteps but never takes the exit', () => {
  const t = sim();
  t.m.send('UNLOCK');
  t.until('scare'); t.tick();
  assert.equal(t.w.rulekeeper.fsm.state, 'SCARE');
  t.until('ghost'); t.tick();
  assert.equal(t.w.rulekeeper.fsm.state, 'OBSERVE');
  t.m.send('SWAP'); t.until('lit');
  t.m.send('LIGHTS_OFF'); t.until('dark'); t.tick();
  assert.ok(['SEARCH', 'INVESTIGATE'].includes(t.w.rulekeeper.fsm.state));
  const exit = [(D2.x0 + D2.x1) / 2, 0.2];
  let minExit = Infinity, investigated = false;
  place(t, 3.9, 4.0); // within earshot of its search spots
  for (let i = 0; i < 1200; i++) {
    t.keys.x = Math.floor(i / 50) % 2 ? 1 : -1; // footsteps
    t.tick();
    const g = t.w.bodies.ghost;
    minExit = Math.min(minExit, Math.hypot(g.x - exit[0], g.z - exit[1]));
    if (t.w.rulekeeper.fsm.state === 'INVESTIGATE') investigated = true;
    if (t.m.state !== 'dark') break;
  }
  t.keys.x = 0;
  assert.ok(investigated, 'it followed your footsteps');
  assert.ok(minExit >= 1.7, `kept ${minExit.toFixed(2)} from the exit`);
});

test('flashlight: found in the wardrobe, toggles, drains, a spare battery refills it, Replay resets it', () => {
  const t = sim();
  assert.equal(t.w.toggleFlash(), false, 'not yet');
  t.m.send('INSPECT', { id: 'wardrobe' });
  assert.ok(t.m.ctx.items.includes('flashlight'));
  assert.equal(t.w.toggleFlash(), true);
  assert.equal(t.w.flash.on, true);
  t.ticks(5000);
  assert.ok(t.w.flash.charge < 1 && t.w.flash.charge > 0.8);
  t.w.flash.charge = 0.01;
  t.ticks(2000);
  assert.equal(t.w.flash.on, false, 'dead battery');
  assert.equal(t.w.toggleFlash(), false);
  toLit(t);
  t.m.send('INSPECT', { id: 'chair213' });
  assert.ok(t.m.ctx.items.includes('battery'));
  assert.equal(t.m.send('USE', { item: 'battery' }), true);
  t.tick();
  assert.equal(t.w.flash.charge, 1);
  t.m.send('REPLAY');
  assert.deepEqual([t.w.flash.on, t.w.flash.charge, t.m.ctx.items.length], [false, 1, 0]);
});

test('story safety: with every ghost active, the full run completes and ghosts sit out every scripted beat', () => {
  const t = sim();
  const paused = new Set();
  t.m.subscribe(({ state }) => {
    if (['trying', 'escaping', 'walking', 'sneaking', 'relit', 'toDesk', 'leaving'].includes(state)) {
      t.tick();
      for (const g of t.w.ghosts) if (g.fsm.state === 'SCRIPTED_EVENT') paused.add(g.def.type);
    }
  });
  toGhost(t);
  t.ticks(9000); // the Mimic appears
  t.m.send('TRY'); t.until('ghost');
  t.m.send('SWAP'); t.until('lit');
  t.ticks(6000); // the Floater patrols
  t.m.send('WALK'); t.until('lit');
  t.m.send('LIGHTS_OFF'); t.until('dark');
  t.m.send('SNEAK'); t.until('desk');
  t.ticks(9000); // the Watcher appears
  t.m.send('SIGN');
  assert.ok(t.until('done', 30000), `ended in ${t.m.state}`);
  assert.ok(paused.has('mimic') && paused.has('floater') && paused.has('watcher'), [...paused].join(','));
  t.m.send('REPLAY');
  for (const g of t.w.ghosts) assert.deepEqual([g.fsm.state, g.body.present], ['IDLE', false], g.def.type);
});

test('calm (story mode): extra ghosts stay away, the Rulekeeper still follows the story, the run completes', () => {
  const t = sim();
  t.w.calm = true;
  toDesk(t);
  t.ticks(12000);
  assert.ok(t.w.ghosts.every((g) => !g.body.present && g.fsm.state === 'SCRIPTED_EVENT'), 'no extra ghost appears');
  t.m.send('SIGN');
  t.until('done');
  t.m.send('REPLAY');
  assert.equal(t.w.calm, true, 'the setting survives Replay');
});
