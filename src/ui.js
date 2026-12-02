// UI plumbing only: drawer, fullscreen, status line. No game state lives here.
export function initDrawer({ panel, btn, onChange }) {
  const small = matchMedia('(max-width: 760px), (max-height: 500px)');
  const set = (open) => {
    panel.dataset.open = String(open);
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Hide' : 'Show';
    onChange?.(open);
  };
  set(!small.matches);
  small.addEventListener('change', (e) => set(!e.matches));
  btn.addEventListener('click', () => set(panel.dataset.open !== 'true'));
}

export function initFullscreen({ target, btn, say, onChange }) {
  const pick = () => target.requestFullscreen || target.webkitRequestFullscreen;
  const supported = Boolean(pick()) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
  if (!supported) return { supported: false };
  btn.hidden = false;
  const current = () => document.fullscreenElement || document.webkitFullscreenElement;
  const paint = () => {
    const on = current() === target;
    btn.textContent = on ? 'Exit fullscreen' : 'Fullscreen';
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
  document.addEventListener('webkitfullscreenchange', paint);
  paint();
  return { supported: true };
}
