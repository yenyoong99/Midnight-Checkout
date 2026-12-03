import test from 'node:test';
import assert from 'node:assert/strict';
import { sim, run } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { DANCE, tileAt, tileCentre, tileName, SPOTS, FURNITURE } from '../src/world/layout.js';
import { solidsFor, createGrid } from '../src/world/nav.js';
import { objectsOn } from '../src/world/objects.js';

const ball = (opts = {}) => sim({ prologue: true, puzzles: true, start: 'title', ...opts });
const newGame = (t, mode) => { t.m.send('NEW_GAME', mode ? { mode } : undefined); };
const walkTo = (t, [x, z]) => { t.w.clickAt(x, z); t.ticks(3500); };

test('V5 4F: the dance floor has 16 named tiles, clear of furniture; the last dance is five neighbours', () => {
  assert.equal(tileName(0), 'A1');
  assert.equal(tileName(15), 'D4');
  assert.deepEqual(DANCE.steps.map(tileName), ['D2', 'C2', 'C3', 'B3', 'A3']);
  for (let i = 1; i < DANCE.steps.length; i++) {
    const [a, b] = [DANCE.steps[i - 1], DANCE.steps[i]];
    assert.equal(Math.abs(Math.floor(a / 4) - Math.floor(b / 4)) + Math.abs((a % 4) - (b % 4)), 1, 'neighbours');
  }
  const solids = solidsFor(4);
  for (let i = 0; i < 16; i++) {
    const [x, z] = tileCentre(i);
    assert.equal(tileAt(x, z), i);
    assert.ok(!FURNITURE[4].some(({ r }) => x > r[0] - 0.3 && x < r[2] + 0.3 && z > r[1] - 0.3 && z < r[3] + 0.3), `${tileName(i)} clear`);
  }
  // every ballroom object can be reached from the doors
  const g = createGrid(solids, CONFIG.player.radius);
  for (const o of objectsOn(4).filter((x) => !x.follows)) assert.ok(g.path(SPOTS.start4, [(o.rect[0] + o.rect[2]) / 2, (o.rect[1] + o.rect[3]) / 2]), o.id);
});

test('V5 4F: New Game opens in the ballroom; Hunt mode keeps the doors shut until the last dance', () => {
  const t = ball();
  newGame(t);
  assert.equal(t.m.state, 'ball');
  assert.equal(t.m.ctx.floor, 4);
  assert.equal(t.P.floor, 4);
  assert.equal(t.m.send('LEAVE_BALL'), false);
  // steps do not count before the gramophone plays
  t.m.send('STEP', { tile: DANCE.steps[0] });
  assert.equal(t.m.ctx.dance.progress, 0);
  t.m.send('INSPECT', { id: 'gramophone' });
  assert.equal(t.m.ctx.dance.played, 1);
});

test('V5 4F: dancing the five tiles by walking solves it; a wrong tile starts again', () => {
  const t = ball();
  t.w.calm = true;
  newGame(t);
  t.w.onInteract = (id) => t.m.send('INSPECT', { id });
  t.m.send('INSPECT', { id: 'gramophone' });
  const [first, second] = DANCE.steps;
  walkTo(t, [tileCentre(first)[0], 5.6]); // just below the floor
  walkTo(t, tileCentre(first));
  assert.equal(t.m.ctx.dance.progress, 1);
  walkTo(t, tileCentre(second));
  assert.equal(t.m.ctx.dance.progress, 2);
  walkTo(t, tileCentre(15)); // D4: wrong
  assert.equal(t.m.ctx.dance.progress, 0, 'start again');
  for (const s of DANCE.steps) walkTo(t, tileCentre(s));
  assert.ok(t.m.ctx.solved.dance4, JSON.stringify(t.m.ctx.dance));
  assert.ok(t.m.send('LEAVE_BALL'));
  assert.ok(t.until('locked', 9000), 'down the stairs to 313');
  assert.equal(t.m.ctx.floor, 3);
  assert.equal(t.P.floor, 3);
  assert.equal(t.m.ctx.checkpoint?.state, 'locked', 'a new checkpoint at 313');
});

test('V5 4F: Story mode can leave at once; Replay comes back to the ballroom; caught in the ballroom comes back to its doors', () => {
  const s = ball();
  newGame(s, 'story');
  assert.ok(s.m.send('LEAVE_BALL'));
  assert.ok(s.until('locked', 9000));
  s.m.send('UNLOCK');
  s.m.send('REPLAY');
  assert.equal(s.m.state, 'ball');
  assert.equal(s.P.floor, 4);
  assert.equal(s.m.send('REPLAY'), false, 'already at the start');
  const h = ball();
  newGame(h);
  h.m.send('INSPECT', { id: 'gramophone' });
  h.m.send('STEP', { tile: DANCE.steps[0] });
  for (let i = 0; i < CONFIG.hunt.lives; i++) { h.ticks(CONFIG.hunt.grace + 50); h.m.send('HURT'); }
  assert.equal(h.m.state, 'caught');
  assert.ok(h.until('ball', 6000));
  assert.equal(h.m.ctx.lives, CONFIG.hunt.lives);
  assert.equal(h.m.ctx.dance.progress, 0, 'the dance starts again');
  assert.ok(Math.hypot(h.P.x - SPOTS.start4[0], h.P.z - SPOTS.start4[1]) < 0.2);
});

test('V5 4F: masked dancers come closer only while you look away, and their touch costs a candle', () => {
  const t = ball();
  newGame(t);
  const g = t.w.ghosts.find((x) => x.def.type === 'dancer');
  let hit = false;
  for (let i = 0; i < 2500 && !hit; i++) {
    if (g.body.present) t.P.yaw = Math.atan2(t.P.x - g.body.x, t.P.z - g.body.z);
    t.tick();
    hit = t.m.ctx.lives < CONFIG.hunt.lives;
  }
  assert.ok(hit);
  assert.ok(t.m.ctx.sightings.some((s) => /gloved hand/.test(s)));
});

test('V5 4F: without the prologue (tests, ?ball=off) New Game still starts in Room 313', () => {
  const r = run({ start: 'title' });
  r.m.send('NEW_GAME');
  assert.equal(r.m.state, 'locked');
});
