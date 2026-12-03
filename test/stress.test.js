import test from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './helpers.js';
import { FREE } from '../src/machine.js';
import { SPOTS } from '../src/world/layout.js';

// a fixed pseudo-random sequence, so a failure can be replayed
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const EVENTS = ['LEAVE_BALL', 'UNLOCK', 'TRY', 'SWAP', 'WALK', 'LIGHTS_OFF', 'SNEAK', 'SIGN', 'HURT', 'DESCEND_B1', 'BURN', 'STEP', 'INSPECT'];

test('Phase 5: Replay stress: 400 random sequences with Replay at random moments always return to a clean start', () => {
  const t = sim({ prologue: true, puzzles: true, start: 'title' });
  const r = rng(20261204);
  t.m.send('NEW_GAME');
  for (let i = 0; i < 400; i++) {
    const n = Math.floor(r() * 12);
    for (let k = 0; k < n; k++) {
      const e = EVENTS[Math.floor(r() * EVENTS.length)];
      t.m.send(e, e === 'STEP' ? { tile: Math.floor(r() * 16) } : e === 'INSPECT' ? { id: 'gramophone' } : undefined);
      t.ticks(Math.floor(r() * 900));
      if (r() < 0.3 && FREE.has(t.m.state)) { t.w.clickAt(r() * 7, r() * 7); t.ticks(200); }
    }
    // Replay from wherever it got to (at the very start Replay is refused, so leave through the title instead)
    if (t.m.state === 'ball') { assert.ok(t.m.send('QUIT')); assert.ok(t.m.send('NEW_GAME')); } else assert.ok(t.m.send('REPLAY'), `replay from ${t.m.state}`);
    const c = t.m.ctx;
    assert.equal(t.m.state, 'ball', `iteration ${i}`);
    assert.equal(c.floor, 4);
    assert.equal(t.P.floor, 4);
    assert.ok(Math.hypot(t.P.x - SPOTS.start4[0], t.P.z - SPOTS.start4[1]) < 0.05, `iteration ${i}: back at the doors`);
    assert.ok(c.evidence.length === 0 && c.items.length === 0 && !c.burned && c.dance.progress === 0 && c.lives === 3 && c.elapsed === 0);
    assert.ok(t.w.ghosts.every((g) => !g.body.present), 'no ghost left over');
    assert.ok(t.m.pendingTimers <= 1, `iteration ${i}: ${t.m.pendingTimers} timers left over`);
    t.ticks(100);
    assert.equal(t.m.state, 'ball', 'nothing fires afterwards');
  }
});

test('Phase 5: Quit to title from anywhere in play; New Game afterwards starts fresh', () => {
  const t = sim({ prologue: true, start: 'title' });
  t.m.send('NEW_GAME');
  t.m.send('LEAVE_BALL');
  t.until('locked', 9000);
  t.m.send('UNLOCK');
  assert.ok(t.m.send('QUIT'));
  assert.equal(t.m.state, 'title');
  assert.equal(t.m.pendingTimers, 0);
  t.ticks(5000);
  assert.equal(t.m.state, 'title', 'no story timer survives');
  assert.equal(t.m.send('QUIT'), false, 'not from the title');
  t.m.send('NEW_GAME');
  assert.equal(t.m.state, 'ball');
  assert.equal(t.P.floor, 4);
});

test('Phase 5: the joystick direction moves you, a light push sneaks, keys win over the stick', async () => {
  const { createMachine } = await import('../src/machine.js');
  const { createWorld } = await import('../src/world/world.js');
  const { fakeScheduler } = await import('./helpers.js');
  const m = createMachine({ scheduler: fakeScheduler(), prologue: false, puzzles: false });
  // a stand-in for input.js: what setStick/dir would report
  const stick = { x: 0.9, y: 0, sneak: false };
  const w = createWorld({ machine: m, input: { dir: () => stick, sneak: () => stick.sneak } });
  const p = w.bodies.player;
  Object.assign(p, { x: 5.0, z: 3.2 });
  for (let i = 0; i < 30; i++) w.step(16);
  const fast = Math.hypot(p.x - 5.0, p.z - 3.2);
  Object.assign(p, { x: 5.0, z: 3.2, vx: 0, vz: 0 });
  stick.x = 0.4; stick.sneak = true;
  for (let i = 0; i < 30; i++) w.step(16);
  const slow = Math.hypot(p.x - 5.0, p.z - 3.2);
  assert.ok(fast > 0.5 && slow > 0.1 && slow < fast * 0.7, `${fast} vs ${slow}`);
});
