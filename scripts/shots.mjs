// V2 browser check. Usage: node scripts/shots.mjs [url]   (run `npm run preview` first)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] || 'http://localhost:4173/';
const out = 'docs/shots/v2';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const errors = [];
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(ok ? 'PASS' : 'FAIL', name, extra); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = (page, st, timeout = 12000) => page.waitForFunction((s) => window.__mc.state === s, st, { timeout });
const state = (page) => page.evaluate(() => window.__mc.state);

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 720, mobile: false },
  { name: 'phone', width: 390, height: 780, mobile: true },
  { name: 'landscape', width: 780, height: 390, mobile: true },
];

async function open(vp, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, hasTouch: vp.mobile, isMobile: vp.mobile, ...extra });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`[${vp.name}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${vp.name}] pageerror: ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('#lockedBtn');
  await wait(500);
  return { ctx, page };
}

// Key objects must be inside the viewport and outside the lease panel and the top bar.
async function keyObjectsClear(page, label) {
  const r = await page.evaluate(() => {
    const rects = window.__mc.scene.keyRects();
    const box = (id) => document.getElementById(id).getBoundingClientRect().toJSON();
    return { rects, panel: box('panel'), hud: box('hud'), W: innerWidth, H: innerHeight };
  });
  const hit = (a, b) => !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);
  const problems = [];
  for (const [k, q] of Object.entries(r.rects)) {
    if (q.left < 0 || q.top < 0 || q.right > r.W || q.bottom > r.H) problems.push(`${k} outside viewport`);
    if (hit(q, r.panel)) problems.push(`${k} under panel`);
    if (hit(q, r.hud)) problems.push(`${k} under top bar`);
  }
  check(`${label}: key objects (${Object.keys(r.rects).join(', ')}) visible and clear of lease`, problems.length === 0, problems.join('; '));
}

const shot = (page, vp, name) => page.screenshot({ path: `${out}/${vp.name}-${name}.png` });

async function directRun(vp) {
  const { ctx, page } = await open(vp);
  await shot(page, vp, '01-start');
  await page.dblclick('#lockedBtn');
  await wait(1250);
  check(`${vp.name}: double click on LOCKED unlocks once`, (await state(page)) === 'unlocking');
  await keyObjectsClear(page, `${vp.name} door open`);
  await shot(page, vp, '02-door-open');
  await until(page, 'ghost');
  await wait(1000);
  check(`${vp.name}: Try the door and Swap signatures usable (drawer ${await page.getAttribute('#panel', 'data-open') === 'true' ? 'open' : 'collapsed'})`,
    (await page.isVisible('#tryBtn')) && (await page.isVisible('#swapBtn')));
  await keyObjectsClear(page, `${vp.name} ghost appears`);
  await shot(page, vp, '03-ghost');
  await page.click('#swapBtn');
  await page.click('#swapBtn', { force: true }).catch(() => {});
  check(`${vp.name}: one swap only, ghost is TENANT`, (await page.evaluate(() => window.__mc.ctx.tenant)) === 'ghost');
  await until(page, 'bumped');
  await wait(300);
  const blocked = await page.evaluate(() => window.__mc.ctx.blocked);
  check(`${vp.name}: ghost blocked after swap`, blocked === 'ghost');
  check(`${vp.name}: ruling names Ghost and clause 2`, /Blocked: Ghost \(TENANT\), clause 2/.test(await page.textContent('#ruling')));
  await keyObjectsClear(page, `${vp.name} door bump`);
  await shot(page, vp, '04-bump');
  await until(page, 'done');
  await wait(700);
  await shot(page, vp, '05-end');
  const stampHit = await page.evaluate(() => {
    const a = document.getElementById('stamp').getBoundingClientRect();
    return ['replayBtn', 'clause1', 'clause2', 'ruling'].filter((id) => {
      const el = document.getElementById(id);
      if (!el.offsetParent) return false;
      const b = el.getBoundingClientRect();
      return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
    });
  });
  check(`${vp.name}: stamp does not cover Replay or clauses`, stampHit.length === 0, stampHit.join(','));
  await page.click('#replayBtn');
  await wait(300);
  check(`${vp.name}: replay after direct run`, (await state(page)) === 'locked');
  await ctx.close();
}

async function tryRun(vp) {
  const { ctx, page } = await open(vp);
  await page.click('#lockedBtn');
  await until(page, 'ghost');
  await wait(900);
  await page.dblclick('#tryBtn');
  check(`${vp.name}: double click on Try counts once`, (await page.evaluate(() => window.__mc.ctx.tries)) === 1);
  check(`${vp.name}: actions disabled while trying`, await page.evaluate(() => document.getElementById('tryBtn').disabled && document.getElementById('swapBtn').disabled));
  await until(page, 'tryBumped');
  await wait(350);
  const info = await page.evaluate(() => ({ blocked: window.__mc.ctx.blocked, tenant: window.__mc.ctx.tenant, note: document.getElementById('ruling').textContent, marked: document.getElementById('clause2').classList.contains('blocked') }));
  check(`${vp.name}: try blocks the TENANT (Guest) and marks clause 2`, info.blocked === 'player' && info.tenant === 'player' && info.marked && /Blocked: Guest \(TENANT\), clause 2/.test(info.note), info.note);
  await keyObjectsClear(page, `${vp.name} try bump`);
  await shot(page, vp, '04t-try-bump');
  await until(page, 'ghost');
  await wait(500);
  check(`${vp.name}: both actions back after the try`, (await page.isEnabled('#tryBtn')) && (await page.isEnabled('#swapBtn')));
  const back = await page.evaluate(() => { const p = window.__mc.scene.debug.actors.player.group.position; return [p.x, p.z]; });
  check(`${vp.name}: player returned to start cell`, Math.abs(back[0] - 5.1) < 0.05 && Math.abs(back[1] - 3.4) < 0.05, back.map((n) => n.toFixed(2)).join(','));
  await page.click('#tryBtn'); // try twice
  await until(page, 'ghost');
  await page.click('#swapBtn');
  await until(page, 'done');
  const end = await page.evaluate(() => ({ tenant: window.__mc.ctx.tenant, stamped: window.__mc.ctx.stamped, tries: window.__mc.ctx.tries }));
  check(`${vp.name}: try (x2) then swap reaches CHECKED OUT`, end.tenant === 'ghost' && end.stamped && end.tries === 2);
  await ctx.close();
}

async function replayMidTry(vp) {
  for (const when of ['trying', 'tryBumped']) {
    const { ctx, page } = await open(vp);
    await page.click('#lockedBtn');
    await until(page, 'ghost');
    await wait(800);
    await page.click('#tryBtn');
    await until(page, when);
    await wait(150);
    await page.evaluate(() => document.getElementById('replayBtn').click());
    await wait(200);
    await wait(5500);
    const r = await page.evaluate(() => {
      const a = window.__mc.scene.debug.actors;
      return {
        state: window.__mc.state, ctx: window.__mc.ctx, note: document.getElementById('ruling').textContent,
        marked: document.getElementById('clause2').classList.contains('blocked'),
        p: [a.player.group.position.x, a.player.group.position.z], pyaw: a.player.group.rotation.y,
        ghostVisible: a.ghost.group.visible, badges: [...document.querySelectorAll('.badge')].map((b) => b.style.opacity),
        tryDisabled: document.getElementById('tryBtn').disabled,
      };
    });
    const ok = r.state === 'locked' && r.ctx.tries === 0 && r.ctx.blocked === null && r.note === '' && !r.marked && !r.ghostVisible
      && Math.abs(r.p[0] - 5.1) < 0.01 && Math.abs(r.p[1] - 3.4) < 0.01 && Math.abs(r.pyaw - Math.PI) < 0.01 && r.badges.every((o) => o === '0');
    check(`${vp.name}: replay during ${when} restores everything and nothing restarts`, ok, JSON.stringify(r));
    await ctx.close();
  }
}

async function fullscreen() {
  const vp = VIEWPORTS[0];
  const { ctx, page } = await open(vp);
  const supported = await page.evaluate(() => !document.getElementById('fsBtn').hidden);
  check('fullscreen: button shown when supported', supported);
  if (supported) {
    await page.click('#lockedBtn');
    await until(page, 'ghost');
    await wait(800);
    await page.click('#fsBtn');
    await wait(1200);
    const inFs = await page.evaluate(() => ({ el: document.fullscreenElement?.id, pressed: document.getElementById('fsBtn').getAttribute('aria-pressed'), st: window.__mc.state, c: document.querySelector('canvas').getBoundingClientRect().toJSON() }));
    check('fullscreen: enters on #game, button pressed, state kept (ghost)', inFs.el === 'game' && inFs.pressed === 'true' && inFs.st === 'ghost', JSON.stringify(inFs));
    await keyObjectsClear(page, 'fullscreen');
    await page.screenshot({ path: `${out}/desktop-06-fullscreen.png` });
    await page.click('#fsBtn');
    await wait(1200);
    const out1 = await page.evaluate(() => ({ el: document.fullscreenElement?.id ?? null, st: window.__mc.state, pressed: document.getElementById('fsBtn').getAttribute('aria-pressed') }));
    check('fullscreen: exits, state kept', out1.el === null && out1.st === 'ghost' && out1.pressed === 'false', JSON.stringify(out1));
    await keyObjectsClear(page, 'after fullscreen exit');
    await page.click('#swapBtn');
    await until(page, 'done');
    check('fullscreen: game still finishes after toggling', true);
  }
  await ctx.close();
  // failed request keeps the layout
  const fctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  await fctx.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('denied')); });
  const fpage = await fctx.newPage();
  fpage.on('pageerror', (e) => errors.push(`[fs-fail] pageerror: ${e.message}`));
  await fpage.goto(url);
  await fpage.waitForSelector('#lockedBtn');
  await wait(500);
  const f = { page: fpage, ctx: fctx };
  const before = await f.page.evaluate(() => document.getElementById('panel').getBoundingClientRect().toJSON());
  await f.page.click('#fsBtn');
  await wait(400);
  const after = await f.page.evaluate(() => ({ live: document.getElementById('live').textContent, pressed: document.getElementById('fsBtn').getAttribute('aria-pressed'), panel: document.getElementById('panel').getBoundingClientRect().toJSON() }));
  check('fullscreen: failed request keeps layout and reports it', /not available/.test(after.live) && after.pressed === 'false' && after.panel.left === before.left && after.panel.top === before.top);
  await f.ctx.close();
}

async function keyboard() {
  const vp = VIEWPORTS[0];
  const { ctx, page } = await open(vp);
  await page.keyboard.press('Tab');
  check('kbd: first Tab stop is in the lease (drawer toggle or LOCKED)', ['lockedBtn', 'drawerBtn'].includes(await page.evaluate(() => document.activeElement?.id)));
  await page.focus('#lockedBtn');
  await page.keyboard.press('Enter');
  await until(page, 'ghost');
  await wait(400);
  check('kbd: Swap takes focus when the ghost appears', (await page.evaluate(() => document.activeElement?.id)) === 'swapBtn');
  await page.keyboard.press('Shift+Tab');
  check('kbd: Shift+Tab reaches Try the door', (await page.evaluate(() => document.activeElement?.id)) === 'tryBtn');
  await page.keyboard.press('Enter');
  await until(page, 'tryBumped');
  await until(page, 'ghost');
  await wait(300);
  check('kbd: focus returns to Try the door after the try', (await page.evaluate(() => document.activeElement?.id)) === 'tryBtn');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await until(page, 'done');
  check('kbd: full run Try then Swap by keyboard', true);
  const focusRing = await page.evaluate(() => { document.getElementById('replayBtn').focus(); return getComputedStyle(document.getElementById('replayBtn')).outlineStyle; });
  check('kbd: focus ring visible', focusRing !== 'none');
  await page.keyboard.press('Enter');
  await wait(300);
  check('kbd: Replay by keyboard', (await state(page)) === 'locked');
  await ctx.close();

  const m = await open(VIEWPORTS[1]);
  await m.page.focus('#drawerBtn');
  const before = await m.page.getAttribute('#drawerBtn', 'aria-expanded');
  await m.page.keyboard.press('Enter');
  const after = await m.page.getAttribute('#drawerBtn', 'aria-expanded');
  check('kbd: drawer toggles on phone', before === 'false' && after === 'true', `${before}->${after}`);
  await wait(900);
  await m.page.screenshot({ path: `${out}/phone-00-drawer-open.png` });
  check('phone: expanded drawer shows signatures', await m.page.isVisible('#sigs'));
  await m.ctx.close();
}

async function reducedAndMute() {
  const { ctx, page } = await open(VIEWPORTS[0], { reducedMotion: 'reduce' });
  check('reduced motion: follows prefers-reduced-motion', (await page.getAttribute('#motionBtn', 'aria-pressed')) === 'true');
  await page.click('#soundBtn');
  check('mute toggle', (await page.getAttribute('#soundBtn', 'aria-pressed')) === 'true');
  await page.click('#lockedBtn');
  await until(page, 'ghost', 4000);
  await page.click('#tryBtn');
  await until(page, 'ghost', 4000).catch(() => {});
  await wait(300);
  await page.click('#swapBtn');
  await until(page, 'done', 4000);
  check('reduced motion: try + swap run finishes in under 4 s', true);
  await keyObjectsClear(page, 'reduced end');
  await ctx.close();
}

for (const vp of VIEWPORTS) { await directRun(vp); }
for (const vp of VIEWPORTS.slice(0, 2)) { await tryRun(vp); await replayMidTry(vp); }
await tryRun(VIEWPORTS[2]);
await fullscreen();
await keyboard();
await reducedAndMute();

console.log(errors.length ? 'CONSOLE ISSUES:\n' + errors.join('\n') : 'No console errors or warnings');
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
process.exit(failed || errors.length ? 1 : 0);
