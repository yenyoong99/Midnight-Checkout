import '@fontsource/press-start-2p/400.css';
import './style.css';
import { createMachine } from './machine.js';
import { createLease } from './lease.js';
import { createScene } from './scene.js';
import { sfx, isMuted, setMuted } from './audio.js';

const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = reduceMq.matches;
const getScale = () => (reduced ? 0.001 : 1);

const machine = createMachine({ getScale });
const send = (e) => machine.send(e);

const lease = createLease({ send, getScale, onWrite: () => sfx.write() });
const scene = createScene({ container: document.getElementById('room'), getScale });
if (!scene.ok) document.getElementById('nogl').hidden = false;

machine.subscribe((info) => {
  lease.update(info);
  scene.update(info);
  const { state } = info;
  if (state === 'unlocking') sfx.creak();
  if (state === 'ghost') sfx.knock();
  if (state === 'swapping') sfx.chime();
  if (state === 'bumped') sfx.thud();
  if (state === 'done') sfx.stamp();
});

lease.reset(machine.ctx);
scene.update({ state: 'locked', ctx: machine.ctx, prev: null });

// Toggles
const soundBtn = document.getElementById('soundBtn');
const motionBtn = document.getElementById('motionBtn');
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

// Test hook for browser checks (read-only).
window.__mc = { get state() { return machine.state; }, get ctx() { return machine.ctx; }, scene };
