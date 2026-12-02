// V3 browser check. Usage: npm run preview, then node scripts/shots.mjs [url]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] || 'http://localhost:4173/';
const out = 'docs/shots/v3';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const errors = [];
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : extra); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = (page, st, timeout = 15000) => page.waitForFunction((s) => window.__mc.state === s, st, { timeout });
const state = (page) => page.evaluate(() => window.__mc.state);
const ctxOf = (page) => page.evaluate(() => window.__mc.ctx);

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
const shot = (page, vp, name) => page.screenshot({ path: `${out}/${vp.name}-${name}.png` });

// Door, Player and Ghost must be on screen and outside the lease panel and the top bar.
async function clear(page, label, need) {
  const r = await page.evaluate(() => {
    const box = (id) => document.getElementById(id).getBoundingClientRect().toJSON();
    return { rects: window.__mc.scene.keyRects(), panel: box('panel'), hud: box('hud'), W: innerWidth, H: innerHeight };
  });
  const hit = (a, b) => !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);
  const problems = need.filter((k) => !r.rects[k]).map((k) => `${k} missing`);
  for (const [k, q] of Object.entries(r.rects)) {
    if (q.left < 0 || q.top < 0 || q.right > r.W || q.bottom > r.H) problems.push(`${k} outside viewport`);
    if (hit(q, r.panel)) problems.push(`${k} under lease`);
    if (hit(q, r.hud)) problems.push(`${k} under top bar`);
  }
  check(`${label}: ${need.join(', ')} visible and clear of the lease`, problems.length === 0, problems.join('; '));
}
const usable = (page, ids) => page.evaluate((list) => list.every((id) => {
  const el = document.getElementById(id);
  if (!el || el.disabled) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4 || r.bottom > innerHeight || r.top < 0) return false;
  const hitEl = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return hitEl === el || el.contains(hitEl);
}), ids);

// Full run with both optional tries, on each viewport.
async function fullRun(vp) {
  const { ctx, page } = await open(vp);
  const L = vp.name;
  await wait(1600); // let the feet pass the door
  await shot(page, vp, '01-start');
  await page.dblclick('#lockedBtn');
  await wait(1250);
  check(`${L}: double click on LOCKED unlocks once`, (await state(page)) === 'unlocking');
  await clear(page, `${L} door open`, ['door', 'player']);
  await shot(page, vp, '02-door-open');

  await until(page, 'scare');
  await wait(1000);
  const sc = await page.evaluate(() => {
    const el = document.getElementById('scare');
    const r = el.getBoundingClientRect();
    return { on: el.classList.contains('on'), op: Number(getComputedStyle(el).opacity), full: r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight, z: getComputedStyle(el).zIndex };
  });
  check(`${L}: scare face covers the whole game`, sc.on && sc.op > 0.95 && sc.full, JSON.stringify(sc));
  await shot(page, vp, '03-scare');

  await until(page, 'ghost');
  await wait(900);
  check(`${L}: scare overlay gone after the reveal`, await page.evaluate(() => !document.getElementById('scare').classList.contains('on')));
  check(`${L}: Try the door and Swap signatures usable`, await usable(page, ['tryBtn', 'swapBtn']));
  await clear(page, `${L} ghost`, ['door', 'player', 'ghost']);
  await shot(page, vp, '04-ghost');

  await page.dblclick('#tryBtn');
  check(`${L}: double click on Try counts once`, (await ctxOf(page)).tries === 1);
  await until(page, 'tryBumped');
  await wait(300);
  check(`${L}: try blocks Guest (TENANT), clause 2`, /Blocked: Guest \(TENANT\), clause 2/.test(await page.textContent('#ruling')));
  await clear(page, `${L} try bump`, ['door', 'player', 'ghost']);
  await shot(page, vp, '05-try-bump');

  await until(page, 'ghost');
  await page.click('#swapBtn');
  await until(page, 'bumped');
  await wait(250);
  check(`${L}: after swap the ghost is blocked`, (await ctxOf(page)).blocked === 'ghost' && /Blocked: Ghost \(TENANT\)/.test(await page.textContent('#ruling')));
  await clear(page, `${L} bump`, ['door', 'player', 'ghost']);
  await shot(page, vp, '06-bump');
  await until(page, 'falling');
  check(`${L}: clause 3 written in ghost ink`, (await page.textContent('#c3text')).includes('LANDLORD shall go DOWN'));
  await wait(500);
  await shot(page, vp, '07-fall');

  await until(page, 'lit');
  await wait(400);
  check(`${L}: Room 213 page and floor shown`, await page.evaluate(() => !document.getElementById('page2').hidden && window.__mc.scene.debug.shownFloor === 2 && window.__mc.ctx.floor === 2));
  check(`${L}: ON and Walk to the door usable`, await usable(page, ['lightsBtn', 'walkBtn']));
  await clear(page, `${L} 213 lit`, ['door', 'player', 'ghost']);
  await shot(page, vp, '08-213-lit');

  await page.dblclick('#walkBtn');
  check(`${L}: double click on Walk counts once`, (await ctxOf(page)).walks === 1);
  await until(page, 'stopped');
  await wait(200);
  check(`${L}: ghost stops you while lights ON`, (await ctxOf(page)).stopped === 'player' && /Stopped: the ghost can see you \(lights ON\), clause 2/.test(await page.textContent('#ruling2')));
  await clear(page, `${L} 213 stopped`, ['door', 'player', 'ghost']);
  await shot(page, vp, '09-213-stopped');

  await until(page, 'lit');
  await page.click('#lightsBtn');
  await wait(1700);
  check(`${L}: lights OFF, ghost cannot see`, (await ctxOf(page)).lights === 'OFF' && (await ctxOf(page)).stopped === null);
  await clear(page, `${L} 213 dark`, ['door', 'player', 'ghost']);
  await shot(page, vp, '10-213-dark');

  await until(page, 'relit');
  await until(page, 'desk');
  await wait(300);
  check(`${L}: lobby ledger with Sign out usable`, (await usable(page, ['signBtn'])) && (await page.textContent('#leaseTitle')) === 'Guest Ledger');
  await clear(page, `${L} lobby`, ['door', 'player']);
  await shot(page, vp, '11-lobby');
  await page.dblclick('#signBtn');
  await until(page, 'done', 20000);
  await wait(700);
  await shot(page, vp, '12-end');
  const end = await page.evaluate(() => {
    const a = document.getElementById('stamp').getBoundingClientRect();
    const overlaps = ['replayBtn', 'rowYou', 'rowGhost'].filter((id) => {
      const b = document.getElementById(id).getBoundingClientRect();
      return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
    });
    return { overlaps, ghostRow: !document.getElementById('rowGhost').classList.contains('gone'), floors: [3, 2, 1].map((f) => window.__mc.scene.debug.floors[f].group.visible) };
  });
  check(`${L}: stamp clear of Replay and ledger rows`, end.overlaps.length === 0, end.overlaps.join(','));
  check(`${L}: ghost's ledger line shown, whole tower visible`, end.ghostRow && end.floors.every(Boolean));
  await page.click('#replayBtn');
  await wait(300);
  check(`${L}: replay after the end`, (await state(page)) === 'locked' && (await page.evaluate(() => !document.getElementById('page3').hidden && window.__mc.scene.debug.shownFloor === 3)));
  await ctx.close();
}

// Replay in the middle of each floor's key moments.
async function replayMid() {
  const vp = VIEWPORTS[0];
  const plan = [
    ['scare', []], ['trying', ['TRY']], ['falling', ['SWAP']], ['walking', ['SWAP', 'WALK']], ['sneaking', ['SWAP', 'LIGHTS_OFF']], ['outro', ['SWAP', 'LIGHTS_OFF', 'SIGN']],
  ];
  for (const [stop, steps] of plan) {
    const { ctx, page } = await open(vp);
    await page.click('#lockedBtn');
    const clickFor = { TRY: '#tryBtn', SWAP: '#swapBtn', WALK: '#walkBtn', LIGHTS_OFF: '#lightsBtn', SIGN: '#signBtn' };
    const waitFor = { TRY: 'ghost', SWAP: 'ghost', WALK: 'lit', LIGHTS_OFF: 'lit', SIGN: 'desk' };
    for (const s of steps) { await until(page, waitFor[s], 20000); await wait(150); await page.click(clickFor[s]); }
    await until(page, stop, 20000);
    await wait(300);
    await page.evaluate(() => document.getElementById('replayBtn').click());
    await wait(6000);
    const r = await page.evaluate(() => {
      const d = window.__mc.scene.debug;
      const a = d.actors;
      return {
        state: window.__mc.state, ctx: window.__mc.ctx, shown: d.shownFloor, vis: [3, 2, 1].map((f) => d.floors[f].group.visible),
        ghost: a.ghost.group.visible, p: [a.player.group.position.x, a.player.group.position.y, a.player.group.position.z].map((n) => +n.toFixed(2)),
        scare: document.getElementById('scare').classList.contains('on'), fade: document.querySelector('.fade').style.opacity,
        page3: !document.getElementById('page3').hidden, title: document.getElementById('leaseTitle').textContent,
        lamp: d.lights.lamp3.intensity, lamp2: d.lights.lamp2.intensity, hole: d.floors[3].hole.visible, door: d.floors[3].hinge.rotation.y,
      };
    });
    const ok = r.state === 'locked' && r.ctx.floor === 3 && r.ctx.tries === 0 && r.ctx.walks === 0 && r.ctx.lights === 'ON' && r.shown === 3
      && r.vis.join() === 'true,false,false' && !r.ghost && r.p.join() === '5.1,0,3.4' && !r.scare && Number(r.fade) === 0
      && r.page3 && r.title === 'Room 313 · Lease' && r.lamp === 9 && r.lamp2 === 0 && !r.hole && r.door === 0;
    check(`replay during ${stop} restores floor 313 and nothing restarts`, ok, JSON.stringify(r));
    await ctx.close();
  }
}

async function fullscreen() {
  const vp = VIEWPORTS[0];
  const { ctx, page } = await open(vp);
  await page.click('#lockedBtn');
  await until(page, 'ghost');
  await page.click('#swapBtn');
  await until(page, 'lit', 20000);
  await page.click('#fsBtn');
  await wait(1000);
  const a = await page.evaluate(() => ({ el: document.fullscreenElement?.id, st: window.__mc.state, floor: window.__mc.ctx.floor }));
  check('fullscreen: enters on #game in Room 213, progress kept', a.el === 'game' && a.st === 'lit' && a.floor === 2, JSON.stringify(a));
  await clear(page, 'fullscreen 213', ['door', 'player', 'ghost']);
  await page.screenshot({ path: `${out}/desktop-13-fullscreen.png` });
  await page.click('#fsBtn');
  await wait(1000);
  const b = await page.evaluate(() => ({ el: document.fullscreenElement?.id ?? null, st: window.__mc.state }));
  check('fullscreen: exits, progress kept', b.el === null && b.st === 'lit', JSON.stringify(b));
  await page.click('#lightsBtn');
  await until(page, 'desk', 20000);
  check('fullscreen: game continues after toggling', true);
  await ctx.close();

  const fctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  await fctx.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('denied')); });
  const fp = await fctx.newPage();
  fp.on('pageerror', (e) => errors.push(`[fs-fail] pageerror: ${e.message}`));
  await fp.goto(url);
  await fp.waitForSelector('#lockedBtn');
  await wait(400);
  const before = await fp.evaluate(() => document.getElementById('panel').getBoundingClientRect().toJSON());
  await fp.click('#fsBtn');
  await wait(400);
  const after = await fp.evaluate(() => ({ live: document.getElementById('live').textContent, panel: document.getElementById('panel').getBoundingClientRect().toJSON() }));
  check('fullscreen: failed request keeps layout and reports it', /not available/.test(after.live) && after.panel.top === before.top && after.panel.left === before.left);
  await fctx.close();
}

async function keyboard() {
  const { ctx, page } = await open(VIEWPORTS[0]);
  const focused = () => page.evaluate(() => document.activeElement?.id);
  await page.keyboard.press('Tab');
  check('kbd: first Tab stop is in the lease', ['lockedBtn', 'drawerBtn'].includes(await focused()));
  await page.focus('#lockedBtn');
  await page.keyboard.press('Enter');
  await until(page, 'ghost');
  await wait(300);
  check('kbd: Swap takes focus after the scare', (await focused()) === 'swapBtn');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await until(page, 'tryBumped');
  await until(page, 'ghost');
  await wait(200);
  check('kbd: focus returns to Try the door', (await focused()) === 'tryBtn');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await until(page, 'lit', 20000);
  await wait(200);
  check('kbd: ON takes focus in Room 213', (await focused()) === 'lightsBtn');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await until(page, 'stopped');
  await until(page, 'lit');
  await wait(200);
  check('kbd: focus returns to Walk to the door', (await focused()) === 'walkBtn');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await until(page, 'desk', 20000);
  await wait(200);
  check('kbd: Sign out takes focus in the lobby', (await focused()) === 'signBtn');
  await page.keyboard.press('Enter');
  await until(page, 'done', 20000);
  await wait(200);
  check('kbd: Replay takes focus at the end', (await focused()) === 'replayBtn');
  check('kbd: focus ring visible', (await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)) !== 'none');
  await page.keyboard.press('Enter');
  await wait(300);
  check('kbd: Replay by keyboard', (await state(page)) === 'locked');
  await ctx.close();
}

async function reduced() {
  const { ctx, page } = await open(VIEWPORTS[0], { reducedMotion: 'reduce' });
  check('reduced: follows prefers-reduced-motion', (await page.getAttribute('#motionBtn', 'aria-pressed')) === 'true');
  await page.evaluate(() => { window.__fadeMax = 0; const f = () => { window.__fadeMax = Math.max(window.__fadeMax, Number(document.querySelector('.fade').style.opacity || 0)); requestAnimationFrame(f); }; f(); });
  await page.click('#soundBtn');
  check('mute toggle', (await page.getAttribute('#soundBtn', 'aria-pressed')) === 'true');
  await page.click('#lockedBtn');
  await until(page, 'scare', 3000);
  await wait(500);
  const s = await page.evaluate(() => {
    const el = document.getElementById('scare');
    return { on: el.classList.contains('on'), op: Number(el.style.opacity), tf: document.getElementById('scareFace').style.transform };
  });
  check('reduced: still face shown (no lunge, no shake)', s.on && s.op > 0.9 && /translate\(0%, 0%\) scale\(1(\.000)?\)/.test(s.tf), JSON.stringify(s));
  await until(page, 'ghost', 3000);
  await page.click('#swapBtn');
  await until(page, 'lit', 3000);
  await page.click('#lightsBtn');
  await until(page, 'desk', 3000);
  check('reduced: no black fade between floors (max opacity seen is 0)', (await page.evaluate(() => window.__fadeMax)) === 0);
  await page.click('#signBtn');
  await until(page, 'done', 3000);
  check('reduced: whole run finishes within seconds', true);
  await ctx.close();
}

for (const vp of VIEWPORTS) await fullRun(vp);
await replayMid();
await fullscreen();
await keyboard();
await reduced();

console.log(errors.length ? 'CONSOLE ISSUES:\n' + errors.join('\n') : 'No console errors or warnings');
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
process.exit(failed || errors.length ? 1 : 0);
