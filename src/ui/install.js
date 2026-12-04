// Installing the game as an app (PWA). Installed, it opens fullscreen with its own icon.
// - iPhone / iPad Safari cannot go fullscreen in a page and has no install prompt: on the warning screen,
//   a short note shows how to add the game to the Home Screen (until dismissed, or once installed).
// - Chrome / Edge / Android offer an install prompt: the title screen gets an "Install app" button.
// UI only; the service worker (public/sw.js) is registered by boot.js.
import { t } from '../i18n.js';

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function createInstall({ tip, tipClose, installBtn, say = () => {} }) {
  let dismissed = false;
  try { dismissed = localStorage.getItem('mc-a2hs') === '1'; } catch { /* storage blocked */ }
  tip.hidden = !(isIOS() && !isStandalone() && !dismissed);
  tipClose.addEventListener('click', () => {
    tip.hidden = true;
    try { localStorage.setItem('mc-a2hs', '1'); } catch { /* storage blocked */ }
  });
  // Chromium: keep the browser's install prompt for our own button
  let deferred = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; installBtn.hidden = isStandalone(); });
  addEventListener('appinstalled', () => { deferred = null; installBtn.hidden = true; say(t('Installed. Open Midnight Checkout from your home screen.')); });
  installBtn.addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice.catch(() => null);
    deferred = null;
    installBtn.hidden = true;
  });
  return { get standalone() { return isStandalone(); } };
}
