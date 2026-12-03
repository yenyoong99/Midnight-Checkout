import test from 'node:test';
import assert from 'node:assert/strict';
import { run, sim } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { PUZZLES, isRight, HINT_AFTER } from '../src/puzzles.js';
import { describe as describeObj, actionsFor } from '../src/world/objects.js';

const hunt = () => { const t = run({ start: 'title', puzzles: true }); t.m.send('NEW_GAME'); return t; };
const story = () => { const t = run({ start: 'title', puzzles: true }); t.m.send('NEW_GAME', { mode: 'story' }); return t; };
const toGhost = (t) => { t.m.send('UNLOCK'); t.s.until(t.m, 'ghost'); };

test('R34: answers are checked loosely (spaces, case), and only the right ones count', () => {
  assert.ok(isRight('drawer313', ' 1202 ') && isRight('drawer313', '0002') && !isRight('drawer313', '1031'));
  assert.ok(isRight('fuse213', 'c') && !isRight('fuse213', 'A'));
  assert.ok(isRight('sign1', [2, 1, 0, 3, 6, 7, 8, 5, 4]) && !isRight('sign1', [0, 1, 2]));
});

test('R34 313: in Hunt mode you cannot swap signatures until the drawer gives you the pen', () => {
  const t = hunt();
  toGhost(t);
  assert.equal(t.m.send('SWAP'), false, 'no pen');
  assert.equal(t.m.send('PUZZLE', { id: 'drawer313', answer: '1111' }), 'wrong');
  assert.equal(t.m.send('PUZZLE', { id: 'fuse213', answer: 'C' }), false, 'not on this floor');
  assert.equal(t.m.send('PUZZLE', { id: 'drawer313', answer: '1202' }), 'solved');
  assert.ok(t.m.ctx.items.includes('pen'));
  assert.equal(t.m.send('PUZZLE', { id: 'drawer313', answer: '1202' }), false, 'already open');
  assert.ok(t.m.send('SWAP'));
});

test('R34 213: the fuse box; a wrong circuit lets the ghost see you and costs a candle', () => {
  const t = hunt();
  toGhost(t);
  t.m.send('PUZZLE', { id: 'drawer313', answer: '1202' });
  t.m.send('SWAP'); t.s.until(t.m, 'lit');
  assert.equal(t.m.send('LIGHTS_OFF'), false);
  assert.equal(t.m.send('PUZZLE', { id: 'fuse213', answer: 'A' }), 'wrong');
  assert.equal(t.m.ctx.lives, CONFIG.hunt.lives - 1);
  assert.equal(t.m.send('PUZZLE', { id: 'fuse213', answer: 'C' }), 'solved');
  assert.ok(t.m.send('LIGHTS_OFF'));
});

test('R34 lobby: Sign out waits for the 1987 signature; hints after three misses; the floor checkpoint keeps it solved', () => {
  const t = sim({ puzzles: true });
  // sim starts in Hunt mode at 313
  t.m.send('UNLOCK'); t.until('ghost');
  t.m.send('PUZZLE', { id: 'drawer313', answer: '0002' });
  t.m.send('SWAP'); t.until('lit');
  t.m.send('PUZZLE', { id: 'fuse213', answer: 'C' });
  t.m.send('LIGHTS_OFF'); t.until('dark'); t.m.send('SNEAK'); t.until('desk');
  assert.equal(t.m.send('SIGN'), false);
  for (let i = 0; i < HINT_AFTER; i++) t.m.send('PUZZLE', { id: 'sign1', answer: [0, 1, 2] });
  assert.equal(t.m.ctx.fails.sign1, HINT_AFTER);
  assert.equal(t.m.ctx.lives, CONFIG.hunt.lives, 'a wrong signature does not hurt');
  // the guide shows after reading the ledger twice
  assert.ok(!PUZZLES.sign1.guide(t.m.ctx));
  t.m.send('INSPECT', { id: 'ledger' }); t.m.send('INSPECT', { id: 'ledger' });
  assert.ok(PUZZLES.sign1.guide(t.m.ctx));
  assert.match(describeObj('ledger', t.m.state, t.m.ctx), /pressed deep into the paper/);
  assert.equal(t.m.send('PUZZLE', { id: 'sign1', answer: [2, 1, 0, 3, 6, 7, 8, 5, 4] }), 'solved');
  assert.deepEqual(actionsFor('ledger', t.m.state, t.m.ctx), [], 'no puzzle button once solved');
  // caught after solving: the lobby checkpoint keeps it solved
  for (let i = 0; i < CONFIG.hunt.lives; i++) { t.ticks(CONFIG.hunt.grace + 50); t.m.send('HURT'); }
  assert.ok(t.until('desk', 15000));
  assert.ok(t.m.ctx.solved.sign1);
  t.m.send('SIGN');
  assert.ok(t.until('done', 20000));
  t.m.send('REPLAY');
  assert.deepEqual(t.m.ctx.solved, {}, 'Replay resets the puzzles');
});

test('R34.4: Story mode keeps the lease-only path and shows no puzzle buttons', () => {
  const t = story();
  toGhost(t);
  assert.deepEqual(actionsFor('phone313', t.m.state, t.m.ctx), []);
  assert.ok(t.m.send('SWAP'));
  assert.equal(t.m.send('PUZZLE', { id: 'drawer313', answer: '1202' }), false);
});
