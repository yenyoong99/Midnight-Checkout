import test from 'node:test';
import assert from 'node:assert/strict';
import { createMachine } from '../src/machine.js';
import { blocksActor, PLAYER, GHOST, landlordOf } from '../src/rules.js';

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
