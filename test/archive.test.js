import test from 'node:test';
import assert from 'node:assert/strict';
import { sim } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { SPOTS } from '../src/world/layout.js';
import { solidsFor, createGrid } from '../src/world/nav.js';
import { objectsOn, actionsFor } from '../src/world/objects.js';

// the lobby with the diary opened (candy, cat, tile, code 1031)
function toLobbyWithKey(opts) {
  const t = sim(opts);
  t.w.calm = true;
  t.m.send('UNLOCK'); t.until('ghost'); t.m.send('SWAP'); t.until('lit');
  t.m.send('LIGHTS_OFF'); t.until('dark'); t.m.send('SNEAK'); t.until('desk');
  return t;
}
const getKey = (t) => {
  t.m.send('INSPECT', { id: 'candy' });
  t.m.send('USE', { item: 'candy', on: 'cat1' });
  t.m.send('INSPECT', { id: 'tile1' });
  assert.ok(t.m.send('CODE', { item: 'diary', code: '1031' }));
};

test('V5.4b: the diary holds the B1 key; without it the hatch stays shut', () => {
  const t = toLobbyWithKey();
  assert.equal(t.m.send('DESCEND_B1'), false, 'no key');
  assert.deepEqual(actionsFor('hatch1', t.m.state, t.m.ctx), []);
  getKey(t);
  assert.ok(t.m.ctx.items.includes('b1key'));
  assert.equal(actionsFor('hatch1', t.m.state, t.m.ctx)[0].event, 'DESCEND_B1');
});

test('V5.4b: down to the archive, find the 1987 lease, burn it: the true ending', () => {
  const t = toLobbyWithKey();
  getKey(t);
  assert.ok(t.m.send('DESCEND_B1'));
  assert.ok(t.until('archive', 8000));
  assert.equal(t.m.ctx.floor, 0);
  assert.equal(t.P.floor, 0);
  assert.ok(t.G.present && t.G.floor === 0, 'the ghost is waiting by the fire');
  assert.equal(t.m.ctx.checkpoint.state, 'archive');
  assert.equal(t.m.send('BURN'), false, 'nothing to burn yet');
  t.m.send('INSPECT', { id: 'cabinet0' });
  assert.ok(t.m.ctx.items.includes('lease1987') && t.m.ctx.evidence.includes('lease1987'));
  assert.ok(t.m.send('BURN'));
  assert.ok(t.until('burning', 9000), 'you walk to the boiler');
  assert.ok(Math.hypot(t.P.x - SPOTS.boiler0[0], t.P.z - SPOTS.boiler0[1]) < 0.2);
  assert.ok(t.until('trueDone', 12000));
  assert.ok(t.m.ctx.burned && !t.m.ctx.items.includes('lease1987'));
  t.m.send('REPLAY');
  assert.equal(t.m.ctx.burned, false);
});

test('V5.4b: the clock still runs in B1; caught there brings you back to the foot of the ladder', () => {
  const t = toLobbyWithKey();
  getKey(t);
  t.m.send('DESCEND_B1'); t.until('archive', 8000);
  const e = t.m.ctx.elapsed;
  t.ticks(1000);
  assert.ok(t.m.ctx.elapsed > e);
  t.P.x = 3; t.P.z = 4;
  for (let i = 0; i < CONFIG.hunt.lives; i++) { t.ticks(CONFIG.hunt.grace + 50); t.m.send('HURT'); }
  assert.ok(t.until('archive', 6000));
  assert.ok(Math.hypot(t.P.x - SPOTS.start0[0], t.P.z - SPOTS.start0[1]) < 0.2);
});

test('V5.4b: every archive object can be reached from the ladder', () => {
  const g = createGrid(solidsFor(0), CONFIG.player.radius);
  for (const o of objectsOn(0).filter((x) => !x.follows)) assert.ok(g.path(SPOTS.start0, [(o.rect[0] + o.rect[2]) / 2, (o.rect[1] + o.rect[3]) / 2]), o.id);
  assert.ok(g.path(SPOTS.start0, SPOTS.boiler0));
});
