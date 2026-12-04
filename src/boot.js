// R23.5 loading screen. This tiny entry shows the loader at once, then fetches the 3D engine and the game as
// separate chunks (so the first paint is not waiting for 700 KB), and only lets you in once the hotel is built.
import { t, translatePage } from './i18n.js';

const $ = (id) => document.getElementById(id);
translatePage($('loader'));
const bar = $('loadBar'), status = $('loadStatus'), loader = $('loader');
const step = (k, n, text) => {
  bar.style.width = `${Math.round((k / n) * 100)}%`;
  bar.parentElement.setAttribute('aria-valuenow', String(Math.round((k / n) * 100)));
  status.textContent = t(text);
};
async function boot() {
  try {
    step(1, 4, 'Building the hotel…');
    await import('./main.js'); // three.js comes in its own chunk alongside it (vite.config.js)
    step(2, 4, 'Lighting the candles…');
    await Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]);
    step(3, 4, 'Waking the guests…');
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // the first frames are drawn
    step(4, 4, 'Ready.');
    loader.classList.add('done');
    setTimeout(() => { loader.hidden = true; $('enterBtn')?.focus({ preventScroll: true }); }, 700);
  } catch (e) {
    status.textContent = t('The hotel could not be loaded. Check your connection and reload the page.');
    loader.classList.add('failed');
    throw e;
  }
}
boot();

// PWA: offline support for the installed app (production builds only; the dev server is left alone)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
