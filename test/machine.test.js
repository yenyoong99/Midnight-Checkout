import test from 'node:test';
import assert from 'node:assert/strict';
import { blocksActor, blockedActor, ghostSees, stoppedActor, PLAYER, GHOST, landlordOf, SIGHT_RANGE } from '../src/rules.js';
import { T } from '../src/timing.js';
import { FREE, SHOTS } from '../src/machine.js';
import { run } from './helpers.js';

const SEEN = { dist: 3.7, clear: true };
const toGhost = (r) => { r.m.send('UNLOCK'); r.s.until(r.m, 'ghost'); };
const toLit = (r) => { toGhost(r); r.m.send('SWAP'); r.s.until(r.m, 'lit'); r.m.send('SEEN', SEEN); };
const toDark = (r) => { toLit(r); r.m.send('LIGHTS_OFF'); r.s.until(r.m, 'dark'); };
const toDesk = (r) => { toDark(r); r.m.send('SNEAK'); r.s.until(r.m, 'desk'); };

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

test('sight rule: lights, line of sight, distance and room all count', () => {
  const lit = { floor: 2, lights: 'ON', view: SEEN };
  assert.equal(ghostSees(lit), true);
  assert.equal(ghostSees({ ...lit, lights: 'OFF' }), false);
  assert.equal(ghostSees({ ...lit, view: { dist: 2, clear: false } }), false, 'blocked line of sight');
  assert.equal(ghostSees({ ...lit, view: { dist: SIGHT_RANGE + 0.5, clear: true } }), false, 'too far');
  assert.equal(ghostSees({ ...lit, floor: 3 }), false, 'only in Room 213');
  assert.equal(stoppedActor(lit), PLAYER);
  assert.equal(stoppedActor({ ...lit, lights: 'OFF' }), null);
});

// ---- full runs (machine only; walk-driven steps use their fallback timers)
test('direct run visits every floor in order and ends in done', () => {
  const r = run();
  toDesk(r);
  r.m.send('SIGN');
  r.s.until(r.m, 'done');
  assert.deepEqual(r.seen, [
    'unlocking', 'writing', 'scare', 'ghost', 'swapping', 'escaping', 'bumped', 'revenge', 'falling',
    'landing', 'writing2', 'lit', 'sneaking', 'dark', 'creeping', 'relit', 'descending',
    'lobby', 'desk', 'toDesk', 'signing', 'leaving', 'outro', 'done',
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
  r.s.until(r.m, 'dark');
  r.m.send('EXIT');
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

test('walk with no line of sight: the rule lets you through and nothing stops you', () => {
  const r = run();
  toLit(r);
  r.m.send('SEEN', { dist: 2, clear: false });
  r.m.send('WALK');
  r.s.until(r.m, 'lit');
  assert.equal(r.m.ctx.stopped, null);
  assert.ok(!r.seen.includes('stopped'));
});

test('213 counter-edit waits for the exit: lights stay OFF in the dark until EXIT', () => {
  const r = run();
  toDark(r);
  r.s.advance(60000);
  assert.equal(r.m.state, 'dark', 'no timer leaves the dark room');
  assert.equal(r.m.ctx.lights, 'OFF');
  assert.equal(r.m.send('EXIT'), true);
  assert.equal(r.m.state, 'relit');
  assert.equal(r.m.ctx.lights, 'ON');
});

// ---- input safety
test('out-of-order and repeated events are ignored', () => {
  const r = run();
  for (const e of ['SWAP', 'TRY', 'WALK', 'LIGHTS_OFF', 'SIGN', 'EXIT', 'SNEAK', 'AT_DESK', 'TRY_BUMP', 'REPLAY']) assert.equal(r.m.send(e), false, e);
  r.m.send('UNLOCK');
  assert.equal(r.m.send('UNLOCK'), false);
  r.s.until(r.m, 'scare');
  assert.equal(r.m.send('SWAP'), false); // no actions during the scare
  assert.equal(r.m.send('SCARE_DONE'), true); // completion events are accepted once, from timer or world
  assert.equal(r.m.send('SCARE_DONE'), false);
  r.m.send('SWAP');
  assert.equal(r.m.send('SWAP'), false);
  assert.equal(r.m.ctx.tenant, GHOST);
  r.s.until(r.m, 'lit');
  assert.equal(r.m.send('TRY'), false);
  r.m.send('LIGHTS_OFF');
  assert.equal(r.m.send('LIGHTS_OFF'), false);
  r.s.until(r.m, 'dark');
  r.m.send('EXIT');
  assert.equal(r.m.send('EXIT'), false);
  r.s.until(r.m, 'desk');
  assert.equal(r.m.send('SIGN'), true);
  assert.equal(r.m.send('SIGN'), false);
});

test('inspect: only in free states, only objects on the current floor, counted per run', () => {
  const r = run();
  assert.equal(r.m.send('INSPECT', { id: 'clock313' }), true);
  assert.equal(r.m.send('INSPECT', { id: 'clock313' }), true);
  assert.equal(r.m.ctx.inspected.clock313, 2);
  assert.equal(r.m.send('INSPECT', { id: 'ledger' }), false, 'ledger is in the lobby');
  assert.equal(r.m.send('INSPECT', { id: 'nope' }), false);
  r.m.send('UNLOCK');
  r.s.until(r.m, 'scare');
  assert.equal(r.m.send('INSPECT', { id: 'bed' }), false, 'not during the scare');
  r.m.send('REPLAY');
  assert.deepEqual(r.m.ctx.inspected, {});
  assert.deepEqual([...FREE].sort(), ['archive', 'ball', 'dark', 'desk', 'ghost', 'lit', 'locked', 'unlocking', 'writing']);
});

// ---- replay
test('replay from any state restores the start and clears timers', () => {
  const paths = {
    unlocking: [], scare: [], trying: ['TRY'], tryBumped: ['TRY'], revenge: ['SWAP'], falling: ['SWAP'], landing: ['SWAP'],
    walking: ['SWAP', 'lit', 'WALK'], stopped: ['SWAP', 'lit', 'WALK'], sneaking: ['SWAP', 'lit', 'LIGHTS_OFF'], dark: ['SWAP', 'lit', 'LIGHTS_OFF'],
    creeping: ['SWAP', 'lit', 'LIGHTS_OFF', 'dark', 'SNEAK'], relit: ['SWAP', 'lit', 'LIGHTS_OFF', 'dark', 'EXIT'],
    lobby: ['SWAP', 'lit', 'LIGHTS_OFF', 'dark', 'EXIT'], toDesk: ['SWAP', 'lit', 'LIGHTS_OFF', 'dark', 'EXIT', 'desk', 'SIGN'],
    signing: ['SWAP', 'lit', 'LIGHTS_OFF', 'dark', 'EXIT', 'desk', 'SIGN'], outro: ['SWAP', 'lit', 'LIGHTS_OFF', 'dark', 'EXIT', 'desk', 'SIGN'],
    done: ['SWAP', 'lit', 'LIGHTS_OFF', 'dark', 'EXIT', 'desk', 'SIGN'],
  };
  for (const [stop, steps] of Object.entries(paths)) {
    const r = run();
    r.m.send('UNLOCK');
    if (stop !== 'unlocking') {
      r.s.until(r.m, ['scare'].includes(stop) ? 'scare' : 'ghost');
      for (const st of steps) {
        if (/^[a-z]/.test(st)) { r.s.until(r.m, st); if (st === 'lit') r.m.send('SEEN', SEEN); } else r.m.send(st);
      }
      r.s.until(r.m, stop);
    }
    assert.equal(r.m.state, stop, `reached ${stop}`);
    const runBefore = r.m.ctx.run;
    assert.equal(r.m.send('REPLAY'), true, stop);
    assert.equal(r.m.state, 'locked', stop);
    assert.equal(r.s.size, 0, `${stop}: no timers left`);
    const c = r.m.ctx;
    assert.equal(c.run, runBefore + 1);
    assert.deepEqual([c.floor, c.tenant, c.tries, c.walks, c.lights, c.blocked, c.stopped, c.signed, c.clause3Visible, c.ghostVisible, c.doorOpen],
      [3, PLAYER, 0, 0, 'ON', null, null, false, false, false, false], stop);
    r.s.advance(60000);
    assert.equal(r.m.state, 'locked', `${stop}: nothing restarts`);
  }
});

test('pause holds story timers and resume continues them', () => {
  const r = run();
  r.m.send('UNLOCK');
  r.m.pause();
  r.s.advance(10000);
  assert.equal(r.m.state, 'unlocking');
  r.m.resume();
  r.s.advance(T.unlocking + 10);
  assert.equal(r.m.state, 'writing');
});

// ---- R16/R28 warning, intro, title
test('intro: ENTER plays six shots in order, then the title; New Game starts Room 313', () => {
  const r = run({ start: 'warning' });
  for (const e of ['UNLOCK', 'SKIP', 'NEW_GAME', 'REPLAY']) assert.equal(r.m.send(e), false, `${e} before ENTER`);
  assert.equal(r.m.send('ENTER'), true);
  assert.equal(r.m.send('ENTER'), false);
  r.s.until(r.m, 'title');
  assert.deepEqual(r.seen, [...SHOTS, 'title']);
  const total = T.shotMoon + T.shotHotel + T.shotArrive + T.shotLobby + T.shotCorridor + T.shotTitle;
  assert.ok(total >= 20000 && total <= 30000, `intro lasts ${total} ms`);
  assert.equal(r.m.send('REPLAY'), false, 'no Replay on the title screen');
  assert.equal(r.m.send('NEW_GAME'), true);
  assert.equal(r.m.state, 'locked');
  assert.equal(r.s.size, 0);
  assert.equal(r.m.send('UNLOCK'), true);
});

test('intro: Skip from any shot goes to the title and cancels the shot timer', () => {
  for (const shot of SHOTS) {
    const r = run({ start: 'warning' });
    r.m.send('ENTER');
    r.s.until(r.m, shot);
    assert.equal(r.m.send('SKIP'), true, shot);
    assert.equal(r.m.state, 'title');
    assert.equal(r.s.size, 0, `${shot}: no timer left`);
    assert.equal(r.m.send('SKIP'), false);
  }
});

test('intro with reduced motion: every shot is still held for its minimum', () => {
  const r = run({ start: 'warning', getScale: () => 0.001 });
  r.m.send('ENTER');
  r.s.advance(T.shotMin - 100);
  assert.equal(r.m.state, 'introMoon');
  r.s.advance(200);
  assert.equal(r.m.state, 'introHotel');
  r.s.until(r.m, 'title');
  assert.ok(r.s.now() >= SHOTS.length * T.shotMin, `took ${r.s.now()} ms`);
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
