import '@fontsource/press-start-2p/400.css';
import './style.css';
import { createMachine, PREGAME, CASE_OK } from './machine.js';
import { createWorld } from './world/world.js';
import { createLease } from './lease.js';
import { createScene } from './scene.js';
import { createScare } from './scare.js';
import { createInput } from './core/input.js';
import { createInspect, createPrompt, foundLine } from './ui/inspect.js';
import { createCaseFile } from './ui/casefile.js';
import { createScreens } from './ui/screens.js';
import { sfx, cues, setHeart, setWind, cutCues, unlockAudio, isMuted, setMuted } from './audio.js';
import { initDrawer, initFullscreen } from './ui.js';

const $ = (id) => document.getElementById(id);
const game = $('game');
const panel = $('panel');

const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = reduceMq.matches;
const getScale = () => (reduced ? 0.001 : 1);

const machine = createMachine({ getScale, start: 'warning' });
const send = (e, p) => machine.send(e, p);
const say = (t) => { $('live').textContent = t; };

// Input first (the world reads it), then the world: it must hear every state change before the scene draws it.
const input = createInput({
  surface: $('room'),
  onInteract: () => { if (inspect.isOpen) inspect.close(); else world.interact(); },
  onEscape: () => {
    if (PREGAME.has(machine.state) && machine.state !== 'warning' && machine.state !== 'title') send('SKIP');
    else if (machine.state === 'title') screens.closePanel();
    else if (!casefile.close()) inspect.close();
  },
  onItems: () => { inspect.close(); casefile.toggle('Items'); },
  onNotes: () => { inspect.close(); casefile.toggle('Evidence'); },
  onMute: () => soundBtn.click(),
  onPoint: (x, y) => {
    if (inspect.isOpen || casefile.isOpen) { inspect.close(); casefile.close(); return; }
    game.classList.add('moved');
    const hit = scene.pick(x, y);
    if (hit) world.clickAt(hit.x, hit.z, hit.id);
  },
  onMove: () => game.classList.add('moved'),
});
const world = createWorld({ machine, input, getScale });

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
const scene = createScene({ container: $('room'), getScale, getOverlays, world });
const scare = createScare({ root: $('scare'), canvas: $('scareFace'), getScale });
if (!scene.ok) $('nogl').hidden = false;
// Movement holds while a card or the case file is open (R11.5.1).
const syncHold = () => world.setHold(inspect.isOpen || casefile.isOpen);
const inspect = createInspect({
  root: $('inspect'), title: $('inspectTitle'), text: $('inspectText'), closeBtn: $('inspectClose'),
  found: $('inspectFound'), actions: $('inspectActions'),
  onAction: (a) => (send(a.event, a.payload) ? { state: machine.state, ctx: machine.ctx } : false),
  onOpenChange: () => syncHold(),
});
const casefile = createCaseFile({ send, getCtx: () => machine.ctx, canOpen: () => CASE_OK.has(machine.state), onOpenChange: () => syncHold(), say });
machine.onCtx(() => casefile.render());
world.onInteract = (id) => {
  const before = machine.ctx;
  if (!send('INSPECT', { id })) return;
  casefile.close();
  const line = foundLine(before, machine.ctx);
  inspect.open(id, machine.state, machine.ctx, line);
  say(`${$('inspectTitle').textContent}. ${$('inspectText').textContent} ${line}`);
};
const actBtn = $('actBtn');
actBtn.addEventListener('click', () => world.interact());
const coarse = matchMedia('(pointer: coarse)');
const prompt = createPrompt({ el: $('prompt'), onPress: () => world.interact() });

// Pure mappings from machine state to presentation (no game state here).
const HEART = {
  writing: 1, scare: 3, ghost: 2, trying: 2, tryBumped: 2, swapping: 2, escaping: 2, bumped: 2, revenge: 3, falling: 3,
  landing: 2, writing2: 2, lit: 2, walking: 2, stopped: 3, sneaking: 3, dark: 3, creeping: 3, relit: 2, descending: 1,
};
const TENSE = new Set(['scare', 'ghost', 'trying', 'tryBumped', 'swapping', 'escaping', 'bumped', 'revenge', 'falling', 'landing', 'writing2', 'lit', 'walking', 'stopped', 'sneaking', 'dark', 'creeping', 'relit']);
// Intro cues are timed inside each shot and play on a bus that is cut when the shot is skipped.
const INTRO_SOUND = {
  introMoon: () => { cues.owl(1.2); cues.drone(0, 9); },
  introHotel: () => { cues.bats(0.6); cues.bats(1.7); },
  introArrive: () => { cues.car(0); cues.steps(2.3, 6); cues.doorOpen(2.9); cues.doorShut(reduced ? 0.4 : 4.3); },
  introLobby: () => { cues.bell(reduced ? 0.2 : 0.9); cues.pen(reduced ? 0.4 : 1.8, reduced ? 0.6 : 2.4); },
  introCorridor: () => cues.knock(reduced ? 0.2 : 0.7),
  introTitle: () => cues.chime(0.3),
};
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
  dark: () => sfx.creak(),
  relit: () => { sfx.click(0.35); sfx.slam(0.8); },
  descending: () => sfx.steps(),
  signing: () => { sfx.bell(); sfx.stamp(0.35); },
  leaving: () => sfx.creak(),
};

machine.subscribe((info) => {
  const { state, ctx } = info;
  game.dataset.state = state;
  game.dataset.pregame = PREGAME.has(state) ? '1' : '0';
  game.dataset.floor = String(ctx.floor);
  game.dataset.control = machine.control;
  game.dataset.tension = TENSE.has(state) ? '1' : '0';
  if (machine.control !== 'free' || state === 'locked') inspect.close();
  if (state === 'locked') casefile.reset();
  else if (!CASE_OK.has(state)) casefile.close();
  casefile.render();
  lease.update(info);
  scene.update(info);
  scare.update(info);
  screens.update(info);
  if (!INTRO_SOUND[state]) cutCues();
  INTRO_SOUND[state]?.();
  setWind(PREGAME.has(state) && state !== 'warning');
  SOUND[state]?.();
  setHeart(HEART[state] ?? 0);
});

lease.reset(machine.ctx);
scene.update({ state: machine.state, ctx: machine.ctx, prev: null });
game.dataset.control = machine.control;

// One loop: the world moves, then the scene draws it.
let last = performance.now();
function loop(now) {
  const dt = Math.min(50, now - last);
  last = now;
  world.step(dt);
  scene.frame(dt, now);
  const blocked = inspect.isOpen || casefile.isOpen;
  prompt.update(world.focus, scene.focusAnchor?.(), blocked);
  // R10.4: a large Inspect button for touch, bottom-right above the lease drawer
  const showAct = coarse.matches && Boolean(world.focus) && !blocked;
  if (actBtn.hidden === showAct) actBtn.hidden = !showAct;
  if (showAct) {
    actBtn.textContent = `Inspect ${world.focus.name}`;
    actBtn.style.bottom = `${Math.max(12, game.clientHeight - panel.getBoundingClientRect().top + game.getBoundingClientRect().top + 10)}px`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// A hidden tab pauses story timers and movement, so nothing advances unseen.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { machine.pause(); world.pause(); input.clear(); } else { machine.resume(); world.resume(); last = performance.now(); }
});

// UI plumbing
initDrawer({ panel, btn: $('drawerBtn'), onChange: () => requestAnimationFrame(() => scene.resize()) });
new ResizeObserver(() => scene.resize()).observe(panel);
initFullscreen({ target: game, btn: $('fsBtn'), say, onChange: () => requestAnimationFrame(() => scene.resize()) });

const soundBtn = $('soundBtn');
const motionBtn = $('motionBtn');
let paintToggles = () => {
  soundBtn.textContent = isMuted() ? 'Sound off' : 'Sound on';
  soundBtn.setAttribute('aria-pressed', String(isMuted()));
  motionBtn.textContent = reduced ? 'Motion off' : 'Motion on';
  motionBtn.setAttribute('aria-pressed', String(reduced));
  document.documentElement.classList.toggle('reduced', reduced);
};
const toggleSound = () => {
  setMuted(!isMuted());
  setHeart(isMuted() ? 0 : HEART[machine.state] ?? 0);
  setWind(!isMuted() && PREGAME.has(machine.state) && machine.state !== 'warning');
  paintToggles();
};
const toggleMotion = () => { reduced = !reduced; paintToggles(); };
soundBtn.addEventListener('click', toggleSound);
motionBtn.addEventListener('click', toggleMotion);
reduceMq.addEventListener('change', (e) => { reduced = e.matches; paintToggles(); });

// Settings on the title screen (R8.5 pixel size is kept between visits)
const PIXELS = [['auto', 'Auto'], [2, 'Fine'], [4, 'Chunky']];
let pixelIdx = 0;
try { pixelIdx = Math.max(0, PIXELS.findIndex(([v]) => String(v) === localStorage.getItem('mc-pixel'))); } catch { /* storage blocked */ }
if (pixelIdx) scene.setPixel?.(PIXELS[pixelIdx][0]);
const screens = createScreens({
  send,
  onEnter: unlockAudio,
  settings: {
    sound: { get: () => !isMuted(), toggle: toggleSound },
    motion: { get: () => reduced, toggle: toggleMotion },
    pixel: {
      label: () => PIXELS[pixelIdx][1],
      cycle: () => {
        pixelIdx = (pixelIdx + 1) % PIXELS.length;
        scene.setPixel?.(PIXELS[pixelIdx][0]);
        try { localStorage.setItem('mc-pixel', String(PIXELS[pixelIdx][0])); } catch { /* storage blocked */ }
      },
    },
  },
});
const paintAll = paintToggles;
paintToggles = () => { paintAll(); screens.repaint(); };
paintToggles();
screens.update({ state: machine.state, ctx: machine.ctx });

// Read-only hook for browser checks.
window.__mc = { get state() { return machine.state; }, get ctx() { return machine.ctx; }, scene, world };
