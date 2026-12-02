// Screens before play (R16, R28): horror warning, intro captions and title card, title menu with Settings and Credits.
// UI only: buttons send machine events; main.js passes the settings it owns.
import { PREGAME } from '../machine.js';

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
    settingsBtn: $('settingsBtn'), creditsBtn: $('creditsBtn'), settings: $('settingsPanel'), credits: $('creditsPanel'),
    sound: $('setSound'), motion: $('setMotion'), pixel: $('setPixel'),
  };
  let shown = null;

  el.enter.addEventListener('click', () => { onEnter(); send('ENTER'); });
  el.skip.addEventListener('click', () => send('SKIP'));
  el.newGame.addEventListener('click', () => send('NEW_GAME'));
  const panel = (btn, node, otherBtn, other) => btn.addEventListener('click', () => {
    const open = node.hidden;
    node.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    other.hidden = true;
    otherBtn.setAttribute('aria-expanded', 'false');
  });
  panel(el.settingsBtn, el.settings, el.creditsBtn, el.credits);
  panel(el.creditsBtn, el.credits, el.settingsBtn, el.settings);
  el.sound.addEventListener('click', () => { settings.sound.toggle(); repaint(); });
  el.motion.addEventListener('click', () => { settings.motion.toggle(); repaint(); });
  el.pixel.addEventListener('click', () => { settings.pixel.cycle(); repaint(); });

  function repaint() {
    const on = settings.sound.get();
    el.sound.textContent = on ? 'On' : 'Off';
    el.sound.setAttribute('aria-pressed', String(on));
    const rm = settings.motion.get();
    el.motion.textContent = rm ? 'On' : 'Off';
    el.motion.setAttribute('aria-pressed', String(rm));
    el.pixel.textContent = settings.pixel.label();
  }

  function caption(text) {
    el.caption.classList.remove('on');
    if (!text) return;
    el.caption.textContent = text;
    void el.caption.offsetWidth;
    el.caption.classList.add('on');
    el.live.textContent = text;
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
        el.settings.hidden = el.credits.hidden = true;
        el.newGame.focus({ preventScroll: true });
        el.live.textContent = 'Midnight Checkout. The hotel remembers. New Game, Settings, Credits.';
      }
      shown = screen;
    }
    if (screen === 'intro') {
      caption(CAPTIONS[state] ?? '');
      el.card.classList.toggle('on', state === 'introTitle');
      if (state === 'introTitle') el.live.textContent = 'Hotel Midnight. October 31, 1987.';
    } else {
      el.caption.classList.remove('on');
      el.card.classList.remove('on');
    }
  }
  repaint();
  return {
    update, repaint,
    get closePanel() { return () => { const open = !el.settings.hidden || !el.credits.hidden; el.settings.hidden = el.credits.hidden = true; return open; }; },
  };
}
