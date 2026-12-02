import test from 'node:test';
import assert from 'node:assert/strict';
import { createMachine } from '../src/machine.js';
import { blocksActor, blockedActor, ghostSees, stoppedActor, PLAYER, GHOST, landlordOf } from '../src/rules.js';
import { T } from '../src/timing.js';

function fakeScheduler() {
  let now = 0, nextId = 1;
  const q = new Map();
  return {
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

const run = (opts = {}) => {
  const s = fakeScheduler();
  const m = createMachine({ scheduler: s, ...opts });
  const seen = [];
  m.subscribe(({ state }) => seen.push(state));
  return { s, m, seen };
};
const toGhost = (r) => { r.m.send('UNLOCK'); r.s.until(r.m, 'ghost'); };
const toLit = (r) => { toGhost(r); r.m.send('SWAP'); r.s.until(r.m, 'lit'); };
const toDesk = (r) => { toLit(r); r.m.send('LIGHTS_OFF'); r.s.until(r.m, 'desk'); };

// ---- rules
test('door rule: only the current TENANT is blocked', () => {
  const base = { clause2Visible: true };
  assert.equal(blocksActor({ ...base, tenant: PLAYER }, PLAYER), true);
  assert.equal(blocksActor({ ...base, tenant: PLAYER }, GHOST), false);
  assert.equal(blocksActor({ ...base, tenant: GHOST }, GHOST), true);
  assert.equal(blocksActor({ ...base, tenant: GHOST }, PLAYER), false);
  assert.equal(blocksActor({ clause2Visible: false, tenant: PLAYER }, PLAYER), false);
  assert.equal(blockedActor({ clause2Visible: false, tenant: PLAYER }), null);
  assert.equal(blockedActor({ clause2Visible: true, tenant: GHOST }), GHOST);
  assert.equal(landlordOf({ tenant: PLAYER }), GHOST);
});

test('sight rule: the ghost stops the guest only while the lights are ON', () => {
  assert.equal(ghostSees({ lights: 'ON' }), true);
  assert.equal(ghostSees({ lights: 'OFF' }), false);
  assert.equal(stoppedActor({ lights: 'ON' }), PLAYER);
  assert.equal(stoppedActor({ lights: 'OFF' }), null);
});

// ---- full runs
test('direct run visits every floor in order and ends in done', () => {
  const r = run();
  toDesk(r);
  r.m.send('SIGN');
  r.s.until(r.m, 'done');
  assert.deepEqual(r.seen, [
    'unlocking', 'writing', 'scare', 'ghost', 'swapping', 'escaping', 'bumped', 'revenge', 'falling',
    'landing', 'writing2', 'lit', 'sneaking', 'relit', 'descending',
    'lobby', 'desk', 'signing', 'leaving', 'outro', 'done',
  ]);
  const c = r.m.ctx;
  assert.equal(c.floor, 1);
  assert.equal(c.tenant, GHOST);
  assert.equal(c.clause3Visible, true);
  assert.equal(c.lights, 'ON'); // the ghost turned them back on
  assert.equal(c.signed, true);
});

test('floor changes happen at the fall and at the stairs', () => {
  const r = run();
  toGhost(r);
  r.m.send('SWAP');
  r.s.until(r.m, 'falling');
  assert.equal(r.m.ctx.floor, 3);
  r.s.until(r.m, 'landing');
  assert.equal(r.m.ctx.floor, 2);
  r.s.until(r.m, 'lit');
  r.m.send('LIGHTS_OFF');
  r.s.until(r.m, 'descending');
  assert.equal(r.m.ctx.floor, 2);
  r.s.until(r.m, 'lobby');
  assert.equal(r.m.ctx.floor, 1);
});

test('after the swap the ghost is blocked at the door', () => {
  const r = run();
  toGhost(r);
  r.m.send('SWAP');
  r.s.until(r.m, 'bumped');
  assert.equal(r.m.ctx.blocked, GHOST);
  assert.equal(blocksActor(r.m.ctx, PLAYER), false);
});

// ---- optional loops
test('try the door: TENANT (player) is blocked, both actions return, can repeat', () => {
  const r = run();
  toGhost(r);
  assert.equal(r.m.send('TRY'), true);
  assert.equal(r.m.send('TRY'), false);
  assert.equal(r.m.send('SWAP'), false);
  r.s.until(r.m, 'tryBumped');
  assert.equal(r.m.ctx.blocked, PLAYER);
  r.s.until(r.m, 'ghost');
  assert.equal(r.m.ctx.tenant, PLAYER);
  assert.equal(r.m.send('TRY'), true);
  assert.equal(r.m.ctx.tries, 2);
  r.s.until(r.m, 'ghost');
  assert.equal(r.m.send('SWAP'), true);
  assert.equal(r.m.ctx.blocked, null);
});

test('walk to the door in 213: the ghost sees and stops you, then ON and Walk return', () => {
  const r = run();
  toLit(r);
  assert.equal(r.m.send('WALK'), true);
  assert.equal(r.m.send('WALK'), false);
  assert.equal(r.m.send('LIGHTS_OFF'), false);
  r.s.until(r.m, 'stopped');
  assert.equal(r.m.ctx.stopped, PLAYER);
  r.s.until(r.m, 'lit');
  assert.equal(r.m.send('WALK'), true);
  assert.equal(r.m.ctx.walks, 2);
  r.s.until(r.m, 'lit');
  assert.equal(r.m.send('LIGHTS_OFF'), true);
  assert.equal(r.m.ctx.lights, 'OFF');
  assert.equal(r.m.ctx.stopped, null);
  assert.equal(stoppedActor(r.m.ctx), null);
});

// ---- input safety
test('out-of-order and repeated events are ignored', () => {
  const r = run();
  for (const e of ['SWAP', 'TRY', 'WALK', 'LIGHTS_OFF', 'SIGN', 'REPLAY']) assert.equal(r.m.send(e), false, e);
  r.m.send('UNLOCK');
  assert.equal(r.m.send('UNLOCK'), false);
  r.s.until(r.m, 'scare');
  assert.equal(r.m.send('SWAP'), false); // no actions during the scare
  r.s.until(r.m, 'ghost');
  r.m.send('SWAP');
  assert.equal(r.m.send('SWAP'), false);
  assert.equal(r.m.ctx.tenant, GHOST);
  r.s.until(r.m, 'lit');
  assert.equal(r.m.send('TRY'), false);
  r.m.send('LIGHTS_OFF');
  assert.equal(r.m.send('LIGHTS_OFF'), false);
  r.s.until(r.m, 'desk');
  assert.equal(r.m.send('SIGN'), true);
  assert.equal(r.m.send('SIGN'), false);
});

// ---- replay
test('replay from any state restores the start and clears timers', () => {
  const stops = ['unlocking', 'scare', 'trying', 'tryBumped', 'revenge', 'falling', 'landing', 'walking', 'stopped', 'sneaking', 'relit', 'descending', 'lobby', 'signing', 'outro', 'done'];
  for (const stop of stops) {
    const r = run();
    r.m.send('UNLOCK');
    r.s.until(r.m, 'ghost');
    if (stop === 'trying' || stop === 'tryBumped') r.m.send('TRY');
    else if (r.m.state === 'ghost' && !['unlocking', 'scare'].includes(stop)) r.m.send('SWAP');
    if (!['unlocking', 'scare'].includes(stop)) {
      r.s.until(r.m, stop === 'walking' || stop === 'stopped' ? 'lit' : stop);
      if (stop === 'walking' || stop === 'stopped') { r.m.send('WALK'); r.s.until(r.m, stop); }
      if (['sneaking', 'relit', 'descending', 'lobby', 'signing', 'outro', 'done'].includes(stop)) {
        if (r.m.state === 'lit') { r.m.send('LIGHTS_OFF'); r.s.until(r.m, stop); }
      }
      if (['signing', 'outro', 'done'].includes(stop) && r.m.state === 'desk') { r.m.send('SIGN'); r.s.until(r.m, stop); }
    } else {
      const fresh = run();
      fresh.m.send('UNLOCK');
      fresh.s.until(fresh.m, stop);
      fresh.m.send('REPLAY');
      assert.equal(fresh.m.state, 'locked', stop);
      assert.equal(fresh.s.size, 0, stop);
      continue;
    }
    assert.equal(r.m.state, stop, `reached ${stop}`);
    assert.equal(r.m.send('REPLAY'), true, stop);
    assert.equal(r.m.state, 'locked', stop);
    assert.equal(r.s.size, 0, stop);
    const c = r.m.ctx;
    assert.deepEqual([c.floor, c.tenant, c.tries, c.walks, c.lights, c.blocked, c.stopped, c.signed, c.clause3Visible, c.ghostVisible],
      [3, PLAYER, 0, 0, 'ON', null, null, false, false, false], stop);
    r.s.advance(60000);
    assert.equal(r.m.state, 'locked', `${stop}: nothing restarts`);
  }
});

// ---- reduced motion
test('reduced motion still holds the scare for its minimum time', () => {
  const r = run({ getScale: () => 0.001 });
  r.m.send('UNLOCK');
  r.s.advance(20);
  assert.equal(r.m.state, 'scare');
  r.s.advance(T.scareMin - 100);
  assert.equal(r.m.state, 'scare');
  r.s.advance(200);
  assert.equal(r.m.state, 'ghost');
  r.m.send('SWAP');
  r.s.advance(100);
  assert.equal(r.m.state, 'lit'); // everything else is near-instant
});
