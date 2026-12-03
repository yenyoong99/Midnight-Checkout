import test from 'node:test';
import assert from 'node:assert/strict';
import { run, sim } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { hotelTime } from '../src/machine.js';

const H = CONFIG.hunt;
const toLit = (t) => { t.m.send('UNLOCK'); t.until('ghost'); t.m.send('SWAP'); t.until('lit'); };

test('V5: a new game starts in Hunt mode with three candles; Story mode is chosen on the title screen and kept by Replay', () => {
  const a = run({ start: 'title' });
  a.m.send('NEW_GAME');
  assert.equal(a.m.ctx.mode, 'hunt');
  assert.equal(a.m.ctx.lives, H.lives);
  const b = run({ start: 'title' });
  b.m.send('NEW_GAME', { mode: 'story' });
  assert.equal(b.m.ctx.mode, 'story');
  b.m.send('UNLOCK');
  b.m.send('REPLAY');
  assert.equal(b.m.ctx.mode, 'story');
});

test('V5: a hit puts out one candle, with a grace period; none in Story mode or during a beat', () => {
  const t = sim();
  toLit(t);
  assert.ok(t.m.send('HURT'));
  assert.equal(t.m.ctx.lives, 2);
  assert.equal(t.m.send('HURT'), false, 'grace period');
  t.ticks(H.grace + 100);
  assert.ok(t.m.send('HURT'));
  assert.equal(t.m.ctx.lives, 1);
  t.ticks(H.grace + 100);
  t.m.send('WALK');
  assert.equal(t.m.send('HURT'), false, 'not during a scripted beat');
  const s = run({ start: 'title' });
  s.m.send('NEW_GAME', { mode: 'story' });
  assert.equal(s.m.send('HURT'), false);
});

test('V5: the last candle sends you back to the start of the floor, keeping what you found and the clock', () => {
  const t = sim();
  toLit(t);
  t.m.send('INSPECT', { id: 'chair213' });
  t.P.x = 4.9; t.P.z = 5.4; // somewhere else in the room
  t.m.send('LIGHTS_OFF'); t.until('dark');
  for (let i = 0; i < H.lives; i++) { t.ticks(H.grace + 50); t.m.send('HURT'); }
  assert.equal(t.m.state, 'caught');
  assert.equal(t.m.control, 'locked');
  const clock = t.m.ctx.elapsed;
  assert.ok(t.until('lit', 8000), 'arrival replays: landing -> writing2 -> lit');
  const c = t.m.ctx;
  assert.equal(c.lives, H.lives);
  assert.equal(c.deaths, 1);
  assert.equal(c.lights, 'ON', 'the room is as you found it');
  assert.equal(c.floor, 2);
  assert.ok(c.items.includes('battery'), 'items kept');
  assert.ok(c.elapsed >= clock, 'the clock does not go back');
  assert.ok(Math.hypot(t.P.x - 5.5, t.P.z - 1.8) < 0.3, 'back where you landed');
  // and the floor is still completable
  t.m.send('LIGHTS_OFF'); t.until('dark'); t.m.send('SNEAK');
  assert.ok(t.until('desk', 20000));
});

test('V5: the lobby checkpoint brings you back in through the stair door', () => {
  const t = sim();
  toLit(t); t.m.send('LIGHTS_OFF'); t.until('dark'); t.m.send('SNEAK'); t.until('desk');
  for (let i = 0; i < H.lives; i++) { t.ticks(H.grace + 50); t.m.send('HURT'); }
  assert.ok(t.until('desk', 15000));
  assert.equal(t.m.ctx.floor, 1);
  t.m.send('SIGN');
  assert.ok(t.until('done', 20000));
});

test('V5: the checkout clock runs from 12:02 to 1:00 AM, only in play, and closing time ends the night', () => {
  assert.equal(hotelTime(0), '12:02 AM');
  assert.equal(hotelTime(H.deadline / 2), '12:31 AM');
  assert.equal(hotelTime(H.deadline), '1:00 AM');
  const a = run({ start: 'title' });
  assert.equal(a.m.tick(1000), false, 'not before play');
  a.m.send('NEW_GAME');
  a.m.pause();
  assert.equal(a.m.tick(1000), false, 'not while paused');
  a.m.resume();
  a.m.tick(H.deadline - 1);
  assert.equal(a.m.state, 'locked');
  a.m.tick(5);
  assert.equal(a.m.state, 'expired');
  assert.equal(a.m.send('UNLOCK'), false);
  assert.ok(a.m.send('REPLAY'));
  assert.equal(a.m.ctx.elapsed, 0);
  const s = run({ start: 'title' });
  s.m.send('NEW_GAME', { mode: 'story' });
  assert.equal(s.m.tick(H.deadline * 2), false, 'no clock in Story mode');
});

test('V5: a ghost touch in the lobby costs a candle', () => {
  const t = sim();
  toLit(t); t.m.send('LIGHTS_OFF'); t.until('dark'); t.m.send('SNEAK'); t.until('desk');
  const g = t.w.ghosts.find((x) => x.def.type === 'watcher');
  let hit = false;
  for (let i = 0; i < 2000 && !hit; i++) {
    if (g.body.present) t.P.yaw = Math.atan2(t.P.x - g.body.x, t.P.z - g.body.z); // look away
    t.tick();
    hit = t.m.ctx.lives < H.lives;
  }
  assert.ok(hit, 'the Watcher reached you');
});
