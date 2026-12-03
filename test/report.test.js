import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from './helpers.js';
import { INSIGHTS, QUESTIONS, notebook } from '../src/clues.js';
import { nightReport, ACHIEVEMENTS, COLLECTABLE, readEarned } from '../src/report.js';

// a complete night that finds everything, at the machine level
function perfectNight() {
  const t = run({ prologue: true, start: 'title' });
  const m = t.m, go = (s) => t.s.until(m, s);
  const look = (...ids) => ids.forEach((id) => m.send('INSPECT', { id }));
  m.send('NEW_GAME');
  look('cat4', 'ticket4');
  m.send('LEAVE_BALL'); go('locked');
  look('cat3', 'underbed', 'pumpkin313', 'pumpkin313');
  m.send('UNLOCK'); go('ghost');
  m.send('NOTE', { id: 'mimicFound' });
  look('falseNote');
  m.send('SWAP'); go('lit');
  look('lamp213', 'lamp213', 'cat2', 'vent213');
  m.send('LIGHTS_OFF'); go('dark'); m.send('SNEAK'); go('desk');
  look('board', 'desk', 'desk', 'candy');
  m.send('USE', { item: 'candy', on: 'cat1' });
  look('tile1');
  m.send('CODE', { item: 'diary', code: '1031' });
  m.send('DESCEND_B1'); go('archive');
  look('cabinet0');
  m.send('CLIMB'); go('desk');
  assert.equal(m.ctx.floor, 1, 'back up in the lobby');
  m.send('SIGN'); go('done');
  for (const i of INSIGHTS) assert.ok(m.send('COMBINE', { ids: i.needs }), `insight ${i.id}`);
  return m;
}

test('content: every question has an insight that answers it, and every insight is reachable in one night', () => {
  const answered = new Set(INSIGHTS.map((i) => i.answers).filter(Boolean));
  for (const q of QUESTIONS) assert.ok(answered.has(q.id), q.id);
  const m = perfectNight();
  const missing = COLLECTABLE.filter((id) => !m.ctx.evidence.includes(id));
  assert.deepEqual(missing, [], 'every collectable piece of evidence found');
  assert.ok(notebook(m.ctx).questions.every((q) => q.answered));
});

test('night report: rows for the ending, and the achievements the night earned', () => {
  const m = perfectNight();
  const r = nightReport(m.ctx, 'done');
  assert.equal(r.ending.id, 'checkedOut');
  assert.ok(r.rows.some(([k, v]) => k === 'Evidence' && v === `${COLLECTABLE.length} / ${COLLECTABLE.length}`));
  for (const id of ['checkedOut', 'caseClosed', 'everyScrap', 'catFriend']) assert.ok(r.earned.includes(id), id);
  assert.ok(!r.earned.includes('trueCheckout'));
  assert.equal(nightReport(m.ctx, 'lit'), null, 'only at an ending');
});

test('achievements: each one has a way to be earned; stored lists are cleaned', () => {
  const ends = ['done', 'trueDone', 'expired'];
  const base = { mode: 'hunt', hits: 0, elapsed: 0, deaths: 0, insights: INSIGHTS.map((i) => i.id), evidence: COLLECTABLE, cat: { 4: true, 3: true, 2: true, 1: true }, solved: { dance4: true } };
  for (const a of ACHIEVEMENTS) {
    const ok = ends.some((e) => a.test(base, e) || a.test({ ...base, mode: 'story' }, e));
    assert.ok(ok, a.id);
  }
  assert.deepEqual(readEarned('["early","nope","early"]'), ['early']);
  assert.deepEqual(readEarned('broken'), []);
});
