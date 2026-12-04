// Screens before play (R16, R28): horror warning, intro captions and title card, title menu with Settings and Credits.
// UI only: buttons send machine events; main.js passes the settings it owns.
import { PREGAME } from '../machine.js';
import { t } from '../i18n.js';

const CAPTIONS = {
  introMoon: 'Some places never let their guests leave.',
  introArrive: 'Welcome to Hotel Midnight.',
  introLobby: 'Please follow all hotel regulations.',
};

export function createScreens({ send, onEnter, settings }) {
  const $ = (id) => document.getElementById(id);
  const el = {
    warning: $('warningScreen'), intro: $('introScreen'), title: $('titleScreen'),
    caption: $('introCaption'), card: $('introCard'), live: $('live'),
    enter: $('enterBtn'), skip: $('skipBtn'), newGame: $('newGameBtn'),
    settingsBtn: $('settingsBtn'), creditsBtn: $('creditsBtn'), settings: $('settingsPanel'), credits: $('creditsPanel'), achBtn: $('achBtn'), ach: $('achPanel'),
    sound: $('setSound'), motion: $('setMotion'), pixel: $('setPixel'), mode: $('setMode'), modeNote: $('modeNote'), grain: $('setGrain'), lang: $('setLang'), autoFs: $('setAutoFs'),
  };
  let shown = null;

  el.enter.addEventListener('click', () => { onEnter(); send('ENTER'); });
  el.skip.addEventListener('click', () => send('SKIP'));
  el.newGame.addEventListener('click', () => send('NEW_GAME', { mode: settings.mode.get() }));
  el.mode.addEventListener('click', () => { settings.mode.toggle(); repaint(); });
  el.grain.addEventListener('click', () => { settings.grain.toggle(); repaint(); });
  el.lang.addEventListener('click', () => { settings.lang.toggle(); repaint(); });
  el.autoFs.addEventListener('click', () => { settings.autoFs.toggle(); repaint(); });
  // Settings, Achievements and Credits: one panel open at a time
  const PANELS = [[el.settingsBtn, el.settings], [el.achBtn, el.ach], [el.creditsBtn, el.credits]];
  for (const [btn, node] of PANELS) {
    btn.addEventListener('click', () => {
      const open = node.hidden;
      for (const [b, n] of PANELS) { n.hidden = true; b.setAttribute('aria-expanded', 'false'); }
      node.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    });
  }
  el.sound.addEventListener('click', () => { settings.sound.toggle(); repaint(); });
  // R17.6 volumes: one slider per channel, heard at once
  const VOL_LABELS = { master: 'Master', music: 'Music', ambient: 'Ambience', sfx: 'Effects', ghost: 'Ghosts', heart: 'Heartbeat' };
  const sliders = {};
  const volBox = $('setVolumes');
  for (const [k, label] of Object.entries(VOL_LABELS)) {
    const row = document.createElement('label');
    row.className = 'setting vol';
    row.innerHTML = `<span>${t(label)}</span><input type="range" min="0" max="100" step="5" id="vol-${k}">`;
    const input = row.querySelector('input');
    input.addEventListener('input', () => { settings.volume.set(k, input.value / 100); input.setAttribute('aria-valuetext', t('{n} percent', { n: input.value })); });
    sliders[k] = input;
    volBox?.append(row);
  }
  el.motion.addEventListener('click', () => { settings.motion.toggle(); repaint(); });
  el.pixel.addEventListener('click', () => { settings.pixel.cycle(); repaint(); });

  function repaint() {
    const on = settings.sound.get();
    el.sound.textContent = t(on ? 'On' : 'Off');
    el.sound.setAttribute('aria-pressed', String(on));
    const rm = settings.motion.get();
    el.motion.textContent = t(rm ? 'On' : 'Off');
    el.motion.setAttribute('aria-pressed', String(rm));
    el.pixel.textContent = t(settings.pixel.label());
    el.grain.textContent = t(settings.grain.get() ? 'On' : 'Off');
    el.lang.textContent = settings.lang.label();
    el.autoFs.textContent = t(settings.autoFs.get() ? 'On' : 'Off');
    el.autoFs.setAttribute('aria-pressed', String(settings.autoFs.get()));
    el.grain.setAttribute('aria-pressed', String(settings.grain.get()));
    const hunt = settings.mode.get() === 'hunt';
    el.mode.textContent = t(hunt ? 'Hunt' : 'Story');
    el.modeNote.textContent = t(hunt
      ? 'Three candles. A ghost that reaches you puts one out; lose all three and the hotel sends you back to the start of the floor. The front desk closes at 1:00 AM.'
      : 'No candles, no clock, no wandering ghosts. Just the story and the clues.');
    const v = settings.volume.get();
    for (const [k, input] of Object.entries(sliders)) {
      input.value = String(Math.round(v[k] * 100));
      input.setAttribute('aria-valuetext', t('{n} percent', { n: input.value }));
      input.disabled = !on;
    }
  }

  function caption(text) {
    el.caption.classList.remove('on');
    if (!text) return;
    el.caption.textContent = t(text);
    void el.caption.offsetWidth;
    el.caption.classList.add('on');
    el.live.textContent = t(text);
  }

  function update({ state }) {
    const screen = state === 'warning' ? 'warning' : state === 'title' ? 'title' : PREGAME.has(state) ? 'intro' : null;
    if (screen !== shown) {
      // a focused button inside a screen that is about to hide would keep the Tab position; let it go
      const active = document.activeElement;
      if (active && ['warning', 'intro', 'title'].some((k) => k !== screen && el[k].contains(active))) active.blur();
      for (const k of ['warning', 'intro', 'title']) el[k].hidden = k !== screen;
      if (screen === 'warning') el.enter.focus({ preventScroll: true });
      if (screen === 'intro') el.skip.focus({ preventScroll: true });
      if (screen === 'title') {
        el.settings.hidden = el.credits.hidden = el.ach.hidden = true;
        el.newGame.focus({ preventScroll: true });
        el.live.textContent = t('Midnight Checkout. The hotel remembers. New Game, Settings, Achievements, Credits.');
      }
      shown = screen;
    }
    if (screen === 'intro') {
      caption(CAPTIONS[state] ?? '');
      el.card.classList.toggle('on', state === 'introTitle');
      if (state === 'introTitle') el.live.textContent = t('Hotel Midnight. October 31, 1987.');
    } else {
      el.caption.classList.remove('on');
      el.card.classList.remove('on');
    }
  }
  repaint();
  return {
    update, repaint,
    get closePanel() { return () => { const open = !el.settings.hidden || !el.credits.hidden || !el.ach.hidden; el.settings.hidden = el.credits.hidden = el.ach.hidden = true; return open; }; },
  };
}
