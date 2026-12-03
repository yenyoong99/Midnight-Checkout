import test from 'node:test';
import assert from 'node:assert/strict';
import { strangeness, clockMode, scrawlShown, mirrorFrame, MIRROR, shadowFloor, shadowAt, SHADOW_PATHS, outroLines, SCRAWL } from '../src/anomalies.js';
import { solidsFor } from '../src/world/nav.js';
import { OBJECT_BY_ID } from '../src/world/objects.js';
import { sim } from './helpers.js';

test('R30.5: the hotel only grows stranger along the story', () => {
  const path = ['title', 'locked', 'unlocking', 'scare', 'ghost', 'revenge', 'falling', 'lit', 'dark', 'relit', 'descending', 'desk', 'signing', 'done'];
  const levels = path.map(strangeness);
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] >= levels[i - 1], `${path[i - 1]} -> ${path[i]}`);
  assert.equal(strangeness('title'), 0);
  assert.equal(strangeness('done'), 3);
});

test('R18.4: the 313 clock is stuck, then runs backwards after the face, then forwards in the outro', () => {
  assert.equal(clockMode('locked'), 'stuck');
  assert.equal(clockMode('ghost'), 'backwards');
  assert.equal(clockMode('lit'), 'stuck');
  assert.equal(clockMode('done'), 'forwards');
});

test('R18.3: the mirror is deterministic: you, then your back after one look, a face behind you in the dark', () => {
  const near = { floor: 2, x: MIRROR.x + 1, z: MIRROR.z };
  const far = { floor: 2, x: 6, z: 1 };
  assert.equal(mirrorFrame('lit', { inspected: {} }, near), 'you');
  assert.equal(mirrorFrame('lit', { inspected: { mirror213: 1 } }, near), 'back');
  assert.equal(mirrorFrame('lit', { inspected: {} }, far), 'empty');
  assert.equal(mirrorFrame('dark', { inspected: {} }, near), 'ghost');
  assert.equal(mirrorFrame('dark', { inspected: {} }, far), 'eyes');
  assert.equal(mirrorFrame('locked', { inspected: {} }, { ...near, floor: 3 }), 'empty');
});

test('R18.4: writing on the wall appears in the dark, can be inspected then, and is gone after Replay', () => {
  assert.ok(!scrawlShown('lit') && scrawlShown('dark') && scrawlShown('relit') && !scrawlShown('locked'));
  const t = sim();
  t.m.send('UNLOCK'); t.until('ghost'); t.m.send('SWAP'); t.until('lit');
  assert.equal(t.m.send('INSPECT', { id: 'scrawl213' }), false, 'nothing written while lit');
  t.m.send('LIGHTS_OFF'); t.until('dark');
  assert.ok(t.m.send('INSPECT', { id: 'scrawl213' }), 'readable in the dark');
  t.m.send('REPLAY');
  assert.equal(t.m.ctx.inspected.scrawl213, undefined);
  // it is on the wall, clear of the door, and adds nothing solid
  const o = OBJECT_BY_ID.scrawl213;
  assert.ok(o.rect[0] > 2.6 + 0.3, 'clear of the 213 door');
  assert.ok(!solidsFor(2).some(({ r: [x0, z0, x1, z1] }) => SCRAWL.x > x0 && SCRAWL.x < x1 && 0.5 > z0 && 0.5 < z1));
});

test('R26.7: a shadow crosses the room on its own, fades at both ends, only where no ghost haunts', () => {
  assert.equal(shadowFloor('ghost'), 3);
  assert.equal(shadowFloor('desk'), 1);
  assert.equal(shadowFloor('lit'), null, '213 has the Floater');
  assert.equal(shadowFloor('scare'), null, 'not during a beat');
  for (const f of [3, 1]) {
    const p = SHADOW_PATHS[f];
    assert.equal(shadowAt(f, p.dur + 10), null, 'waits between crossings');
    assert.ok(shadowAt(f, 1).opacity < 0.01 && shadowAt(f, p.dur / 2).opacity > 0.5);
    for (let t = 0; t <= p.dur; t += 200) { const s = shadowAt(f, t); assert.ok(s.x >= 0 && s.x <= 7 && s.z >= 0 && s.z <= 7); }
  }
});

test('R30.6: the outro card names the date, and its last line depends on what you found', () => {
  const plain = outroLines({ evidence: [], insights: [] });
  assert.deepEqual(plain.slice(0, 2), ['HOTEL MIDNIGHT', 'OCTOBER 31, 1987']);
  assert.match(plain[2], /photograph/);
  assert.match(outroLines({ evidence: ['ghostPhoto', 'missingReport'], insights: [] })[2], /found out who/);
});
