import '@fontsource/press-start-2p/400.css';
import './style.css';
import { createMachine, PREGAME, CASE_OK, hotelTime } from './machine.js';
import { t, getLang, setLang, onLang, translatePage, LANGS } from './i18n.js';
import { CONFIG } from './config.js';
import { createWorld } from './world/world.js';
import { createLease } from './lease.js';
import { createScene } from './scene.js';
import { createScare } from './scare.js';
import { createInput } from './core/input.js';
import { createInspect, createPrompt, foundLine } from './ui/inspect.js';
import { createCaseFile } from './ui/casefile.js';
import { createScreens } from './ui/screens.js';
import { createPuzzle } from './ui/puzzle.js';
import { createJoystick } from './ui/joystick.js';
import { createInstall, isStandalone } from './ui/install.js';
import { createPause } from './ui/pause.js';
import { createReport, achievementList } from './ui/report.js';
import { nightReport, readEarned, ACHIEVEMENTS } from './report.js';
import { sfx, cues, ghostSfx, halloweenSfx, offscreenSfx, ballSfx, archiveSfx, setHeart, setMood, setTension, cutCues, unlockAudio, isMuted, setMuted, getVolumes, setVolume, pauseAudio, audioDebug } from './audio.js';
import { moodFor, placeSound } from './audio-mood.js';
import { strangeness, mirrorFrame, clockMode, outroLines, blackoutStarts, blackout, offscreenSound } from './anomalies.js';
import { floorY } from './scene-build.js';
import { initDrawer, initFullscreen } from './ui.js';

const $ = (id) => document.getElementById(id);
const game = $('game');
const panel = $('panel');

const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = reduceMq.matches;
const getScale = () => (reduced ? 0.001 : 1);

// ?puzzles=off switches the Hunt-mode puzzle gates off (browser checks of the original story)
const puzzlesOn = new URLSearchParams(location.search).get('puzzles') !== 'off';
// ?ball=off starts New Game in Room 313 without the 4F Ballroom (browser checks of the original story)
const prologue = new URLSearchParams(location.search).get('ball') !== 'off';
const machine = createMachine({ getScale, start: 'warning', puzzles: puzzlesOn, prologue });
const send = (e, p) => machine.send(e, p);
const say = (x) => { $('live').textContent = t(x); };

// Input first (the world reads it), then the world: it must hear every state change before the scene draws it.
const input = createInput({
  surface: $('room'),
  onInteract: () => { if (inspect.isOpen) inspect.close(); else world.interact(); },
  onEscape: () => {
    if (puzzle.close()) return;
    if (world.hidden) { world.unhide(); return; }
    if (PREGAME.has(machine.state) && machine.state !== 'warning' && machine.state !== 'title') send('SKIP');
    else if (machine.state === 'title') screens.closePanel();
    else if (!casefile.close()) inspect.close();
  },
  onItems: () => { inspect.close(); casefile.toggle('Items'); },
  onNotes: () => { inspect.close(); casefile.toggle('Evidence'); },
  onFlash: () => world.toggleFlash(),
  onTurn: (d) => turnView(d),
  onPause: () => togglePause(),
  onMute: () => soundBtn.click(),
  onPoint: (x, y) => {
    if (inspect.isOpen || casefile.isOpen || puzzle.isOpen) { inspect.close(); casefile.close(); puzzle.close(); return; }
    game.classList.add('moved');
    const hit = scene.pick(x, y);
    if (hit) world.clickAt(hit.x, hit.z, hit.id);
  },
  onMove: () => game.classList.add('moved'),
});
const world = createWorld({ machine, input, getScale, getViewYaw: () => scene.viewYaw });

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

const lease = createLease({ send, getScale, onWrite: () => sfx.write(), getCtx: () => machine.ctx, getState: () => machine.state, puzzlesOn });
// the top rows (HUD, and on phones the case-file row under it) are kept free of the room
const getTop = () => {
  const root = game.getBoundingClientRect();
  return Math.max(...['hud', 'caseBtns'].map((id) => $(id).getBoundingClientRect().bottom - root.top + 6));
};
const scene = createScene({ container: $('room'), getScale, getOverlays, getTop, world });
const scare = createScare({ root: $('scare'), canvas: $('scareFace'), getScale });
if (!scene.ok) $('nogl').hidden = false;
// Movement holds while a card or the case file is open (R11.5.1).
const syncHold = () => world.setHold(inspect.isOpen || casefile.isOpen || puzzle.isOpen || Boolean(reportDialog?.isOpen));
const inspect = createInspect({
  root: $('inspect'), title: $('inspectTitle'), text: $('inspectText'), closeBtn: $('inspectClose'),
  found: $('inspectFound'), actions: $('inspectActions'),
  onAction: (a) => {
    if (a.world === 'hide') { inspect.close(); world.hide(a.spot); return false; }
    if (a.world === 'puzzle') { inspect.close(); puzzle.open(a.puzzle); return false; }
    return send(a.event, a.payload) ? { state: machine.state, ctx: machine.ctx } : false;
  },
  onOpenChange: () => syncHold(),
});
const puzzle = createPuzzle({ send, getCtx: () => machine.ctx, onOpenChange: () => syncHold(), say });
const casefile = createCaseFile({ send, getCtx: () => machine.ctx, canOpen: () => CASE_OK.has(machine.state), onOpenChange: () => syncHold(), say });
machine.onCtx(({ event, payload, ctx, before }) => {
  if (event !== 'TICK') casefile.render();
  scene.setCtx?.(ctx);
  paintStatus(ctx);
  lease.paintGates();
  // V5 4F: each right step rings a little higher; a wrong one thuds; the last one gets applause
  if (event === 'STEP') {
    if (ctx.solved.dance4 && !before.solved.dance4) { ballSfx.applause(); alert('The last dance is over. The doors unlock.'); }
    else if (ctx.dance.progress > before.dance.progress) ballSfx.step(ctx.dance.progress);
    else if (ctx.dance.progress < before.dance.progress) { sfx.thud(); alert('Wrong tile. The dance starts again.'); }
  }
  if (event === 'PUZZLE') (ctx.solved[payload?.id] ? halloweenSfx.clockBack : sfx.thud)();
  if (event === 'HURT') { sfx.snuff(); alert(ctx.lives === 1 ? 'One candle left.' : t('A candle goes out. {n} left.', { n: ctx.lives })); }
  // the hotel clock: a warning when the front desk is about to close
  const left = CONFIG.hunt.deadline - ctx.elapsed, was = CONFIG.hunt.deadline - before.elapsed;
  if (event === 'TICK' && left <= CONFIG.hunt.warnAt && was > CONFIG.hunt.warnAt) { sfx.chime(); alert('12:50 AM. The front desk closes at 1:00.'); }
});
// ---- V5 Hunt mode: candles and the hotel clock
const statusEl = $('status'), candlesEl = $('candles'), clockEl = $('hotelClock'), floorTag = $('floorTag');
const FLOOR_NAMES = { 4: ['4F Ballroom', '4F'], 3: ['3F · 313', '313'], 2: ['2F · 213', '213'], 1: ['1F Lobby', '1F'], 0: ['B1 Archive', 'B1'] };
function paintStatus(ctx) {
  // R19.1 the current floor is always shown; candles and the clock only in Hunt mode
  const hunt = ctx.mode === 'hunt';
  statusEl.hidden = false;
  statusEl.classList.toggle('story', !hunt);
  const fn = FLOOR_NAMES[ctx.floor] ?? ['', ''];
  floorTag.innerHTML = `<span class="long">${t(fn[0])}</span><span class="short">${t(fn[1])}</span>`;
  floorTag.setAttribute('aria-label', t(fn[0]));
  if (!hunt) return;
  if (candlesEl.children.length !== CONFIG.hunt.lives) candlesEl.innerHTML = '<span class="candle"></span>'.repeat(CONFIG.hunt.lives);
  [...candlesEl.children].forEach((c, i) => c.classList.toggle('out', i >= ctx.lives));
  candlesEl.setAttribute('aria-label', t('{n} of {all} candles', { n: ctx.lives, all: CONFIG.hunt.lives }));
  clockEl.textContent = t(hotelTime(ctx.elapsed));
  statusEl.classList.toggle('late', CONFIG.hunt.deadline - ctx.elapsed <= CONFIG.hunt.warnAt);
}
const fateCard = $('fateCard');
const FATE = {
  caught: ['THE LAST CANDLE', 'The hotel takes you back to where you arrived.'],
  expired: ['1:00 AM', 'The front desk is closed. Room 313 is yours now, for good.'],
};
world.onInteract = (id) => {
  const before = machine.ctx;
  if (!send('INSPECT', { id })) return;
  casefile.close();
  const line = foundLine(before, machine.ctx);
  inspect.open(id, machine.state, machine.ctx, line);
  INSPECT_SOUND[id]?.(machine.ctx);
  say(`${$('inspectTitle').textContent}. ${$('inspectText').textContent} ${line}`);
};
// R29.4: Halloween things answer with their own sounds; paper rustles for notes and records
const INSPECT_SOUND = {
  cat1: () => halloweenSfx.meow(), cat2: () => halloweenSfx.meow(), cat3: () => halloweenSfx.purr(),
  candy: () => halloweenSfx.candy(), cabinet0: () => sfx.paper(), cat0: () => halloweenSfx.purr(), gramophone: () => ballSfx.record(), punch4: () => halloweenSfx.pumpkin(), cat4: () => halloweenSfx.meow(), pumpkin313: () => halloweenSfx.pumpkin(), pumpkin213: () => halloweenSfx.pumpkin(), pumpkins1: () => halloweenSfx.pumpkin(),
  clock313: () => { if (clockMode(machine.state) === 'backwards') halloweenSfx.clockBack(); },
  scrawl213: () => halloweenSfx.scrawl(), mirror213: () => halloweenSfx.mirror(),
  portrait: () => halloweenSfx.portrait(), garland313: () => halloweenSfx.batFlap(), board: () => halloweenSfx.photo(),
  falseNote: () => sfx.paper(), ledger: () => sfx.paper(), chandelier: () => sfx.chandelier(), bell: () => sfx.bell(),
};
// ---- Phase 3 UI: flashlight button, alerts for things you would otherwise only hear (R20.2), the chill of a touch
const lightBtn = $('lightBtn'), lightMeter = $('lightMeter'), alertEl = $('alert'), chillEl = $('chill');
lightBtn.addEventListener('click', () => world.toggleFlash());
let alertTimer = 0, chillTimer = 0;
function alert(text) {
  text = t(text);
  alertEl.textContent = text;
  alertEl.classList.add('on');
  say(text);
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => alertEl.classList.remove('on'), 2600);
}
const ALERTS = {
  investigate: { dancer: 'The dancers heard that.', watcher: 'Something at the far end heard that.', rulekeeper: 'It heard your footsteps. Hold Shift to sneak.' },
  whisper: { watcher: 'It is coming. Look at it.', dancer: 'A dancer is coming. Look at it.' },
  dive: { floater: 'Something drops from above. Stand still or sneak.' },
  touch: { dancer: 'A gloved hand takes yours for a turn. Ice cold.', watcher: 'A cold hand on your shoulder.', floater: 'It went straight through you.' },
  flee: { floater: 'It fled from the light.' },
};
// R17.5: a ghost's sound comes from where it is on screen, and fades with distance
function placeOf(type) {
  const g = type === 'rulekeeper' ? world.rulekeeper : world.ghosts.find((q) => q.def.type === type);
  const p = world.bodies.player, b = g?.body;
  if (!b || !scene.ok) return null;
  const y = floorY(p.floor) + 1;
  const a = scene.project(p.x, y, p.z), c = scene.project(b.x, y, b.z);
  if (!a || !c) return null;
  return placeSound(c.x - a.x, $('room').clientWidth / 2, Math.hypot(b.x - p.x, b.z - p.z));
}
function onAiEvent(e) {
  const text = ALERTS[e.kind]?.[e.type];
  const at = e.type ? placeOf(e.type) : null;
  if (text) alert(text);
  if (e.kind === 'step') ghostSfx.step(e.sneak);
  else if (e.kind === 'whisper' || e.kind === 'investigate') ghostSfx.whisper(at);
  else if (e.kind === 'dive') ghostSfx.dive(at);
  else if (e.kind === 'giggle') ghostSfx.giggle(at);
  else if (e.kind === 'vanish' || e.kind === 'flee') ghostSfx.vanish(at);
  else if (e.kind === 'appear') { ghostSfx.appear(at); ghostSfx.glide(at); }
  else if (e.kind === 'flashOn' || e.kind === 'flashOff') ghostSfx.click();
  else if (e.kind === 'dead') alert('The flashlight battery is dead.');
  else if (e.kind === 'recharged') alert('Fresh battery in.');
  else if (e.kind === 'hide') alert('You are hidden. Press E or Esc to come out.');
  if (e.kind === 'touch') {
    ghostSfx.chill(at);
    chillEl.classList.add('on');
    clearTimeout(chillTimer);
    chillTimer = setTimeout(() => chillEl.classList.remove('on'), 700);
  }
}
// R18.3: the mirror changing is heard as well as seen
let mirrorWas = 'empty';
function watchMirror() {
  const f = mirrorFrame(machine.state, machine.ctx, world.bodies.player);
  if (f !== mirrorWas && (f === 'back' || f === 'ghost')) halloweenSfx.mirror();
  mirrorWas = f;
}
const outroCard = $('outroCard');
// ---- the night report and achievements (kept between visits)
let earned = [];
try { earned = readEarned(localStorage.getItem('mc-achievements')); } catch { /* storage blocked */ }
let lastReport = null;
const reportBtn = $('reportBtn');
const reportDialog = createReport({ root: $('reportDialog'), onReplay: () => send('REPLAY'), onOpenChange: () => syncHold() });
function endOfNight(state, ctx) {
  const r = nightReport(ctx, state);
  reportBtn.hidden = !r;
  if (!r) { lastReport = null; reportDialog.close(); return; }
  const fresh = r.earned.filter((id) => !earned.includes(id));
  earned = [...earned, ...fresh];
  try { localStorage.setItem('mc-achievements', JSON.stringify(earned)); } catch { /* storage blocked */ }
  lastReport = { r, fresh };
  if (fresh.length) {
    const names = fresh.map((id) => ACHIEVEMENTS.find((a) => a.id === id).title);
    setTimeout(() => alert(fresh.length === 1 ? t('Achievement: {name}', { name: names[0] }) : t('{n} new achievements: {names}', { n: fresh.length, names: names.map((x) => t(x)).join(t(', ')) })), 1600);
  }
  paintAchievements();
}
reportBtn.addEventListener('click', () => { if (lastReport) reportDialog.show(lastReport.r, earned, lastReport.fresh); });
function paintAchievements() {
  achievementList(achList, earned);
  const head = document.createElement('p');
  head.className = 'ach-head';
  head.textContent = t('{n} of {all} earned. They are kept on this device.', { n: earned.length, all: ACHIEVEMENTS.length });
  achList.before(head);
  $('achPanel').querySelectorAll('.ach-head').forEach((h, i, all) => { if (i < all.length - 1) h.remove(); });
}
const achList = document.createElement('ul');
achList.className = 'ach-list';
$('achPanel').append(achList);
// ---- R10.4 touch joystick (bottom-left, above the lease drawer); R19.1 pause menu
const stickEl = $('stick');
const joystick = createJoystick({ root: stickEl, knob: $('stickKnob'), onStick: (x, y) => input.setStick(x, y) });
function togglePause() { if (!PREGAME.has(machine.state)) pauseMenu.toggle(); }
$('pauseBtn').addEventListener('click', () => togglePause());
// ---- V5 R33: the lights failing and sounds from outside the view, on the same clock as the scene
const atmo = { state: null, at: 0, last: 0, side: 1 };
function atmosphereSounds(now) {
  const t = now - atmo.at, t0 = atmo.last || t;
  atmo.last = t;
  if (blackoutStarts(atmo.state, t0, t)) { offscreenSfx.powerDown(); alert('The lights are failing.'); }
  const wasDim = blackout(atmo.state, t0) < 1, isDim = blackout(atmo.state, t) < 1;
  if (wasDim && !isDim) offscreenSfx.powerUp();
  const kind = offscreenSound(atmo.state, t0, t);
  if (!kind) return;
  const p = world.bodies.player;
  const room = $('room').clientWidth / 2;
  if (kind === 'knock') {
    // from the door of this floor, wherever it is on screen
    const y = floorY(p.floor) + 1, a = scene.project(p.x, y, p.z), d = scene.project(p.floor === 1 ? 5.2 : p.floor === 2 ? 1.8 : 5.1, y, 0);
    offscreenSfx.knock(a && d ? placeSound(d.x - a.x, room, Math.hypot(p.z, 1)) : null);
    alert('Someone knocks at the door.');
  } else {
    atmo.side = -atmo.side; // left, then right
    offscreenSfx[kind]({ pan: 0.8 * atmo.side, gain: 0.8 });
  }
}
// V5 R32: turn the view between three angles
const turnL = $('turnL'), turnR = $('turnR');
function paintTurn() { turnL.disabled = scene.viewIndex <= 0; turnR.disabled = scene.viewIndex >= 2; }
function turnView(d) {
  if (PREGAME.has(machine.state) || !scene.turn(d)) return;
  paintTurn();
  say(['View from the left.', 'Classic view.', 'View from the right.'][scene.viewIndex]);
}
turnL.addEventListener('click', () => turnView(-1));
turnR.addEventListener('click', () => turnView(1));
paintTurn();
const actBtn = $('actBtn');
actBtn.addEventListener('click', () => world.interact());
const coarse = matchMedia('(pointer: coarse)');
const prompt = createPrompt({ el: $('prompt'), onPress: () => world.interact() });

// Pure mappings from machine state to presentation (no game state here).
const HEART = {
  writing: 1, scare: 3, ghost: 2, trying: 2, tryBumped: 2, swapping: 2, escaping: 2, bumped: 2, revenge: 3, falling: 3,
  caught: 3, landing: 2, writing2: 2, lit: 2, walking: 2, stopped: 3, sneaking: 3, dark: 3, creeping: 3, relit: 2, descending: 1,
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
  tryBumped: () => sfx.thud(),
  bumped: () => sfx.thud(),
  revenge: () => sfx.rumble(),
  falling: () => { sfx.crack(); sfx.whoosh(0.15); },
  landing: () => sfx.land(reduced ? 0 : 0.6),
  stopped: () => sfx.thud(),
  sneaking: () => sfx.click(),
  dark: () => { sfx.creak(); halloweenSfx.scrawl(); },
  relit: () => { sfx.click(0.35); sfx.slam(0.8); },
  caught: () => { sfx.snuff(); sfx.rumble(); },
  expired: () => { cues.chime(0); sfx.slam(1.2); },
  descending: () => sfx.steps(),
  lobby: () => sfx.chandelier(0.4),
  writing: () => sfx.paper(),
  writing2: () => { sfx.paper(); sfx.strike(0.5); },
  swapping: () => { sfx.chime(); sfx.paper(0.1); },
  signing: () => { sfx.bell(); sfx.stamp(0.35); },
  leaving: () => sfx.creak(),
  ballExit: () => { sfx.creak(); sfx.steps(); },
  toArchive: () => { archiveSfx.hatch(); sfx.steps(); },
  burning: () => { archiveSfx.roar(); archiveSfx.release(); },
  trueOutro: () => cues.chime(0.4),
};

machine.subscribe((info) => {
  const { state, ctx } = info;
  game.dataset.state = state;
  game.dataset.pregame = PREGAME.has(state) ? '1' : '0';
  game.dataset.floor = String(ctx.floor);
  game.dataset.control = machine.control;
  game.dataset.tension = TENSE.has(state) ? '1' : '0';
  if (state !== atmo.state) { atmo.state = state; atmo.at = performance.now(); atmo.last = 0; }
  game.dataset.strange = String(strangeness(state)); // R30.5: the edges of the screen darken as the night goes on
  // R30.6: the last card over the whole tower
  if (state === 'done' || state === 'trueDone') {
    const [a, b, c] = outroLines(ctx);
    outroCard.querySelector('.oc-title').textContent = t(a);
    outroCard.querySelector('.oc-date').textContent = t(b);
    outroCard.querySelector('.oc-line').textContent = t(c);
    say(`${t(a)}. ${t(b)}. ${t(c)}`);
  }
  outroCard.classList.toggle('on', state === 'done' || state === 'trueDone');
  paintStatus(ctx);
  const fate = FATE[state];
  if (fate) { $('fateTitle').textContent = t(fate[0]); $('fateLine').textContent = t(fate[1]); say(`${t(fate[0])}. ${t(fate[1])}`); }
  fateCard.classList.toggle('on', Boolean(fate));
  endOfNight(state, ctx);
  if (machine.control !== 'free' || state === 'locked') { inspect.close(); puzzle.close(); }
  if (PREGAME.has(state)) pauseMenu.show(false);
  if (state === 'locked') casefile.reset();
  else if (!CASE_OK.has(state)) casefile.close();
  casefile.render();
  lease.update(info);
  scene.update(info);
  scare.update(info);
  screens.update(info);
  if (!INTRO_SOUND[state]) cutCues();
  INTRO_SOUND[state]?.();
  setMood(moodFor(state));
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
  machine.tick(dt);
  for (const e of world.takeEvents()) onAiEvent(e);
  watchMirror();
  atmosphereSounds(now);
  // heartbeat follows the story or the ghosts, whichever is more tense; the tension music follows the ghosts (R17.2, R17.3)
  setHeart(isMuted() || machine.state === 'done' ? 0 : Math.max(HEART[machine.state] ?? 0, world.tension));
  setTension(world.tension);
  const fl = world.flash, hasLight = machine.ctx.items.includes('flashlight');
  if (lightBtn.hidden === hasLight) lightBtn.hidden = !hasLight;
  if (hasLight) {
    lightBtn.setAttribute('aria-pressed', String(fl.on));
    lightBtn.setAttribute('aria-label', t(fl.on ? 'Flashlight on, battery {n} percent' : 'Flashlight off, battery {n} percent', { n: Math.round(fl.charge * 100) }));
    lightMeter.style.width = `${Math.round(fl.charge * 100)}%`;
    lightBtn.classList.toggle('low', fl.charge < 0.25);
  }
  scene.frame(dt, now);
  const blocked = inspect.isOpen || casefile.isOpen;
  prompt.update(world.focus, scene.focusAnchor?.(), blocked);
  // R10.4: the joystick shows on touch screens while you can move
  const showStick = coarse.matches && !PREGAME.has(machine.state) && !pauseMenu.isOpen && !['done', 'trueDone', 'expired', 'caught'].includes(machine.state);
  if (stickEl.hidden === showStick) { stickEl.hidden = !showStick; if (!showStick) joystick.stop(); }
  if (showStick) {
    const pr = panel.getBoundingClientRect(), under = pr.left < 150;
    stickEl.style.bottom = under ? `${Math.max(12, game.clientHeight - pr.top + game.getBoundingClientRect().top + 10)}px` : '14px';
  }
  // R10.4: a large Inspect button for touch, bottom-right above the lease drawer
  const showAct = coarse.matches && Boolean(world.focus) && !blocked;
  if (actBtn.hidden === showAct) actBtn.hidden = !showAct;
  if (showAct) {
    actBtn.textContent = world.focus.leave ? t('Leave hiding') : t('Inspect {name}', { name: world.focus.name });
    actBtn.style.bottom = `${Math.max(12, game.clientHeight - panel.getBoundingClientRect().top + game.getBoundingClientRect().top + 10)}px`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// A hidden tab pauses story timers and movement, so nothing advances unseen.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { machine.pause(); world.pause(); input.clear(); joystick.stop(); } else if (!pauseMenu.isOpen) { machine.resume(); world.resume(); last = performance.now(); }
  pauseAudio(document.hidden);
});

// UI plumbing
initDrawer({ panel, btn: $('drawerBtn'), onChange: () => requestAnimationFrame(() => scene.resize()) });
new ResizeObserver(() => scene.resize()).observe(panel);
createInstall({ tip: $('installTip'), tipClose: $('installTipClose'), installBtn: $('installBtn'), say });
const fullscreen = initFullscreen({ target: game, btn: $('fsBtn'), say, onChange: () => requestAnimationFrame(() => scene.resize()) });
// Phones: after ENTER HOTEL, suggest turning sideways while the phone is upright (Android also locks landscape)
const phone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
const portrait = matchMedia('(orientation: portrait)');
let entered = false, keepPortrait = false;
try { keepPortrait = sessionStorage.getItem('mc-portrait') === '1'; } catch { /* storage blocked */ }
const rotateTip = $('rotateTip');
function paintRotateTip() { rotateTip.hidden = !(entered && autoFs && phone() && portrait.matches && !keepPortrait); }
// it is a suggestion: it never takes clicks meant for the game (only its own button) and goes by itself after 8 s
let rotateTimer = 0;
const dismissRotate = () => { keepPortrait = true; try { sessionStorage.setItem('mc-portrait', '1'); } catch { /* storage blocked */ } paintRotateTip(); };
portrait.addEventListener('change', paintRotateTip);
$('rotateKeep').addEventListener('click', dismissRotate);
// ENTER HOTEL goes fullscreen (Settings can turn that off; kept on the device)
let autoFs = true;
try { autoFs = localStorage.getItem('mc-autofs') !== '0'; } catch { /* storage blocked */ }

const soundBtn = $('soundBtn');
const motionBtn = $('motionBtn');
let paintToggles = () => {
  soundBtn.textContent = t(isMuted() ? 'Sound off' : 'Sound on');
  soundBtn.setAttribute('aria-pressed', String(isMuted()));
  motionBtn.textContent = t(reduced ? 'Motion off' : 'Motion on');
  motionBtn.setAttribute('aria-pressed', String(reduced));
  document.documentElement.classList.toggle('reduced', reduced);
};
const toggleSound = () => {
  setMuted(!isMuted());
  setHeart(isMuted() ? 0 : HEART[machine.state] ?? 0);
  paintToggles();
};
const toggleMotion = () => { reduced = !reduced; paintToggles(); };
soundBtn.addEventListener('click', toggleSound);
motionBtn.addEventListener('click', toggleMotion);
reduceMq.addEventListener('change', (e) => { reduced = e.matches; paintToggles(); });

// Settings on the title screen (R8.5 pixel size is kept between visits; V5 difficulty too)
let mode = 'hunt';
// R18.5 / R33: film grain, generated once (fixed noise, animated by CSS), can be turned off
let grain = true;
try { grain = localStorage.getItem('mc-grain') !== '0'; } catch { /* storage blocked */ }
{
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), img = g.createImageData(128, 128);
  let s = 7;
  for (let i = 0; i < img.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s % 256; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  $('grain').style.backgroundImage = `url(${c.toDataURL()})`;
}
game.dataset.grain = grain ? '1' : '0';
try { if (localStorage.getItem('mc-mode') === 'story') mode = 'story'; } catch { /* storage blocked */ }
const PIXELS = [['auto', 'Auto'], [2, 'Fine'], [4, 'Chunky']];
let pixelIdx = 0;
try { pixelIdx = Math.max(0, PIXELS.findIndex(([v]) => String(v) === localStorage.getItem('mc-pixel'))); } catch { /* storage blocked */ }
if (pixelIdx) scene.setPixel?.(PIXELS[pixelIdx][0]);
const screenSettings = {
  autoFs: {
    get: () => autoFs,
    toggle: () => { autoFs = !autoFs; try { localStorage.setItem('mc-autofs', autoFs ? '1' : '0'); } catch { /* storage blocked */ } },
  },
  // language: switch on the title screen; the page's own text is re-translated at once
  lang: {
    label: () => LANGS[getLang()],
    toggle: () => setLang(getLang() === 'zh' ? 'en' : 'zh'),
  },
  sound: { get: () => !isMuted(), toggle: toggleSound },
  grain: {
    get: () => grain,
    toggle: () => { grain = !grain; game.dataset.grain = grain ? '1' : '0'; try { localStorage.setItem('mc-grain', grain ? '1' : '0'); } catch { /* storage blocked */ } },
  },
  mode: {
    get: () => mode,
    toggle: () => { mode = mode === 'hunt' ? 'story' : 'hunt'; try { localStorage.setItem('mc-mode', mode); } catch { /* storage blocked */ } },
  },
  volume: { get: getVolumes, set: setVolume },
  motion: { get: () => reduced, toggle: toggleMotion },
  pixel: {
    label: () => PIXELS[pixelIdx][1],
    cycle: () => {
      pixelIdx = (pixelIdx + 1) % PIXELS.length;
      scene.setPixel?.(PIXELS[pixelIdx][0]);
      try { localStorage.setItem('mc-pixel', String(PIXELS[pixelIdx][0])); } catch { /* storage blocked */ }
    },
  },
};
const screens = createScreens({
  send,
  onEnter: () => { if (autoFs && !isStandalone()) fullscreen.enter({ landscape: phone() }); unlockAudio(); entered = true; paintRotateTip(); clearTimeout(rotateTimer); rotateTimer = setTimeout(dismissRotate, 8000); },
  settings: screenSettings,
});
const pauseMenu = createPause({
  root: $('pauseMenu'),
  onOpenChange: (open) => {
    if (open) { machine.pause(); world.pause(); input.clear(); joystick.stop(); inspect.close(); puzzle.close(); casefile.close(); say('Paused.'); }
    else if (!document.hidden) { machine.resume(); world.resume(); last = performance.now(); }
  },
  onRestart: () => send('REPLAY'),
  onQuit: () => send('QUIT'),
  settings: { ...screenSettings, modeLabel: () => (machine.ctx.mode === 'hunt' ? 'Hunt mode: candles and the checkout clock.' : 'Story mode.') },
});
const paintAll = paintToggles;
paintToggles = () => { paintAll(); screens.repaint(); pauseMenu.repaint(); };
// the player's guide (built next to the game in guide/): the Chinese pages when the game is in Chinese
const paintGuideLink = () => { $('guideLink').href = getLang() === 'zh' ? '../guide/zh/' : '../guide/'; };
onLang(() => { paintGuideLink(); translatePage(document.body); paintToggles(); paintAchievements(); paintStatus(machine.ctx); });
paintGuideLink();
setLang(getLang()); // sets <html lang> and translates the page for a saved choice
paintToggles();
paintAchievements();
screens.update({ state: machine.state, ctx: machine.ctx });

// Read-only hook for browser checks.
// Hook for browser checks: read state; `send` and `tick` stand in for a ghost's touch and for waiting out the clock.
window.__mc = { get state() { return machine.state; }, get ctx() { return machine.ctx; }, scene, world, audio: audioDebug, send, tick: (ms) => machine.tick(ms) };
