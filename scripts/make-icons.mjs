// Draws the app icon in code (pixel art on a canvas, in Chrome) and writes the PNGs the PWA manifest and iOS use.
// Usage: node scripts/make-icons.mjs   (CHROME_PATH works as in shots.mjs). Output: public/icons/.
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';

const CHROMES = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter(Boolean);
const browser = await chromium.launch({ executablePath: CHROMES.find((p) => existsSync(p)) });
const page = await browser.newPage();
mkdirSync('public/icons', { recursive: true });

// 32 x 32 pixels: midnight sky, full moon, Hotel Midnight with one lit window (313), a jack-o'-lantern
const draw = (size, safe) => page.evaluate(([size, safe]) => {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const N = 32, pad = safe ? 4 : 0, cell = size / (N + pad * 2);
  const px = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round((x + pad) * cell), Math.round((y + pad) * cell), Math.ceil(w * cell), Math.ceil(h * cell)); };
  g.fillStyle = '#1c2340'; g.fillRect(0, 0, size, size);
  for (let y = 0; y < N; y++) px(y < 20 ? '#1c2340' : '#151319', -pad, y, N + pad * 2, 1);
  for (const [x, y] of [[3, 3], [9, 6], [14, 2], [27, 11], [5, 12], [20, 5]]) px('#9ea4c8', x, y);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if ((x - 4) ** 2 + (y - 4) ** 2 <= 17) px((x + y) % 5 === 0 ? '#d8d2b8' : '#f1ecd2', 21 + x, 3 + y);
  px('#382e3b', 7, 10, 14, 20); px('#2a2230', 6, 9, 16, 2); px('#2a2230', 12, 6, 4, 3);
  for (const y of [13, 17, 21]) for (const x of [9, 13, 17]) px('#151319', x, y, 2, 2);
  px('#ffb868', 13, 17, 2, 2); // Room 313 is lit
  px('#ffb868', 9, 13, 2, 2);
  px('#1c1418', 12, 25, 4, 5);
  px('#e0782e', 21, 25, 6, 5); px('#a84f1c', 23, 25, 2, 5); px('#4a3a1c', 23, 24, 2, 1);
  px('#ffd27a', 22, 26, 1, 1); px('#ffd27a', 25, 26, 1, 1); px('#ffd27a', 22, 28, 4, 1);
  return c.toDataURL('image/png').split(',')[1];
}, [size, safe]);

const out = [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['maskable-512.png', 512, true], ['apple-touch-icon.png', 180, false], ['favicon-32.png', 32, false]];
for (const [name, size, safe] of out) writeFileSync(`public/icons/${name}`, Buffer.from(await draw(size, safe), 'base64'));
await browser.close();
console.log('icons written:', out.map(([n]) => n).join(', '));
