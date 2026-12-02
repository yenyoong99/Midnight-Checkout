import '@fontsource/press-start-2p/400.css';
import './style.css';
import { createMachine } from './machine.js';
import { createLease } from './lease.js';
import { createScene } from './scene.js';
import { createScare } from './scare.js';
import { sfx, setHeart, isMuted, setMuted } from './audio.js';
import { initDrawer, initFullscreen } from './ui.js';

const $ = (id) => document.getElementById(id);
const game = $('game');
const panel = $('panel');

const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = reduceMq.matches;
const getScale = () => (reduced ? 0.001 : 1);

const machine = createMachine({ getScale });
const send = (e) => machine.send(e);
const say = (t) => { $('live').textContent = t; };

// Camera fit uses the highest panel top seen per (drawer mode, viewport, floor),
// so text appearing on a page never re-zooms the room.
const stable = { key: '', top: Infinity };
function getOverlays() {
  const root = game.getBoundingClientRect();
  const r = panel.getBoundingClientRect();
  const key = `${panel.dataset.open}|${Math.round(root.width)}x${Math.round(root.height)}|${game.dataset.floor}`;
  if (key !== stable.key) { stable.key = key; stable.top = Infinity; }
  stable.top = Math.min(stable.top, r.top - root.top);
  return [{ left: r.left - root.left, right: r.right - root.left, top: stable.top, bottom: r.bottom - root.top }];
}

const lease = createLease({ send, getScale, onWrite: () => sfx.write() });
const scene = createScene({ container: $('room'), getScale, getOverlays });
const scare = createScare({ root: $('scare'), canvas: $('scareFace'), getScale });
if (!scene.ok) $('nogl').hidden = false;

// Pure mappings from machine state to presentation (no game state here).
const HEART = {
  writing: 1, scare: 3, ghost: 2, trying: 2, tryBumped: 2, swapping: 2, escaping: 2, bumped: 2, revenge: 3, falling: 3,
  landing: 2, writing2: 2, lit: 2, walking: 2, stopped: 3, sneaking: 3, relit: 2, descending: 1,
};
const TENSE = new Set(['scare', 'ghost', 'trying', 'tryBumped', 'swapping', 'escaping', 'bumped', 'revenge', 'falling', 'landing', 'writing2', 'lit', 'walking', 'stopped', 'sneaking', 'relit']);
const SOUND = {
  unlocking: () => sfx.creak(),
  scare: () => { sfx.knock(); sfx.sting(reduced ? 0 : 0.45); },
  swapping: () => sfx.chime(),
  tryBumped: () => sfx.thud(),
  bumped: () => sfx.thud(),
  revenge: () => sfx.rumble(),
  falling: () => { sfx.crack(); sfx.whoosh(0.15); },
  landing: () => sfx.land(reduced ? 0 : 0.6),
  stopped: () => sfx.thud(),
  sneaking: () => sfx.click(),
  relit: () => { sfx.click(0.35); sfx.slam(0.8); },
  descending: () => sfx.steps(),
  signing: () => { sfx.bell(); sfx.stamp(0.35); },
  leaving: () => sfx.creak(),
};

machine.subscribe((info) => {
  const { state, ctx } = info;
  game.dataset.state = state;
  game.dataset.floor = String(ctx.floor);
  game.dataset.tension = TENSE.has(state) ? '1' : '0';
  lease.update(info);
  scene.update(info);
  scare.update(info);
  SOUND[state]?.();
  setHeart(HEART[state] ?? 0);
});

lease.reset(machine.ctx);
scene.update({ state: 'locked', ctx: machine.ctx, prev: null });

// UI plumbing
initDrawer({ panel, btn: $('drawerBtn'), onChange: () => requestAnimationFrame(() => scene.resize()) });
new ResizeObserver(() => scene.resize()).observe(panel);
initFullscreen({ target: game, btn: $('fsBtn'), say, onChange: () => requestAnimationFrame(() => scene.resize()) });

const soundBtn = $('soundBtn');
const motionBtn = $('motionBtn');
const paintToggles = () => {
  soundBtn.textContent = isMuted() ? 'Sound off' : 'Sound on';
  soundBtn.setAttribute('aria-pressed', String(isMuted()));
  motionBtn.textContent = reduced ? 'Motion off' : 'Motion on';
  motionBtn.setAttribute('aria-pressed', String(reduced));
  document.documentElement.classList.toggle('reduced', reduced);
};
soundBtn.addEventListener('click', () => { setMuted(!isMuted()); paintToggles(); });
motionBtn.addEventListener('click', () => { reduced = !reduced; paintToggles(); });
reduceMq.addEventListener('change', (e) => { reduced = e.matches; paintToggles(); });
paintToggles();

// Read-only hook for browser checks.
window.__mc = { get state() { return machine.state; }, get ctx() { return machine.ctx; }, scene };
