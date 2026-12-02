// Browser check: screenshots + console errors + interaction checks. Usage: node scripts/shots.mjs [url]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] || 'http://localhost:4173/';
const out = 'docs/shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const errors = [];
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok, extra }); console.log(ok ? 'PASS' : 'FAIL', name, extra); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const state = (page) => page.evaluate(() => window.__mc.state);

async function run(label, viewport, { mobile = false } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`[${label}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${label}] pageerror: ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('#lockedBtn');
  await wait(400);
  await page.screenshot({ path: `${out}/${label}-1-start.png` });
  // double click: only one UNLOCK
  await page.dblclick('#lockedBtn');
  await wait(1300);
  check(`${label}: after double click state is unlocking`, (await state(page)) === 'unlocking');
  await wait(900);
  await page.screenshot({ path: `${out}/${label}-2-door-open.png` });
  await page.waitForFunction(() => window.__mc.state === 'ghost', null, { timeout: 8000 });
  await wait(500);
  await page.screenshot({ path: `${out}/${label}-3-ghost.png` });
  const swapVisible = await page.isVisible('#swapBtn');
  check(`${label}: Swap signatures visible when ghost appears`, swapVisible);
  if (label === 'desktop') {
    // keyboard path: focus is on the button when last input was keyboard
  }
  await page.click('#swapBtn');
  await page.click('#swapBtn', { force: true }).catch(() => {});
  check(`${label}: tenant is ghost after exactly one swap`, (await page.evaluate(() => window.__mc.ctx.tenant)) === 'ghost');
  await wait(2000);
  await page.screenshot({ path: `${out}/${label}-4a-bounce.png` });
  await page.waitForFunction(() => window.__mc.state === 'done', null, { timeout: 12000 });
  await wait(600);
  await page.screenshot({ path: `${out}/${label}-4-end.png` });
  const overlap = await page.evaluate(() => {
    const a = document.getElementById('stamp').getBoundingClientRect();
    const b = document.getElementById('replayBtn').getBoundingClientRect();
    return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
  });
  check(`${label}: stamp does not overlap Replay`, !overlap);
  await page.click('#replayBtn');
  await wait(300);
  const reset = await page.evaluate(() => ({ s: window.__mc.state, c: window.__mc.ctx }));
  check(`${label}: replay restores locked state`, reset.s === 'locked' && !reset.c.doorOpen && reset.c.tenant === 'player');
  await ctx.close();
}

await run('desktop', { width: 1280, height: 720 });
await run('narrow', { width: 390, height: 780 }, { mobile: true });

// Keyboard-only run + mid-run replay + mute
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`[kbd] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[kbd] pageerror: ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('#lockedBtn');
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.id);
  check('kbd: first Tab focuses LOCKED', focused === 'lockedBtn', focused);
  await page.keyboard.press('Enter');
  await wait(1000);
  await page.keyboard.press('Tab'); // Replay (mid-run)
  await wait(300);
  const act = await page.evaluate(() => document.activeElement?.id);
  await page.keyboard.press('Enter');
  await wait(300);
  check('kbd: mid-run Replay resets', (await state(page)) === 'locked', act);
  await wait(6000);
  check('kbd: no stale timers advance after Replay', (await state(page)) === 'locked');
  await page.focus('#lockedBtn');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__mc.state === 'ghost', null, { timeout: 9000 });
  await wait(300);
  const f2 = await page.evaluate(() => document.activeElement?.id);
  check('kbd: Swap button takes focus after keyboard input', f2 === 'swapBtn', f2);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__mc.state === 'done', null, { timeout: 12000 });
  check('kbd: full run by keyboard', true);
  await page.click('#soundBtn');
  check('mute toggle', (await page.getAttribute('#soundBtn', 'aria-pressed')) === 'true');
  await page.click('#motionBtn');
  check('motion toggle', (await page.getAttribute('#motionBtn', 'aria-pressed')) === 'true');
  await page.click('#replayBtn');
  // reduced-motion full run
  await page.click('#lockedBtn');
  await page.waitForFunction(() => window.__mc.state === 'ghost', null, { timeout: 3000 });
  await page.click('#swapBtn');
  await page.waitForFunction(() => window.__mc.state === 'done', null, { timeout: 3000 });
  check('reduced motion run finishes quickly', true);
  await page.screenshot({ path: `${out}/reduced-end.png` });
  await ctx.close();
}

console.log(errors.length ? 'CONSOLE ISSUES:\n' + errors.join('\n') : 'No console errors or warnings');
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
process.exit(failed || errors.length ? 1 : 0);
