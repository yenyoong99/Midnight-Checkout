import '@fontsource/press-start-2p/400.css';
import './style.css';
import { createMachine } from './machine.js';
import { createLease } from './lease.js';
import { createScene } from './scene.js';
import { sfx, isMuted, setMuted } from './audio.js';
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

// The panel top used for camera fit is the highest seen for this mode and viewport,
// so content growth (clause 2, ruling note) never re-zooms the room.
const stable = { key: '', top: Infinity };
function getOverlays() {
  const root = game.getBoundingClientRect();
  const r = panel.getBoundingClientRect();
  const key = `${panel.dataset.open}|${Math.round(root.width)}x${Math.round(root.height)}`;
  if (key !== stable.key) { stable.key = key; stable.top = Infinity; }
  stable.top = Math.min(stable.top, r.top - root.top);
  return [{ left: r.left - root.left, right: r.right - root.left, top: stable.top, bottom: r.bottom - root.top }];
}

const lease = createLease({ send, getScale, onWrite: () => sfx.write() });
const scene = createScene({ container: $('room'), getScale, getOverlays });
if (!scene.ok) $('nogl').hidden = false;

machine.subscribe((info) => {
  const { state, prev } = info;
  game.dataset.state = state;
  lease.update(info);
  scene.update(info);
  if (state === 'unlocking') sfx.creak();
  if (state === 'ghost' && prev === 'writing') sfx.knock();
  if (state === 'swapping') sfx.chime();
  if (state === 'tryBumped' || state === 'bumped') sfx.thud();
  if (state === 'done') sfx.stamp();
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
