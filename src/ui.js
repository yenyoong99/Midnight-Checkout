// UI plumbing only: drawer, fullscreen, status line. No game state lives here.
import { t, onLang } from './i18n.js';
export function initDrawer({ panel, btn, onChange }) {
  const small = matchMedia('(max-width: 760px), (max-height: 500px)');
  const set = (open) => {
    panel.dataset.open = String(open);
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = t(open ? 'Hide' : 'Show');
    onChange?.(open);
  };
  set(!small.matches);
  small.addEventListener('change', (e) => set(!e.matches));
  onLang(() => { btn.textContent = t(panel.dataset.open === 'true' ? 'Hide' : 'Show'); });
  btn.addEventListener('click', () => set(panel.dataset.open !== 'true'));
}

export function initFullscreen({ target, btn, say, onChange }) {
  const pick = () => target.requestFullscreen || target.webkitRequestFullscreen;
  const supported = Boolean(pick()) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
  if (!supported) return { supported: false, enter: () => {} };
  btn.hidden = false;
  const current = () => document.fullscreenElement || document.webkitFullscreenElement;
  const paint = () => {
    const on = current() === target;
    btn.textContent = t(on ? 'Exit fullscreen' : 'Fullscreen');
    btn.setAttribute('aria-pressed', String(on));
    onChange?.(on);
  };
  const fail = () => say('Fullscreen is not available here.');
  btn.addEventListener('click', async () => {
    try {
      if (current()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else await pick().call(target);
    } catch {
      fail();
    }
  });
  document.addEventListener('fullscreenchange', paint);
  onLang(paint);
  document.addEventListener('webkitfullscreenchange', paint);
  paint();
  // ENTER HOTEL: go fullscreen inside that click (the browser only allows it in a user gesture); if the browser
  // refuses, the game simply starts in the window, with no message
  // landscape: on phones, also turn the screen sideways (Android allows it once fullscreen; iOS refuses, quietly)
  const enter = ({ landscape = false } = {}) => {
    if (current()) return;
    Promise.resolve().then(() => pick().call(target))
      .then(() => (landscape ? screen.orientation?.lock?.('landscape') : null))
      .catch(() => {});
  };
  return { supported: true, enter };
}
