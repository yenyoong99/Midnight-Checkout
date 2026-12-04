// R19.1 pause control: a menu over the game with Resume, the settings (R17.6 volumes, motion, grain, pixel size),
// Restart and Quit to title. UI only: main.js pauses the machine and the world and passes the settings it owns.
import { t } from '../i18n.js';
const VOL_LABELS = { master: 'Master', music: 'Music', ambient: 'Ambience', sfx: 'Effects', ghost: 'Ghosts', heart: 'Heartbeat' };

export function createPause({ root, onOpenChange, onRestart, onQuit, settings }) {
  const $ = (sel) => root.querySelector(sel);
  let open = false, returnFocus = null;
  const rows = $('.pause-settings');
  const toggle = (label, key) => {
    const row = document.createElement('div');
    row.className = 'setting';
    row.innerHTML = `<span data-label="${label}">${t(label)}</span><button class="menu-btn" type="button"></button>`;
    const b = row.querySelector('button');
    b.addEventListener('click', () => { if (key === 'pixel') settings.pixel.cycle(); else settings[key].toggle(); repaint(); });
    rows.append(row);
    return () => {
      if (key === 'pixel') { b.textContent = t(settings.pixel.label()); return; }
      const v = settings[key].get();
      b.textContent = t(v ? 'On' : 'Off');
      b.setAttribute('aria-pressed', String(v));
    };
  };
  const painters = [toggle('Sound', 'sound'), toggle('Reduced motion', 'motion'), toggle('Film grain', 'grain'), toggle('Pixel size', 'pixel')];
  const vols = document.createElement('div');
  vols.className = 'volumes';
  const sliders = {};
  for (const [k, label] of Object.entries(VOL_LABELS)) {
    const row = document.createElement('label');
    row.className = 'setting vol';
    row.innerHTML = `<span data-label="${label}">${t(label)}</span><input type="range" min="0" max="100" step="5">`;
    const input = row.querySelector('input');
    input.addEventListener('input', () => { settings.volume.set(k, input.value / 100); input.setAttribute('aria-valuetext', t('{n} percent', { n: input.value })); });
    sliders[k] = input;
    vols.append(row);
  }
  rows.append(vols);
  function repaint() {
    painters.forEach((p) => p());
    const v = settings.volume.get(), on = settings.sound.get();
    for (const [k, input] of Object.entries(sliders)) { input.value = String(Math.round(v[k] * 100)); input.disabled = !on; }
    $('.pause-mode').textContent = t(settings.modeLabel());
    root.querySelectorAll('[data-label]').forEach((n) => { n.textContent = t(n.dataset.label); });
  }
  function show(v) {
    if (v === open) return;
    open = v;
    root.hidden = !v;
    if (v) { returnFocus = document.activeElement; repaint(); $('.pause-resume').focus({ preventScroll: true }); }
    else if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    onOpenChange(v);
  }
  $('.pause-resume').addEventListener('click', () => show(false));
  $('.pause-restart').addEventListener('click', () => { show(false); onRestart(); });
  $('.pause-quit').addEventListener('click', () => { show(false); onQuit(); });
  // keys pressed inside the menu never reach the game (Esc and P still close it)
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.code === 'KeyP') { e.preventDefault(); show(false); } e.stopPropagation(); });
  return { show, toggle: () => show(!open), get isOpen() { return open; }, repaint };
}
