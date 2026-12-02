import test from 'node:test';
import assert from 'node:assert/strict';
import { createMachine } from '../src/machine.js';
import { blocksActor, blockedActor, PLAYER, GHOST, landlordOf } from '../src/rules.js';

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
    get size() { return q.size; },
  };
}

const run = () => { const s = fakeScheduler(); return { s, m: createMachine({ scheduler: s }) }; };
const toGhost = ({ s, m }) => { m.send('UNLOCK'); s.advance(10000); };

test('door rule: only the current TENANT is blocked', () => {
  const base = { clause2Visible: true };
  assert.equal(blocksActor({ ...base, tenant: PLAYER }, PLAYER), true);
  assert.equal(blocksActor({ ...base, tenant: PLAYER }, GHOST), false);
  assert.equal(blocksActor({ ...base, tenant: GHOST }, GHOST), true);
  assert.equal(blocksActor({ ...base, tenant: GHOST }, PLAYER), false);
  assert.equal(blocksActor({ clause2Visible: false, tenant: PLAYER }, PLAYER), false);
});

test('roles are always held by different actors', () => {
  assert.equal(landlordOf({ tenant: PLAYER }), GHOST);
  assert.equal(landlordOf({ tenant: GHOST }), PLAYER);
});

test('full run reaches done; after swap ghost is blocked and player is free', () => {
  const r = run();
  toGhost(r);
  assert.equal(r.m.state, 'ghost');
  assert.equal(r.m.ctx.ghostVisible, true);
  assert.equal(r.m.ctx.doorOpen, true);
  assert.equal(r.m.ctx.clause1, 'UNLOCKED');
  assert.equal(r.m.send('SWAP'), true);
  assert.equal(r.m.ctx.tenant, GHOST);
  assert.equal(blocksActor(r.m.ctx, GHOST), true);
  assert.equal(blocksActor(r.m.ctx, PLAYER), false);
  r.s.advance(10000);
  assert.equal(r.m.state, 'done');
  assert.equal(r.m.ctx.stamped, true);
});

test('repeated and out-of-order events do nothing', () => {
  const r = run();
  assert.equal(r.m.send('SWAP'), false);
  assert.equal(r.m.send('UNLOCK'), true);
  assert.equal(r.m.send('UNLOCK'), false);
  assert.equal(r.m.pendingTimers, 1);
  r.s.advance(10000);
  assert.equal(r.m.send('SWAP'), true);
  assert.equal(r.m.send('SWAP'), false);
  assert.equal(r.m.ctx.tenant, GHOST); // swapped once, not twice
});

test('replay mid-run restores context and clears timers', () => {
  const r = run();
  r.m.send('UNLOCK');
  r.s.advance(500);
  assert.equal(r.m.send('REPLAY'), true);
  assert.equal(r.m.state, 'locked');
  assert.equal(r.m.ctx.doorOpen, false);
  assert.equal(r.m.ctx.clause1, 'LOCKED');
  assert.equal(r.s.size, 0);
  r.s.advance(20000);
  assert.equal(r.m.state, 'locked');
  assert.equal(r.m.send('REPLAY'), false);
});

test('replay after done restores signatures', () => {
  const r = run();
  toGhost(r); r.m.send('SWAP'); r.s.advance(10000);
  r.m.send('REPLAY');
  assert.equal(r.m.ctx.tenant, PLAYER);
  assert.equal(r.m.ctx.stamped, false);
  assert.equal(r.m.ctx.ghostVisible, false);
  assert.equal(r.s.size, 0);
});

test('blockedActor names exactly the TENANT, or nobody before clause 2', () => {
  assert.equal(blockedActor({ clause2Visible: false, tenant: PLAYER }), null);
  assert.equal(blockedActor({ clause2Visible: true, tenant: PLAYER }), PLAYER);
  assert.equal(blockedActor({ clause2Visible: true, tenant: GHOST }), GHOST);
});

test('try the door: tenant (player) is blocked, then both actions are available again', () => {
  const r = run();
  toGhost(r);
  assert.equal(r.m.send('TRY'), true);
  assert.equal(r.m.state, 'trying');
  assert.equal(r.m.ctx.tries, 1);
  assert.equal(r.m.ctx.blocked, null);
  assert.equal(r.m.send('TRY'), false);   // repeated input ignored
  assert.equal(r.m.send('SWAP'), false);  // swap disabled while trying
  r.s.advance(1200);
  assert.equal(r.m.state, 'tryBumped');
  assert.equal(r.m.ctx.blocked, PLAYER);
  assert.equal(r.m.send('TRY'), false);
  r.s.advance(1000);
  assert.equal(r.m.state, 'ghost');
  assert.equal(r.m.ctx.tenant, PLAYER);   // roles unchanged by a try
  assert.equal(r.m.ctx.blocked, PLAYER);  // note stays until swap
  assert.equal(r.m.send('TRY'), true);    // can try again
  assert.equal(r.m.ctx.tries, 2);
});

test('try then swap: ghost is blocked, player passes, stamped', () => {
  const r = run();
  toGhost(r);
  r.m.send('TRY'); r.s.advance(5000);
  assert.equal(r.m.state, 'ghost');
  assert.equal(r.m.send('SWAP'), true);
  assert.equal(r.m.ctx.blocked, null);    // cleared by swap
  assert.equal(r.m.ctx.tenant, GHOST);
  r.s.advance(1000);
  assert.equal(r.m.state, 'escaping');
  r.s.advance(1500);
  assert.equal(r.m.state, 'bumped');
  assert.equal(r.m.ctx.blocked, GHOST);
  assert.equal(blocksActor(r.m.ctx, PLAYER), false);
  r.s.advance(5000);
  assert.equal(r.m.state, 'done');
  assert.equal(r.m.ctx.stamped, true);
});

test('replay during a try clears timers, tries and blocked', () => {
  for (const wait of [300, 1200]) {          // during trying, during tryBumped
    const r = run();
    toGhost(r);
    r.m.send('TRY'); r.s.advance(wait);
    assert.equal(r.m.send('REPLAY'), true);
    assert.equal(r.m.state, 'locked');
    assert.equal(r.m.ctx.tries, 0);
    assert.equal(r.m.ctx.blocked, null);
    assert.equal(r.s.size, 0);
    r.s.advance(20000);
    assert.equal(r.m.state, 'locked');
  }
});

test('try is rejected before the ghost appears and after the swap', () => {
  const r = run();
  assert.equal(r.m.send('TRY'), false);
  r.m.send('UNLOCK');
  assert.equal(r.m.send('TRY'), false);
  r.s.advance(10000);
  r.m.send('SWAP');
  assert.equal(r.m.send('TRY'), false);
});
