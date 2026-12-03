import test from 'node:test';
import assert from 'node:assert/strict';
import { moodFor, tensionLayers, placeSound, readVolumes, DEFAULT_VOLUMES, CHANNELS } from '../src/audio-mood.js';
import { SHOTS } from '../src/machine.js';

test('R17.2/R29: every story state has its music and ambience', () => {
  assert.deepEqual(moodFor('warning'), { music: null, ambient: null }, 'nothing before ENTER HOTEL');
  for (const s of SHOTS) assert.equal(moodFor(s).music, null, 'the intro has its own timed cues');
  assert.equal(moodFor('title').music, 'theme');
  assert.deepEqual(moodFor('locked'), { music: 'room', ambient: 'corridor' }, '313: wind and distant footsteps');
  assert.equal(moodFor('scare').music, null, 'the knock and the sting own the scare');
  assert.deepEqual(moodFor('lit'), { music: 'hum', ambient: 'buzz' }, '213 lit: electrical hum');
  assert.deepEqual(moodFor('dark'), { music: 'dark', ambient: 'moon' }, '213 dark: moonlit, distant footsteps');
  assert.equal(moodFor('desk').music, 'lobby', 'the lobby has its own piece (R29.3)');
  assert.equal(moodFor('signing').music, 'silence', 'checkout: the bell, then silence');
  assert.equal(moodFor('done').music, 'ending');
});

test('every state the machine can reach maps to a known mood', () => {
  const all = ['toLobby', 'toArchive', 'archive', 'toBoiler', 'burning', 'trueOutro', 'trueDone', 'ball', 'ballExit', 'locked', 'unlocking', 'writing', 'scare', 'ghost', 'trying', 'tryBumped', 'swapping', 'escaping', 'bumped', 'revenge',
    'falling', 'landing', 'writing2', 'lit', 'walking', 'stopped', 'sneaking', 'dark', 'creeping', 'relit', 'descending', 'lobby', 'desk', 'toDesk', 'signing', 'leaving', 'outro', 'done', 'caught', 'expired'];
  const MUSIC = new Set([null, 'ballroom', 'theme', 'room', 'hum', 'dark', 'lobby', 'silence', 'ending']);
  const AMB = new Set([null, 'boiler', 'hall', 'wind', 'rain', 'corridor', 'buzz', 'moon', 'clock']);
  for (const s of all) {
    const md = moodFor(s);
    assert.ok(MUSIC.has(md.music) && AMB.has(md.ambient), s);
    if (!['warning', 'scare', 'caught', ...SHOTS].includes(s)) assert.ok(md.music, `${s} has music`);
  }
});

test('R17.2: tension layers rise with the level and are silent when calm', () => {
  assert.deepEqual(tensionLayers(0), { drone: 0, pulse: 0 });
  assert.ok(tensionLayers(1).drone > 0 && tensionLayers(1).pulse === 0, 'nearby: drone only');
  assert.ok(tensionLayers(2).pulse > 0, 'detected: rising tension');
  assert.ok(tensionLayers(3).drone >= tensionLayers(2).drone && tensionLayers(3).pulse > tensionLayers(2).pulse);
  assert.deepEqual(tensionLayers(9), tensionLayers(3));
  assert.deepEqual(tensionLayers(-1), tensionLayers(0));
});

test('R17.5: ghost sounds are placed left/right and fade with distance', () => {
  assert.ok(placeSound(-300, 400, 1).pan < 0, 'left of you: left');
  assert.ok(placeSound(300, 400, 1).pan > 0, 'right of you: right');
  assert.equal(placeSound(5000, 400, 1).pan, 0.9, 'never fully in one ear');
  assert.ok(placeSound(0, 400, 1).gain > placeSound(0, 400, 6).gain, 'far is quieter');
  assert.ok(placeSound(0, 400, 50).gain >= 0.15, 'never inaudible');
});

test('R17.6: stored volumes are read safely', () => {
  assert.deepEqual(readVolumes(null), DEFAULT_VOLUMES);
  assert.deepEqual(readVolumes('not json'), DEFAULT_VOLUMES);
  const v = readVolumes(JSON.stringify({ music: 2, ghost: -1, heart: 0.25, junk: 1 }));
  assert.equal(v.music, 1); assert.equal(v.ghost, 0); assert.equal(v.heart, 0.25);
  assert.deepEqual(Object.keys(v), CHANNELS);
});
