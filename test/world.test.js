import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { solidsFor, createGrid, resolve, rectDist, lineOfSight } from '../src/world/nav.js';
import { D3, FURNITURE, SPOTS } from '../src/world/layout.js';
import { PLAYER } from '../src/rules.js';
import { OBJECTS, objectsOn, describe } from '../src/world/objects.js';
import { sim } from './helpers.js';

const R = CONFIG.player.radius;
const insideSolid = (floor, x, z, r = R, open = []) => solidsFor(floor, open).some((s) => rectDist(s.r, x, z) < r - 1e-3);
const segClear = (grid, from, pts) => pts.every((p, i) => grid.clear(i ? pts[i - 1] : from, p));

// ---- collision and pathfinding
test('pathfinding goes around furniture and never through it', () => {
  const g = createGrid(solidsFor(3), R);
  const from = [3.1, 5.6], to = [3.1, 3.3]; // table in between
  const pts = g.path(from, to);
  assert.ok(pts && pts.length >= 2, 'needs a detour');
  assert.ok(segClear(g, from, pts));
  assert.deepEqual(pts.at(-1), to);
});

test('a click on a wall or furniture ends at the nearest walkable point', () => {
  const g = createGrid(solidsFor(3), R);
  const wall = g.path([5.1, 3.4], [5.1, -1]).at(-1);
  assert.ok(wall[1] >= R - 1e-6 && !insideSolid(3, ...wall));
  const bed = g.path([5.1, 3.4], [1.0, 1.0]).at(-1);
  assert.ok(!insideSolid(3, ...bed));
});

test('collision slides along walls and out of furniture', () => {
  const rects = solidsFor(3);
  const [x, z] = resolve(1.0, 2.7, R, rects);
  assert.ok(!insideSolid(3, x, z));
  assert.ok(resolve(5.1, -0.4, R, rects)[1] >= R - 1e-6, 'closed door blocks');
  assert.ok(resolve(5.1, -0.4, R, solidsFor(3, [D3]))[1] < 0, 'open doorway lets you onto the threshold');
});

test('line of sight: tall furniture blocks it, low furniture does not', () => {
  const rects = solidsFor(3);
  assert.equal(lineOfSight([3.15, 1.5], [3.15, -0.5], rects), false); // wardrobe
  assert.equal(lineOfSight([3.1, 3.6], [3.1, 5.2], rects), true); // low table
});

// ---- free movement
test('keyboard: up on screen walks into the room diagonal, with acceleration, and stops at the bed', () => {
  const t = sim();
  const x0 = t.P.x, z0 = t.P.z;
  t.keys.y = 1;
  t.tick();
  const firstStep = Math.hypot(t.P.x - x0, t.P.z - z0);
  assert.ok(firstStep > 0 && firstStep < CONFIG.player.walk * 0.016, 'accelerates, no instant full speed');
  t.ticks(4000);
  assert.ok(t.P.x < x0 && t.P.z < z0, 'moved up-left on screen = towards the back corner');
  assert.ok(!insideSolid(3, t.P.x, t.P.z), 'never inside furniture');
  t.keys.y = 0;
  t.ticks(300);
  assert.equal(t.P.speed, 0, 'decelerates to a stop');
});

test('click to move follows a valid path around the table', () => {
  const t = sim();
  t.P.x = 3.1; t.P.z = 5.6;
  assert.equal(t.w.clickAt(3.1, 3.3), true);
  let hit = false;
  for (let i = 0; i < 300; i++) { t.tick(); if (insideSolid(3, t.P.x, t.P.z)) hit = true; }
  assert.equal(hit, false);
  assert.ok(Math.hypot(t.P.x - 3.1, t.P.z - 3.3) < 0.1, `arrived at ${t.P.x},${t.P.z}`);
});

test('click an object: walk to it, then inspect it on arrival', () => {
  const t = sim();
  const opened = [];
  t.w.onInteract = (id) => opened.push(id);
  assert.equal(t.w.clickAt(0, 0, 'wardrobe'), true);
  t.ticks(4000);
  assert.deepEqual(opened, ['wardrobe']);
  assert.equal(t.w.focus?.id, 'wardrobe');
});

test('focus: the nearest object in range, and E-style interact uses it', () => {
  const t = sim();
  t.P.x = 0.5; t.P.z = 3.3;
  t.tick();
  assert.equal(t.w.focus?.id, 'clock313');
  const opened = [];
  t.w.onInteract = (id) => opened.push(id);
  assert.equal(t.w.interact(), true);
  assert.deepEqual(opened, ['clock313']);
  t.w.setHold(true);
  t.keys.x = 1;
  t.ticks(500);
  assert.ok(Math.abs(t.P.x - 0.5) < 1e-6, 'no movement while an inspect panel is open');
});

// ---- the story through the world
test('scare: the ghost appears one tile behind the player, clear of furniture', () => {
  const t = sim();
  t.keys.y = -1; // walk towards the camera a little, so "behind" is towards the door
  t.ticks(400);
  t.keys.y = 0;
  t.m.send('UNLOCK');
  assert.ok(t.until('scare'));
  t.tick();
  const d = Math.hypot(t.P.x - t.G.x, t.P.z - t.G.z);
  assert.ok(Math.abs(d - CONFIG.tile) < 0.05, `distance ${d}`);
  assert.ok(!insideSolid(3, t.G.x, t.G.z, CONFIG.ghost.radius, [D3]));
  const fx = Math.sin(t.P.yaw), fz = Math.cos(t.P.yaw);
  assert.ok((t.G.x - t.P.x) * fx + (t.G.z - t.P.z) * fz < 0, 'behind, not in front');
  t.keys.x = 1;
  const x = t.P.x;
  t.ticks(300);
  assert.equal(t.P.x, x, 'movement locked during the scare');
});

test('walking into the doorway as TENANT is the same as Try the door', () => {
  const t = sim();
  t.m.send('UNLOCK');
  assert.ok(t.until('ghost'));
  t.P.x = 5.1; t.P.z = 1.6; t.G.x = 3.2; t.G.z = 2.8;
  t.keys.x = 1; t.keys.y = 1; // screen up-right = -z: straight at the door
  assert.ok(t.until('trying', 3000));
  t.keys.x = 0; t.keys.y = 0;
  assert.ok(t.until('tryBumped'));
  assert.equal(t.m.ctx.blocked, PLAYER);
  assert.ok(t.until('ghost'));
  assert.ok(t.P.z > 1.5, 'bounced back into the room');
});

test('every walk-driven beat finishes from the world, well before its fallback timer', () => {
  const t = sim();
  const took = {};
  const walkDriven = ['trying', 'escaping', 'bumped', 'walking', 'creeping', 'lobby', 'toDesk', 'leaving'];
  t.m.subscribe(({ prev }) => { if (walkDriven.includes(prev)) took[prev] = t.s.now() - t.enteredAt[prev]; });
  t.m.send('UNLOCK'); t.until('ghost');
  t.m.send('TRY'); t.until('ghost');
  t.m.send('SWAP'); t.until('lit');
  t.m.send('WALK'); t.until('lit');
  t.m.send('LIGHTS_OFF'); t.until('dark');
  t.m.send('SNEAK'); t.until('desk');
  t.m.send('SIGN'); assert.ok(t.until('done'));
  for (const s of walkDriven) assert.ok(took[s] < CONFIG.fallback * 0.8, `${s} took ${took[s]} ms`);
});

test('after the swap the ghost walks to the door, bounces, and the player ends on the hole', () => {
  const t = sim();
  t.m.send('UNLOCK'); t.until('ghost');
  t.m.send('SWAP');
  assert.ok(t.until('bumped'));
  assert.ok(t.G.z < 0.7, 'ghost reached the doorway');
  assert.ok(t.until('revenge'));
  assert.ok(Math.hypot(t.P.x - SPOTS.hole[0], t.P.z - SPOTS.hole[1]) < 0.05);
  assert.ok(Math.hypot(t.P.x - t.G.x, t.P.z - t.G.z) > CONFIG.player.radius + CONFIG.ghost.radius);
});

test('213 lit: walking near the guarding ghost gets you stopped and pushed back to a valid spot', () => {
  const t = sim();
  t.m.send('UNLOCK'); t.until('ghost');
  t.m.send('SWAP'); t.until('lit');
  assert.equal(t.w.clickAt(2.4, 1.2), true); // walk up to the ghost by the door
  assert.ok(t.until('walking', 5000), 'approach counts as walking to the door');
  assert.ok(t.until('stopped'));
  assert.equal(t.m.ctx.stopped, PLAYER);
  assert.ok(t.until('lit'));
  assert.ok(Math.hypot(t.P.x - t.G.x, t.P.z - t.G.z) > 1.3);
  assert.ok(!insideSolid(2, t.P.x, t.P.z));
});

test('213 dark: the counter-edit happens only after you cross the exit', () => {
  const t = sim();
  t.m.send('UNLOCK'); t.until('ghost');
  t.m.send('SWAP'); t.until('lit');
  t.m.send('LIGHTS_OFF');
  assert.ok(t.until('dark'));
  assert.ok(Math.hypot(t.G.x - SPOTS.guard2[0], t.G.z - SPOTS.guard2[1]) > 1.5, 'ghost left the door');
  t.ticks(3000);
  assert.equal(t.m.state, 'dark');
  assert.equal(t.m.ctx.lights, 'OFF');
  assert.equal(t.w.clickAt(1.8, -0.3), true);
  assert.ok(t.until('relit', 6000));
  assert.ok(t.P.z < 0.3, 'player was in the doorway when the lights came back');
});

test('replay during movement resets positions, paths and the ghost', () => {
  const t = sim();
  t.m.send('UNLOCK'); t.until('ghost');
  t.w.clickAt(1.0, 4.0);
  t.ticks(200);
  assert.ok(t.w.path);
  t.m.send('REPLAY');
  assert.equal(t.w.path, null);
  assert.deepEqual([t.P.x, t.P.z, t.P.floor, t.G.present], [SPOTS.start3[0], SPOTS.start3[1], 3, false]);
  t.ticks(8000);
  assert.equal(t.m.state, 'locked', 'nothing from the old run fires');
});

test('reduced motion: scripted walks snap, and the run still completes', () => {
  const t = sim({ getScale: () => 0.001 });
  t.m.send('UNLOCK'); t.until('ghost');
  t.m.send('SWAP'); assert.ok(t.until('lit', 3000));
  t.m.send('LIGHTS_OFF'); t.until('dark');
  t.m.send('SNEAK'); assert.ok(t.until('desk', 3000));
  t.m.send('SIGN'); assert.ok(t.until('done', 3000));
});

test('R26.8: Halloween decorations leave every story spot and every object reachable', () => {
  const from = { 3: SPOTS.start3, 2: SPOTS.land2, 1: SPOTS.deskFront1 };
  for (const f of [3, 2, 1]) {
    const g = createGrid(solidsFor(f), R);
    const spots = { 3: ['start3', 'hole', 'doorFront3'], 2: ['land2', 'doorFront2'], 1: ['deskFront1', 'frontDoor1', 'stairIn1'] }[f];
    for (const name of spots) {
      const end = g.path(from[f], SPOTS[name])?.at(-1);
      assert.ok(end && Math.hypot(end[0] - SPOTS[name][0], end[1] - SPOTS[name][1]) < 0.05, `${name} reachable on floor ${f}`);
    }
    for (const name of ['catSit', 'catSpot']) {
      const end = g.path(from[f], SPOTS[name][f])?.at(-1);
      assert.ok(end, `${name} reachable on floor ${f}`);
    }
    for (const o of objectsOn(f).filter((x) => !x.follows)) {
      const [x0, z0, x1, z1] = o.rect;
      const end = g.path(from[f], [(x0 + x1) / 2, (z0 + z1) / 2])?.at(-1);
      assert.ok(end && rectDist(o.rect, end[0], end[1]) <= o.range, `${o.id} can be reached and inspected`);
    }
  }
  const halloween = OBJECTS.filter((o) => o.halloween).map((o) => o.floor);
  for (const f of [3, 2, 1]) assert.ok(halloween.includes(f), `floor ${f} has an interactive Halloween decoration`);
});

test('R27.6/R30.3: Halloween descriptions follow the story and reset with Replay', () => {
  const t = sim();
  const first = describe('pumpkin313', t.m.state, t.m.ctx);
  t.m.send('INSPECT', { id: 'pumpkin313' });
  t.m.send('INSPECT', { id: 'pumpkin313' });
  assert.notEqual(describe('pumpkin313', t.m.state, t.m.ctx), first, 'second look finds the carving');
  assert.ok(describe('pumpkin313', t.m.state, t.m.ctx).includes('10/31/87'));
  t.m.send('UNLOCK'); t.until('ghost');
  assert.match(describe('garland313', t.m.state, t.m.ctx), /turned around/);
  t.m.send('REPLAY');
  assert.equal(describe('pumpkin313', t.m.state, t.m.ctx), first);
  assert.doesNotMatch(describe('garland313', t.m.state, t.m.ctx), /turned around/);
});

test('no furniture overlaps a named spot the story relies on', () => {
  for (const [name, floor] of [['start3', 3], ['hole', 3], ['land2', 2], ['guard2', 2], ['deskFront1', 1], ['stairIn1', 1]]) {
    const [x, z] = SPOTS[name];
    assert.ok(!FURNITURE[floor].some((f) => rectDist(f.r, x, z) < R), name);
  }
});

test('clicking any object walks you into its reach and inspects it, even behind furniture (the 213 mirror over the tub)', () => {
  const t = sim();
  t.w.calm = true;
  t.w.onInteract = (id) => t.m.send('INSPECT', { id }); // as main.js does
  const stages = { 3: () => {}, 2: () => { t.m.send('UNLOCK'); t.until('ghost'); t.m.send('SWAP'); t.until('lit'); t.m.send('LIGHTS_OFF'); t.until('dark'); }, 1: () => { t.m.send('SNEAK'); t.until('desk'); } };
  const starts = { 3: [[5.1, 3.4], [1.0, 5.8]], 2: [[4.5, 2.5], [2.2, 6.2]], 1: [[3.2, 2.0], [5.5, 5.5]] };
  for (const f of [3, 2, 1]) {
    stages[f]();
    for (const o of objectsOn(f).filter((x) => !x.follows && !x.npc && !x.hidden?.(t.m.ctx, t.m.state) && !/door/.test(x.id))) {
      for (const [x, z] of starts[f]) {
        Object.assign(t.P, { x, z });
        const before = t.m.ctx.inspected[o.id] ?? 0;
        assert.ok(t.w.clickAt((o.rect[0] + o.rect[2]) / 2, (o.rect[1] + o.rect[3]) / 2, o.id), `${o.id}: a path from ${x},${z}`);
        t.ticks(9000);
        assert.ok((t.m.ctx.inspected[o.id] ?? 0) > before, `${o.id} inspected after walking from ${x},${z} (stopped at ${t.P.x.toFixed(2)},${t.P.z.toFixed(2)})`);
      }
    }
  }
});

test('V5 R32: movement keys stay screen-relative at every view angle', async () => {
  const { createMachine } = await import('../src/machine.js');
  const { createWorld } = await import('../src/world/world.js');
  const { fakeScheduler } = await import('./helpers.js');
  for (const deg of [20, 45, 70]) {
    const a = (deg * Math.PI) / 180;
    const m = createMachine({ scheduler: fakeScheduler() });
    const keys = { x: 0, y: 1 };
    const w = createWorld({ machine: m, input: { dir: () => keys, sneak: () => false }, getViewYaw: () => a });
    const p = w.bodies.player;
    Object.assign(p, { x: 5.0, z: 3.2 });
    for (let i = 0; i < 20; i++) w.step(16);
    const dx = p.x - 5.0, dz = p.z - 3.2, l = Math.hypot(dx, dz);
    // up on screen is away from the camera: -(cos a, sin a)
    assert.ok(l > 0.2 && Math.abs(dx / l + Math.cos(a)) < 0.05 && Math.abs(dz / l + Math.sin(a)) < 0.05, `${deg}°: moved ${dx.toFixed(2)}, ${dz.toFixed(2)}`);
  }
});
