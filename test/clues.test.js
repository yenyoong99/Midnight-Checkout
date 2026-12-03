import test from 'node:test';
import assert from 'node:assert/strict';
import { EVIDENCE, ITEMS, INSIGHTS, QUESTIONS, combine, notebook } from '../src/clues.js';
import { OBJECTS, objectsOn } from '../src/world/objects.js';
import { SPOTS } from '../src/world/layout.js';
import { run, sim } from './helpers.js';

const inspect = (m, id, times = 1) => { let ok = true; for (let i = 0; i < times; i++) ok = m.send('INSPECT', { id }) && ok; return ok; };
const walkTo = (t, x, z) => { t.P.x = x; t.P.z = z; t.tick(); };

test('data: every clue reference points at real evidence and items', () => {
  for (const i of INSIGHTS) for (const id of i.needs) assert.ok(EVIDENCE[id], `${i.id} needs ${id}`);
  const ctx = { cat: { 3: true, 2: true, 1: true }, items: ['candy'], signed: false, lights: 'ON', tenant: 'player' };
  for (const o of OBJECTS) {
    for (const n of [1, 2]) {
      const f = o.finds?.({ state: 'locked', ctx, n }) ?? {};
      for (const e of [].concat(f.evidence ?? [])) assert.ok(EVIDENCE[e], `${o.id} finds ${e}`);
      for (const it of [].concat(f.items ?? [])) assert.ok(ITEMS[it], `${o.id} gives ${it}`);
    }
  }
  for (const f of [3, 2, 1]) assert.ok(objectsOn(f).some((o) => o.npc), `black cat on floor ${f}`);
});

test('combine: only an exact set counts; order does not matter; wrong sets give nothing', () => {
  assert.equal(combine(['registration', 'carving']).id, 'ballGuest');
  assert.equal(combine(['carving', 'registration']).id, 'ballGuest');
  assert.equal(combine(['carving']), null);
  assert.equal(combine(['carving', 'registration', 'newspaper']), null);
  assert.equal(combine(['lease313', 'newspaper']), null);
});

test('inspecting twice finds evidence and items; the notebook fills in by itself', () => {
  const r = run();
  inspect(r.m, 'pumpkin313');
  assert.deepEqual(r.m.ctx.evidence, []);
  inspect(r.m, 'pumpkin313');
  assert.deepEqual(r.m.ctx.evidence, ['carving']);
  inspect(r.m, 'bed', 2);
  assert.deepEqual(r.m.ctx.items, ['keytag']);
  inspect(r.m, 'bed');
  assert.deepEqual(r.m.ctx.items, ['keytag'], 'no duplicates');
  const nb = notebook(r.m.ctx);
  assert.equal(nb.evidence[0].title, EVIDENCE.carving.title);
  assert.ok(nb.dates.includes('Oct 31, 1987'));
  assert.equal(nb.questions.length, QUESTIONS.length);
});

test('hidden clue: under the bed cannot be inspected until the cat leads you there', () => {
  const r = run();
  assert.equal(inspect(r.m, 'underbed'), false);
  inspect(r.m, 'cat3');
  assert.equal(r.m.ctx.cat[3], true);
  assert.equal(inspect(r.m, 'underbed'), true);
  assert.ok(r.m.ctx.evidence.includes('registration'));
  inspect(r.m, 'pumpkin313', 2);
  assert.equal(r.m.send('COMBINE', { ids: ['carving', 'registration'] }), true);
  assert.deepEqual(r.m.ctx.insights, ['ballGuest']);
  assert.equal(r.m.send('COMBINE', { ids: ['carving', 'registration'] }), false, 'already known');
  assert.equal(r.m.send('COMBINE', { ids: ['carving', 'lease313'] }), false, 'not held / not a match');
  assert.equal(notebook(r.m.ctx).questions.find((q) => q.id === 'who').answered, true);
});

test('lease history, sightings and observations are recorded by the story itself', () => {
  const r = run();
  r.m.send('UNLOCK'); r.s.until(r.m, 'ghost');
  r.m.send('TRY'); r.s.until(r.m, 'ghost');
  r.m.send('SWAP'); r.s.until(r.m, 'lit');
  r.m.send('LIGHTS_OFF'); r.s.until(r.m, 'dark');
  r.m.send('EXIT'); r.s.until(r.m, 'desk');
  r.m.send('SIGN'); r.s.until(r.m, 'done');
  const c = r.m.ctx;
  assert.deepEqual(c.history.map((h) => h.who), ['guest', 'ghost', 'guest', 'ghost', 'ghost', 'guest', 'ghost', 'guest', 'ghost']);
  assert.match(c.history[0].text, /LOCKED → UNLOCKED/);
  assert.match(c.history.at(-1).text, /313 · Ghost · tonight · never/);
  assert.ok(c.evidence.includes('lease313') && c.evidence.includes('lease213') && c.evidence.includes('ledgerRecord') && c.evidence.includes('ghostEntry'));
  assert.ok(c.sightings.length >= 4);
  assert.ok(c.observations.some((o) => /blocks whoever holds TENANT/.test(o)));
  assert.equal(r.m.send('COMBINE', { ids: ['missingReport', 'ledgerRecord', 'ghostEntry'] }), false, 'needs the report first');
});

test('candy for the cat, the loose tile, and the diary code (a password clue)', () => {
  const r = run();
  r.m.send('UNLOCK'); r.s.until(r.m, 'ghost');
  r.m.send('SWAP'); r.s.until(r.m, 'lit');
  r.m.send('LIGHTS_OFF'); r.s.until(r.m, 'dark');
  r.m.send('EXIT'); r.s.until(r.m, 'desk');
  assert.equal(r.m.send('USE', { item: 'candy', on: 'cat1' }), false, 'no candy yet');
  assert.equal(inspect(r.m, 'tile1'), false, 'tile hidden');
  inspect(r.m, 'candy');
  assert.deepEqual(r.m.ctx.items, ['candy']);
  assert.equal(r.m.send('USE', { item: 'candy', on: 'cat1' }), true);
  assert.deepEqual(r.m.ctx.items, [], 'the cat took it');
  assert.equal(r.m.ctx.cat[1], true);
  inspect(r.m, 'tile1');
  assert.ok(r.m.ctx.items.includes('diary') && r.m.ctx.evidence.includes('diaryLocked'));
  assert.equal(r.m.send('CODE', { item: 'diary', code: '0000' }), false);
  assert.equal(r.m.send('CODE', { item: 'diary', code: '1031' }), true);
  assert.ok(r.m.ctx.evidence.includes('staffDiary'));
  assert.equal(r.m.send('CODE', { item: 'diary', code: '1031' }), false, 'once');
  // Replay forgets everything found (R12, R27.8)
  r.m.send('REPLAY');
  const c = r.m.ctx;
  assert.deepEqual([c.evidence, c.items, c.insights, c.history, c.cat], [[], [], [], [], { 4: false, 3: false, 2: false, 1: false }]);
});

test('investigation is never needed: the story still ends without a single clue (R12.5)', () => {
  const r = run();
  r.m.send('UNLOCK'); r.s.until(r.m, 'ghost');
  r.m.send('SWAP'); r.s.until(r.m, 'lit');
  r.m.send('LIGHTS_OFF'); r.s.until(r.m, 'dark');
  r.m.send('SNEAK'); r.s.until(r.m, 'desk');
  r.m.send('SIGN'); r.s.until(r.m, 'done');
  assert.equal(r.m.state, 'done');
  assert.deepEqual(r.m.ctx.items, []);
});

test('world: the cat trots to its spot, and only then is the hidden clue in reach', () => {
  const t = sim();
  const k = t.w.bodies.cat;
  assert.deepEqual([k.x, k.z, k.floor, k.present], [...SPOTS.catSit[3], 3, true]);
  walkTo(t, SPOTS.catSit[3][0] + 0.5, SPOTS.catSit[3][1]);
  assert.equal(t.w.focus?.id, 'cat3');
  walkTo(t, 2.4, 2.0);
  assert.notEqual(t.w.focus?.id, 'underbed', 'not discoverable yet');
  const opened = [];
  t.w.onInteract = (id) => { opened.push(id); t.m.send('INSPECT', { id }); };
  walkTo(t, SPOTS.catSit[3][0] + 0.5, SPOTS.catSit[3][1]);
  t.w.interact();
  t.ticks(4000);
  assert.ok(Math.hypot(k.x - SPOTS.catSpot[3][0], k.z - SPOTS.catSpot[3][1]) < 0.05, 'cat at its spot');
  walkTo(t, 2.45, 2.0);
  assert.equal(t.w.focus?.id, 'underbed');
  t.m.send('UNLOCK');
  assert.equal(t.m.send('REPLAY'), true);
  assert.deepEqual([k.x, k.z], SPOTS.catSit[3], 'replay puts the cat back');
});
