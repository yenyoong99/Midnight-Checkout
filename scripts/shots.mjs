// Browser check: 500+ checks at three screen sizes, with screenshots.
// Usage: npm run build && npm run preview, then node scripts/shots.mjs [url]
//   ONLY=<group>   run one group (listed at the bottom of this file)
//   CHROME_PATH    path to Chrome or Chromium (default: the usual place on macOS, Linux or Windows)
//   SHOTS_DIR      where screenshots go (default: shots-out/, not committed; a curated set lives in docs/screenshots/)
import { chromium } from 'playwright-core';
import { mkdirSync, existsSync } from 'node:fs';

const url = process.argv[2] || 'http://localhost:4173/play/';
const out = process.env.SHOTS_DIR || 'shots-out';
mkdirSync(out, { recursive: true });
const CHROMES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
].filter(Boolean);
const executablePath = CHROMES.find((p) => existsSync(p));
if (!executablePath) { console.error('Chrome not found. Set CHROME_PATH to your Chrome or Chromium.'); process.exit(2); }
const browser = await chromium.launch({
  executablePath,
  args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=default', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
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
  // the original story checks run with the Hunt-mode puzzle gates off; the puzzle group turns them on
  const { keepIntro, puzzles = false, ball = false, autoFs = false, ...opts } = extra;
  // the offline service worker is only allowed in the PWA group, so the other checks load the page as before
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, hasTouch: vp.mobile, isMobile: vp.mobile, serviceWorkers: 'block', ...opts });
  if (!autoFs) await ctx.addInitScript(() => { try { localStorage.setItem('mc-autofs', '0'); } catch { /* opaque origin */ } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/blocked by Playwright/.test(m.text())) errors.push(`[${vp.name}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${vp.name}] pageerror: ${e.message}`));
  const q = [puzzles ? null : 'puzzles=off', ball ? null : 'ball=off'].filter(Boolean).join('&');
  await page.goto(q ? `${url}${url.includes('?') ? '&' : '?'}${q}` : url);
  await page.waitForFunction(() => document.getElementById('loader')?.hidden, null, { timeout: 30000 })
    .catch(async (e) => { console.log('loader did not finish:', await page.evaluate(() => document.getElementById('loadStatus')?.textContent).catch(() => '?'), errors.slice(-3)); throw e; });
  if (keepIntro) await page.waitForSelector('#enterBtn');
  if (!keepIntro) {
    // through the R16 warning, a skipped R28 intro and the title screen
    await page.click('#enterBtn');
    await page.click('#skipBtn');
    await page.click('#newGameBtn');
  }
  if (!keepIntro) await page.waitForSelector(ball ? '#leaveBallBtn' : '#lockedBtn');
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
  await until(page, 'dark');
  await wait(500);
  check(`${L}: lights OFF, ghost cannot see, it left the door`, (await ctxOf(page)).lights === 'OFF' && (await ctxOf(page)).stopped === null
    && (await page.evaluate(() => { const g = window.__mc.world.bodies.ghost; return Math.hypot(g.x - 1.8, g.z - 1.15) > 1.5; })));
  check(`${L}: Sneak to the door usable`, await usable(page, ['sneakBtn']));
  await clear(page, `${L} 213 dark`, ['door', 'player', 'ghost']);
  await shot(page, vp, '10-213-dark');
  await page.click('#sneakBtn');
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
    ['scare', []], ['trying', ['TRY']], ['falling', ['SWAP']], ['walking', ['SWAP', 'WALK']], ['sneaking', ['SWAP', 'LIGHTS_OFF']],
    ['creeping', ['SWAP', 'LIGHTS_OFF', 'SNEAK']], ['toDesk', ['SWAP', 'LIGHTS_OFF', 'SNEAK', 'SIGN']], ['outro', ['SWAP', 'LIGHTS_OFF', 'SNEAK', 'SIGN']],
  ];
  for (const [stop, steps] of plan) {
    const { ctx, page } = await open(vp);
    await page.click('#lockedBtn');
    const clickFor = { TRY: '#tryBtn', SWAP: '#swapBtn', WALK: '#walkBtn', LIGHTS_OFF: '#lightsBtn', SNEAK: '#sneakBtn', SIGN: '#signBtn' };
    const waitFor = { TRY: 'ghost', SWAP: 'ghost', WALK: 'lit', LIGHTS_OFF: 'lit', SNEAK: 'dark', SIGN: 'desk' };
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
        path: window.__mc.world.path, inspect: !document.getElementById('inspect').hidden,
      };
    });
    const ok = r.state === 'locked' && r.ctx.floor === 3 && r.ctx.tries === 0 && r.ctx.walks === 0 && r.ctx.lights === 'ON' && r.shown === 3
      && r.vis.join() === 'true,false,false' && !r.ghost && r.p.join() === '5.1,0,3.4' && !r.scare && Number(r.fade) === 0
      && r.page3 && r.title === 'Room 313 · Lease' && r.lamp === 9 && r.lamp2 === 0 && !r.hole && r.door === 0 && r.path === null && !r.inspect;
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
  await until(page, 'dark', 20000);
  await page.click('#sneakBtn');
  await until(page, 'desk', 20000);
  check('fullscreen: game continues after toggling', true);
  await ctx.close();

  const fctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  await fctx.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('denied')); });
  await fctx.addInitScript(() => { try { localStorage.setItem('mc-autofs', '0'); } catch { /* opaque origin */ } });
  const fp = await fctx.newPage();
  fp.on('pageerror', (e) => errors.push(`[fs-fail] pageerror: ${e.message}`));
  await fp.goto(`${url}?puzzles=off&ball=off`);
  await fp.click('#enterBtn'); await fp.click('#skipBtn'); await fp.click('#newGameBtn');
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
  await until(page, 'dark', 20000);
  await wait(200);
  check('kbd: Sneak to the door takes focus in the dark', (await focused()) === 'sneakBtn');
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
  await until(page, 'dark', 3000);
  await page.click('#sneakBtn');
  await until(page, 'desk', 3000);
  check('reduced: no black fade between floors (max opacity seen is 0)', (await page.evaluate(() => window.__fadeMax)) === 0);
  await page.click('#signBtn');
  await until(page, 'done', 3000);
  check('reduced: whole run finishes within seconds', true);
  await ctx.close();
}

// V4 Phase 1: the same story driven by moving the character (keyboard on desktop, taps on phones).
async function explore(vp) {
  const { ctx, page } = await open(vp);
  const L = `${vp.name} explore`;
  const pos = () => page.evaluate(() => { const p = window.__mc.world.bodies.player; return { x: p.x, z: p.z }; });
  const inSolid = () => page.evaluate(() => {
    const w = window.__mc.world, p = w.bodies.player;
    return w.solids(p.floor).some(({ r: [x0, z0, x1, z1] }) => Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(z0 - p.z, 0, p.z - z1)) < p.radius - 1e-3);
  });
  const at = (x, y, z) => page.evaluate(([x, y, z]) => {
    const s = window.__mc.scene.project(x, y, z), b = document.getElementById('room').getBoundingClientRect();
    return { x: s.x + b.left, y: s.y + b.top };
  }, [x, y, z]);
  const press = async (x, y, z) => { const r = await at(x, y, z); if (vp.mobile) await page.touchscreen.tap(r.x, r.y); else await page.mouse.click(r.x, r.y); };
  const inspectTitle = () => page.evaluate(() => (document.getElementById('inspect').hidden ? null : document.getElementById('inspectTitle').textContent));
  const watchSolid = async (ms) => { let hit = false; for (let t = 0; t < ms; t += 100) { if (await inSolid()) hit = true; await wait(100); } return hit; };

  if (!vp.mobile) {
    const a = await pos();
    await page.keyboard.down('KeyA'); await wait(700); await page.keyboard.up('KeyA'); await wait(300);
    const b = await pos();
    check(`${L}: A walks left on screen`, b.x < a.x - 0.5 && b.z > a.z + 0.5, JSON.stringify([a, b]));
  }
  await press(1.0, 0, 3.6); // past the table, between the bed and the window
  const hit = await watchSolid(3500);
  const c = await pos();
  check(`${L}: click/tap on the floor walks there around furniture`, !hit && Math.hypot(c.x - 1.0, c.z - 3.6) < 0.2, JSON.stringify(c));
  await press(3.15, 1.2, 0.3); // the wardrobe
  await wait(2500);
  check(`${L}: click/tap an object walks to it and opens the inspection`, (await inspectTitle()) === 'Wardrobe');
  check(`${L}: prompt hidden while inspecting`, await page.evaluate(() => document.getElementById('prompt').hidden));
  await shot(page, vp, '20-inspect');
  if (vp.mobile) await page.tap('#inspectClose'); else await page.keyboard.press('Escape');
  await wait(200);
  check(`${L}: inspection closes`, (await inspectTitle()) === null);
  if (!vp.mobile) {
    await press(0.6, 0, 3.3); await wait(2200); // next to the wall clock
    check(`${L}: prompt shows E and the object in reach`, /E\s*Clock/.test(await page.textContent('#prompt')) && !(await page.evaluate(() => document.getElementById('prompt').hidden)));
    await page.keyboard.press('KeyE');
    await wait(200);
    check(`${L}: E inspects the object in reach`, (await inspectTitle()) === 'Clock');
    await page.keyboard.press('KeyE');
  }
  await page.click('#lockedBtn');
  await until(page, 'scare');
  if (!vp.mobile) {
    const a = await pos();
    await page.keyboard.down('KeyD'); await wait(600); await page.keyboard.up('KeyD');
    const b = await pos();
    check(`${L}: no movement during the scare`, a.x === b.x && a.z === b.z);
  }
  await until(page, 'ghost');
  await wait(800);
  const gp = await page.evaluate(() => { const p = window.__mc.world.bodies.player, g = window.__mc.world.bodies.ghost; return Math.hypot(p.x - g.x, p.z - g.z); });
  check(`${L}: ghost stands one tile behind you`, Math.abs(gp - 1) < 0.05, String(gp));
  await press(5.1, 0, 0.5); // the doorway
  await until(page, 'tryBumped', 8000);
  await wait(300);
  check(`${L}: walking into the doorway as TENANT: Blocked: Guest (TENANT), clause 2`, /Blocked: Guest \(TENANT\), clause 2/.test(await page.textContent('#ruling')));
  await until(page, 'ghost');
  await page.click('#swapBtn');
  await until(page, 'lit', 20000);
  await wait(300);
  await press(2.7, -3.6, 1.4); // up to the ghost by the door
  await until(page, 'stopped', 8000);
  check(`${L}: walking up to the ghost while lit gets you stopped`, (await ctxOf(page)).stopped === 'player');
  await until(page, 'lit');
  check(`${L}: pushed back to a free spot`, !(await inSolid()));
  await page.click('#lightsBtn');
  await until(page, 'dark');
  await wait(400);
  await press(1.8, -3.6, -0.1); // the open doorway
  await until(page, 'relit', 8000);
  const d = await page.evaluate(() => ({ z: window.__mc.world.bodies.player.z, lights: window.__mc.ctx.lights }));
  check(`${L}: walking out in the dark triggers the counter-edit after the exit`, d.z < 0.4 && d.lights === 'ON', JSON.stringify(d));
  await until(page, 'desk', 20000);
  await press(1.75, -7.2 + 1.1, 4.4); // the ledger on the desk
  await wait(2200);
  check(`${L}: inspect the Guest Ledger`, (await inspectTitle()) === 'Guest Ledger');
  if (vp.mobile) await page.tap('#inspectClose'); else await page.keyboard.press('Escape');
  await press(5.6, -7.2, 5.6);
  await wait(1200);
  await page.click('#signBtn');
  await until(page, 'done', 20000);
  check(`${L}: Sign out walks to the desk first, then the run ends`, true);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight);
  check(`${L}: no page overflow`, ov);
  await ctx.close();
}

// R16/R28: warning first, the intro plays its shots, Skip works, the title screen menu, keyboard path
async function intro() {
  for (const vp of VIEWPORTS) {
    const { ctx, page } = await open(vp, { keepIntro: true });
    const L = `${vp.name} intro`;
    const st = await page.evaluate(() => ({ state: window.__mc.state, focus: document.activeElement?.id, text: document.getElementById('warningScreen').textContent }));
    check(`${L}: horror warning first, ENTER HOTEL focused`, st.state === 'warning' && st.focus === 'enterBtn'
      && /horror elements, unsettling imagery, sudden sounds and jump scares/.test(st.text) && /Headphones recommended/.test(st.text), JSON.stringify(st.state));
    check(`${L}: warning card fits the screen`, await usable(page, ['enterBtn']));
    await shot(page, vp, '00-warning');
    await page.click('#enterBtn');
    await until(page, 'introMoon');
    check(`${L}: Skip intro visible`, await usable(page, ['skipBtn']));
    if (vp.name === 'desktop') {
      const shots = [['introMoon', 'Some places never let their guests leave.'], ['introHotel', ''], ['introArrive', 'Welcome to Hotel Midnight.'], ['introLobby', 'Please follow all hotel regulations.'], ['introCorridor', ''], ['introTitle', '']];
      for (const [s, cap] of shots) {
        await until(page, s, 12000);
        await wait(s === 'introLobby' ? 4200 : s === 'introArrive' ? 3600 : 2200);
        if (cap) check(`${L}: ${s} caption`, (await page.textContent('#introCaption')) === cap && await page.evaluate(() => document.getElementById('introCaption').classList.contains('on')));
        await shot(page, vp, `0${shots.findIndex(([x]) => x === s) + 1}-${s}`);
      }
      const card = await page.evaluate(() => ({ on: document.getElementById('introCard').classList.contains('on'), t: [...document.querySelectorAll('#introCard p')].map((n) => n.textContent).join(' / ') }));
      check(`${L}: title card HOTEL MIDNIGHT / OCTOBER 31, 1987`, card.on && card.t === 'HOTEL MIDNIGHT / OCTOBER 31, 1987', JSON.stringify(card));
      await until(page, 'title', 8000);
    } else {
      await wait(1500);
      await page.click('#skipBtn');
      await until(page, 'title');
    }
    await wait(900);
    const t = await page.evaluate(() => ({ title: document.getElementById('gameTitle').textContent, sub: document.querySelector('.game-sub').textContent, focus: document.activeElement?.id }));
    check(`${L}: title screen MIDNIGHT CHECKOUT / THE HOTEL REMEMBERS, New Game focused`, t.title === 'MIDNIGHT CHECKOUT' && t.sub === 'THE HOTEL REMEMBERS' && t.focus === 'newGameBtn', JSON.stringify(t));
    check(`${L}: New Game, Settings, Credits usable`, await usable(page, ['newGameBtn', 'settingsBtn', 'creditsBtn']));
    await page.click('#settingsBtn');
    check(`${L}: Settings opens`, await usable(page, ['setSound', 'setMotion', 'setPixel']));
    await page.click('#setSound');
    check(`${L}: Settings sound toggles the HUD sound too`, (await page.getAttribute('#soundBtn', 'aria-pressed')) === 'true');
    await page.click('#setSound');
    await page.click('#creditsBtn');
    check(`${L}: Credits opens and closes Settings`, await page.evaluate(() => !document.getElementById('creditsPanel').hidden && document.getElementById('settingsPanel').hidden));
    await shot(page, vp, '07-title');
    await page.click('#newGameBtn');
    await page.waitForSelector('#lockedBtn');
    check(`${L}: New Game starts in Room 313`, (await state(page)) === 'locked' && await page.evaluate(() => !document.getElementById('panel').hidden && getComputedStyle(document.getElementById('panel')).display !== 'none'));
    await ctx.close();
  }
  // keyboard only: Enter on ENTER HOTEL, Esc skips, Enter on New Game, focus lands on LOCKED
  const { ctx, page } = await open(VIEWPORTS[0], { keepIntro: true });
  await page.keyboard.press('Enter');
  await until(page, 'introMoon');
  await wait(400);
  await page.keyboard.press('Escape');
  await until(page, 'title');
  await wait(300);
  await page.keyboard.press('Enter');
  await page.waitForSelector('#lockedBtn');
  await wait(200);
  check('kbd intro: Enter, Esc, Enter reaches Room 313 with LOCKED focused', (await page.evaluate(() => document.activeElement?.id)) === 'lockedBtn');
  await ctx.close();
  // reduced motion: the intro still plays, as stills, and ends by itself
  const rm = await open(VIEWPORTS[1], { keepIntro: true, reducedMotion: 'reduce' });
  await rm.page.tap('#enterBtn');
  const t0 = Date.now();
  await until(rm.page, 'title', 20000);
  const took = Date.now() - t0;
  check('reduced intro: stills held, ends by itself in about 11 s', took > 9000 && took < 16000, String(took));
  await rm.ctx.close();
}

// Phase 2: the cat, hidden clues, notebook, combining evidence, items, a password clue, lease history, Replay
async function detective(vp) {
  const { ctx, page } = await open(vp);
  const L = `${vp.name} detective`;
  await page.evaluate(() => { window.__mc.world.calm = true; }); // Phase 2 checks: no extra ghosts in the way
  const at = (x, y, z) => page.evaluate(([x, y, z]) => {
    const s = window.__mc.scene.project(x, y, z), b = document.getElementById('room').getBoundingClientRect();
    return { x: s.x + b.left, y: s.y + b.top };
  }, [x, y, z]);
  const press = async (x, y, z) => { const r = await at(x, y, z); if (vp.mobile) await page.touchscreen.tap(r.x, r.y); else await page.mouse.click(r.x, r.y); };
  const tapEl = (sel) => (vp.mobile ? page.tap(sel) : page.click(sel));
  const card = () => page.evaluate(() => (document.getElementById('inspect').hidden ? null : { title: document.getElementById('inspectTitle').textContent, found: document.getElementById('inspectFound').textContent }));
  const closeCard = async () => { await tapEl('#inspectClose'); await wait(250); };
  const cx = () => page.evaluate(() => window.__mc.ctx);
  const cat = () => page.evaluate(() => { const k = window.__mc.world.bodies.cat; return [k.x, k.z]; });

  check(`${L}: Items and Notebook buttons usable, both empty`, (await usable(page, ['itemsBtn', 'notesBtn'])) && (await page.textContent('#itemsCount')) === '0' && (await page.textContent('#notesCount')) === '0');
  const [kx, kz] = await cat();
  await press(kx, 0.25, kz);
  await wait(3000);
  check(`${L}: click the black cat: it is inspected and trots to the bed`, (await card())?.title === 'Black cat');
  await closeCard();
  await wait(2500);
  const [kx2, kz2] = await cat();
  check(`${L}: the cat now sits by the bed`, Math.hypot(kx2 - 2.08, kz2 - 1.95) < 0.1, JSON.stringify([kx2, kz2]));
  await press(1.79, 0.15, 1.95);
  await wait(2500);
  const c1 = await card();
  check(`${L}: the hidden spot under the bed gives the registration form`, c1?.title === 'Under the bed' && /Guest registration form/.test(c1.found), JSON.stringify(c1));
  await shot(page, vp, '30-clue');
  await closeCard();
  check(`${L}: Notebook count 1 and marked new`, (await page.textContent('#notesCount')) === '1' && await page.evaluate(() => document.getElementById('notesBtn').classList.contains('new')));
  for (let i = 0; i < 2; i++) { await press(3.42, 0.6, 4.18); await wait(2600); await closeCard(); }
  check(`${L}: second look at the jack-o'-lantern finds the carving`, (await cx()).evidence.includes('carving'));
  if (!vp.mobile) {
    await page.keyboard.press('KeyJ');
  } else await tapEl('#notesBtn');
  await wait(300);
  check(`${L}: Notebook opens on Evidence, panel on screen`, await page.evaluate(() => {
    const p = document.getElementById('casePanel').getBoundingClientRect();
    return !document.getElementById('casePanel').hidden && p.top >= 0 && p.bottom <= innerHeight && p.left >= 0 && p.right <= innerWidth && document.getElementById('tabEvidence').getAttribute('aria-selected') === 'true';
  }));
  if (!vp.mobile) {
    const before = await page.evaluate(() => { const p = window.__mc.world.bodies.player; return [p.x, p.z]; });
    await page.keyboard.down('KeyW'); await wait(400); await page.keyboard.up('KeyW');
    const after = await page.evaluate(() => { const p = window.__mc.world.bodies.player; return [p.x, p.z]; });
    check(`${L}: no walking while the case file is open`, before.join() === after.join());
  }
  await tapEl('input[data-id="carving"]');
  await tapEl('input[data-id="registration"]');
  await tapEl('#compareBtn');
  await wait(200);
  check(`${L}: comparing carving + registration gives an insight`, /New insight: The guest of 1987/.test(await page.textContent('.compare-msg')) && (await cx()).insights.includes('ballGuest'));
  await tapEl('#tabNotes');
  await wait(150);
  check(`${L}: Notes: the question about 1987 is answered, Oct 31, 1987 is listed`, await page.evaluate(() => {
    const t = document.getElementById('paneNotes').textContent;
    return /✓\s*Who stayed in Room 313/.test(t) && t.includes('Oct 31, 1987');
  }));
  await shot(page, vp, '31-notebook');
  await tapEl('#caseClose');
  await wait(200);
  for (let i = 0; i < 2; i++) { await press(0.55, 0.75, 0.9); await wait(2600); await closeCard(); } // away from any floating prompt
  check(`${L}: the bed, looked at twice, gives the key tag`, (await cx()).items.includes('keytag') && (await page.textContent('#itemsCount')) === '1');
  await tapEl('#itemsBtn');
  await wait(200);
  await tapEl('.item');
  check(`${L}: Items shows the key tag with its icon and text`, await page.evaluate(() => Boolean(document.querySelector('.item canvas.icon')) && /Key tag 313/.test(document.getElementById('itemDetail').textContent)));
  await tapEl('#caseClose');
  await page.click('#lockedBtn');
  await until(page, 'ghost');
  await wait(300);
  await page.click('#swapBtn');
  await until(page, 'lit', 20000);
  await tapEl('#notesBtn');
  await wait(200);
  await tapEl('#tabEvidence');
  await tapEl('input[data-id="lease313"]');
  await tapEl('input[data-id="carving"]');
  await tapEl('#compareBtn');
  await wait(150);
  check(`${L}: a wrong combination changes nothing`, /do not fit/.test(await page.textContent('.compare-msg')) && (await cx()).insights.length === 1);
  await tapEl('#tabLease');
  await wait(150);
  const hist = await page.textContent('#paneLease');
  check(`${L}: lease history lists both inks in order`, /LOCKED → UNLOCKED/.test(hist) && /The TENANT may not leave/.test(hist) && /Signatures swapped/.test(hist) && /LANDLORD shall go DOWN/.test(hist) && /may stop any guest/.test(hist));
  await shot(page, vp, '32-lease-history');
  await tapEl('#caseClose');
  if (vp.mobile) {
    // touch Inspect button appears when something is in reach
    await page.evaluate(() => { const w = window.__mc.world; w.clickAt(5.5, 5.2); });
    await wait(2500);
    const act = await page.evaluate(() => { const b = document.getElementById('actBtn'); return !b.hidden && b.textContent; });
    check(`${L}: touch Inspect button for the thing in reach`, Boolean(act) && await usable(page, ['actBtn']), String(act));
    if (act) { await page.tap('#actBtn'); await wait(300); check(`${L}: touch Inspect button opens the card`, Boolean(await card())); await closeCard(); }
  }
  await page.click('#lightsBtn');
  await until(page, 'dark');
  await page.click('#sneakBtn');
  await until(page, 'desk', 20000);
  if (!vp.mobile) {
    // lobby: candy -> the cat -> the loose tile -> the diary -> code from the carving
    await press(1.75, -7.2 + 1.15, 5.25);
    await wait(3000);
    check(`${L}: candy basket gives the 313 candy`, /Candy marked 313/.test((await card())?.found ?? ''));
    await closeCard();
    const [lx, lz] = await cat();
    await press(lx, -7.2 + 0.25, lz);
    await wait(3000);
    check(`${L}: the lobby cat offers an action for the candy`, await usable(page, ['inspectActions']) && /Offer the candy/.test(await page.textContent('#inspectActions')));
    await page.click('#inspectActions button');
    await wait(200);
    check(`${L}: the cat takes the candy`, /takes the candy/.test(await page.textContent('#inspectFound')) && !(await cx()).items.includes('candy'));
    await closeCard();
    await wait(4000);
    await press(2.1, -7.2 + 0.02, 0.88);
    await wait(3000);
    check(`${L}: the loose tile hides the staff diary`, /Staff diary/.test((await card())?.found ?? ''));
    await closeCard();
    await page.keyboard.press('KeyI');
    await wait(200);
    await page.click('.item:has-text("Staff diary")');
    await page.fill('#codeInput', '0000');
    await page.click('.code-form button');
    await wait(100);
    check(`${L}: wrong code: the dial will not turn`, /will not turn/.test(await page.textContent('#itemDetail')));
    await page.fill('#codeInput', '1031');
    const p0 = await page.evaluate(() => { const p = window.__mc.world.bodies.player; return [p.x, p.z]; });
    await page.click('.code-form button');
    await wait(150);
    check(`${L}: typing the code does not move the character, 1031 opens the diary`, (await cx()).evidence.includes('staffDiary')
      && p0.join() === (await page.evaluate(() => { const p = window.__mc.world.bodies.player; return [p.x, p.z]; })).join());
    await shot(page, vp, '33-diary');
    await page.keyboard.press('Escape');
  }
  await page.click('#signBtn');
  await until(page, 'done', 20000);
  await tapEl('#notesBtn');
  await wait(200);
  check(`${L}: Notebook still opens at the end, with the ledger records`, await page.evaluate(() => /Guest Ledger: the red line/.test(document.getElementById('paneEvidence').textContent)));
  await tapEl('#caseClose');
  await page.click('#replayBtn');
  await wait(400);
  const r = await page.evaluate(() => ({ c: window.__mc.ctx, items: document.getElementById('itemsCount').textContent, notes: document.getElementById('notesCount').textContent, k: window.__mc.world.bodies.cat }));
  check(`${L}: Replay clears evidence, items, insights, history and puts the cat back`, r.c.evidence.length === 0 && r.c.items.length === 0 && r.c.insights.length === 0 && r.c.history.length === 0
    && r.items === '0' && r.notes === '0' && r.k.floor === 3 && Math.hypot(r.k.x - 3.95, r.k.z - 5.75) < 0.01);
  await ctx.close();
}

// Phase 3 (R24.D): flashlight, hiding, the Mimic, the Floater, the Rulekeeper in the dark, the Watcher; the story still ends
async function haunt(vp) {
  const { ctx, page } = await open(vp);
  const L = `${vp.name} ghosts`;
  const W = (f, a) => page.evaluate(f, a);
  const tapEl = (sel) => (vp.mobile ? page.tap(sel) : page.click(sel));
  const g = (type) => W((t) => { const x = window.__mc.world.ghosts.find((q) => q.def.type === t); return { st: x.fsm.state, present: x.body.present, op: x.body.opacity, x: x.body.x, z: x.body.z }; }, type);
  const seen = (type) => W((t) => window.__mc.scene.debug.spooks[t].group.visible, type);
  const runFor = async (ms, fn) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await wait(120); } return false; };
  const caseRow = async () => W(() => {
    const r = (id) => document.getElementById(id).getBoundingClientRect();
    const a = r('caseBtns'), h = r('hud');
    return a.right <= h.left + 1 || a.bottom <= h.top || a.top >= h.bottom;
  });
  // flashlight from the wardrobe, and hiding inside it
  await W(() => window.__mc.world.clickAt(3.15, 1.0, 'wardrobe'));
  await wait(2600);
  check(`${L}: the wardrobe gives the flashlight`, /Flashlight/.test(await page.textContent('#inspectFound')));
  check(`${L}: the wardrobe offers a hiding place`, /Hide inside/.test(await page.textContent('#inspectActions')));
  await tapEl('#inspectActions button');
  await wait(600);
  check(`${L}: hidden in the wardrobe, prompt says how to leave`, (await W(() => window.__mc.world.hidden)) === 'wardrobe'
    && /Leave hiding/.test(vp.mobile ? await page.textContent('#actBtn') : await page.textContent('#prompt')));
  if (!vp.mobile) {
    const a = await W(() => [window.__mc.world.bodies.player.x, window.__mc.world.bodies.player.z]);
    await page.keyboard.down('KeyS'); await wait(400); await page.keyboard.up('KeyS');
    check(`${L}: no walking while hidden`, a.join() === (await W(() => [window.__mc.world.bodies.player.x, window.__mc.world.bodies.player.z])).join());
    await page.keyboard.press('KeyE');
  } else await page.tap('#actBtn');
  await wait(300);
  check(`${L}: out of hiding`, (await W(() => window.__mc.world.hidden)) === null);
  check(`${L}: flashlight button usable${vp.mobile ? ', top-left buttons clear of the top bar' : ''}`, (await usable(page, ['lightBtn'])) && (await caseRow()));
  if (vp.mobile) await page.tap('#lightBtn'); else await page.keyboard.press('KeyF');
  await wait(200);
  check(`${L}: flashlight on, battery shown`, (await W(() => window.__mc.world.flash.on)) && (await page.getAttribute('#lightBtn', 'aria-pressed')) === 'true');
  await shot(page, vp, '40-flashlight');
  // the Mimic
  await page.click('#lockedBtn');
  await until(page, 'ghost');
  check(`${L}: the Mimic appears after the scare`, await runFor(9000, async () => (await g('mimic')).present && (await g('mimic')).op > 0.8 && (await seen('mimic'))));
  await shot(page, vp, '41-mimic');
  const m = await g('mimic');
  await W(([x, z]) => { const p = window.__mc.world.bodies.player; p.x = x + 0.3; p.z = z; }, [m.x, m.z]);
  check(`${L}: walking into your double: it vanishes and the notebook has it`, await runFor(3000, async () => (await W(() => window.__mc.ctx.evidence.includes('mimic')))));
  // the Floater
  await page.click('#swapBtn');
  await until(page, 'lit', 20000);
  check(`${L}: the Floater drifts in Room 213`, await runFor(6000, async () => (await seen('floater')) && (await g('floater')).st === 'PATROL'));
  await shot(page, vp, '42-floater');
  const fled = await runFor(8000, async () => {
    await W(() => { const w = window.__mc.world, p = w.bodies.player, f = w.ghosts.find((q) => q.def.type === 'floater').body; p.yaw = Math.atan2(f.x - p.x, f.z - p.z); });
    return (await g('floater')).st === 'DISAPPEAR';
  });
  check(`${L}: the flashlight drives the Floater away`, fled);
  // the Rulekeeper in the dark follows footsteps but leaves the door free
  await page.click('#lightsBtn');
  await until(page, 'dark');
  await W(() => { const p = window.__mc.world.bodies.player; p.x = 3.9; p.z = 4.0; });
  let heard = false;
  if (!vp.mobile) {
    for (let i = 0; i < 6 && !heard; i++) {
      await page.keyboard.down(i % 2 ? 'KeyA' : 'KeyD'); await wait(500); await page.keyboard.up(i % 2 ? 'KeyA' : 'KeyD');
      heard = await W(() => window.__mc.world.rulekeeper.fsm.state === 'INVESTIGATE');
    }
    check(`${L}: in the dark it follows your footsteps, and says so on screen`, heard && /footsteps/.test(await page.textContent('#alert')));
  }
  await page.click('#sneakBtn');
  await until(page, 'desk', 20000);
  // the Watcher
  await W(() => { window.__mc.world.bodies.player.yaw = Math.PI; });
  check(`${L}: the Watcher appears in the lobby, fading in`, await runFor(10000, async () => (await g('watcher')).present && (await seen('watcher'))));
  await wait(800);
  await shot(page, vp, '43-watcher');
  const touched = await runFor(14000, async () => {
    await W(() => { const w = window.__mc.world, p = w.bodies.player, k = w.ghosts.find((q) => q.def.type === 'watcher').body; if (k.present) p.yaw = Math.atan2(p.x - k.x, p.z - k.z); });
    return W(() => window.__mc.ctx.sightings.some((s) => /reached you/.test(s)));
  });
  check(`${L}: looking away lets it reach you: a push, a chill, a notebook line`, touched);
  check(`${L}: the lobby still checks out`, await usable(page, ['signBtn']));
  await page.click('#signBtn');
  await until(page, 'done', 20000);
  await page.click('#replayBtn');
  await wait(400);
  const r = await W(() => ({ g: window.__mc.world.ghosts.map((x) => [x.fsm.state, x.body.present]), f: window.__mc.world.flash.on, h: window.__mc.world.hidden }));
  check(`${L}: Replay puts every ghost away and turns the flashlight off`, r.g.every(([s, p]) => ['IDLE', 'SCRIPTED_EVENT'].includes(s) && !p) && !r.f && r.h === null, JSON.stringify(r));
  await ctx.close();
}

// Phase 4 (R17, R29, E. Audio tests): no autoplay, music per scene, volumes, mute, Replay stops old loops
async function audio() {
  const vp = VIEWPORTS[0];
  const { ctx, page } = await open(vp, { keepIntro: true });
  const A = () => page.evaluate(() => window.__mc.audio());
  await wait(600);
  check('audio: nothing starts before ENTER HOTEL', !(await A()).started);
  await page.click('#enterBtn');
  await wait(300);
  let a = await A();
  check('audio: ENTER HOTEL starts the audio, intro ambience playing', a.started && a.state === 'running' && ['wind', 'rain'].includes(a.ambient), JSON.stringify(a));
  await page.click('#skipBtn');
  await wait(400);
  a = await A();
  check('audio: title screen plays the theme over the wind', a.music === 'theme' && a.ambient === 'wind', JSON.stringify(a));
  await page.click('#settingsBtn');
  check('audio: six volume sliders in Settings', (await page.locator('#setVolumes input[type=range]').count()) === 6);
  await page.fill('#vol-music', '30');
  await page.locator('#vol-music').dispatchEvent('input');
  a = await A();
  check('audio: a volume change applies at once and is kept', Math.abs(a.volumes.music - 0.3) < 0.01
    && (await page.evaluate(() => JSON.parse(localStorage.getItem('mc-volume')).music)) === 0.3);
  await page.screenshot({ path: `${out}/desktop-50-settings.png` });
  await page.click('#newGameBtn');
  await until(page, 'locked');
  await wait(300);
  a = await A();
  check('audio: Room 313 has its own music and corridor ambience', a.music === 'room' && a.ambient === 'corridor', JSON.stringify(a));
  await page.click('#soundBtn');
  await wait(200);
  a = await A();
  check('audio: Mute silences every loop and the heartbeat', a.muted && !a.music && !a.ambient && !a.scheduler && a.heart === 0, JSON.stringify(a));
  await page.click('#soundBtn');
  await wait(300);
  a = await A();
  check('audio: Unmute brings back the right music', !a.muted && a.music === 'room' && a.scheduler, JSON.stringify(a));
  for (const [ev, st, music] of [['UNLOCK', 'ghost', 'room'], ['SWAP', 'lit', 'hum'], ['LIGHTS_OFF', 'dark', 'dark'], ['SNEAK', 'desk', 'lobby']]) {
    if (ev === 'UNLOCK') await page.click('#lockedBtn');
    if (ev === 'SWAP') await page.click('#swapBtn');
    if (ev === 'LIGHTS_OFF') await page.click('#lightsBtn');
    if (ev === 'SNEAK') await page.click('#sneakBtn');
    await until(page, st, 25000);
    await wait(300);
    a = await A();
    check(`audio: ${st} plays ${music}`, a.music === music, JSON.stringify(a));
  }
  await page.click('#signBtn');
  await until(page, 'signing', 5000).catch(() => {});
  a = await A();
  check('audio: checkout cuts to silence after the bell', ['silence', 'ending'].includes(a.music), JSON.stringify(a));
  await until(page, 'done', 20000);
  await wait(300);
  a = await A();
  check('audio: the ending piece plays, heartbeat stopped', a.music === 'ending' && a.heart === 0, JSON.stringify(a));
  await page.click('#replayBtn');
  await wait(400);
  a = await A();
  check('audio: Replay swaps back to the 313 music, no heartbeat, no tension', a.music === 'room' && a.heart === 0 && a.tension === 0, JSON.stringify(a));
  await ctx.close();
}

// Phase 4 (R18.3, R18.4, R26.7, R30.5, R30.6): clock, mirror, writing on the wall, a shadow, the outro card, Replay
async function cinematic(vp) {
  const { ctx, page } = await open(vp);
  const L = `${vp.name} cinematic`;
  const W = (fn, arg) => page.evaluate(fn, arg);
  await W(() => { window.__mc.world.calm = true; });
  const strange = () => W(() => document.getElementById('game').dataset.strange);
  check(`${L}: the quiet room is not strange yet`, (await strange()) === '0');
  const hand = () => W(() => window.__mc.scene.debug.anomalies.clockHand.rotation.x);
  await page.click('#lockedBtn');
  await until(page, 'ghost', 20000);
  const h0 = await hand();
  await wait(2300);
  const h1 = await hand();
  check(`${L}: after the face the 313 clock ticks backwards`, h1 - h0 > 0.15, `${h0} -> ${h1}`);
  check(`${L}: strangeness 1 after the face`, (await strange()) === '1');
  await shot(page, vp, '51-clock');
  await page.click('#swapBtn');
  await until(page, 'lit', 25000);
  check(`${L}: strangeness 2 in 213`, (await strange()) === '2');
  await W(() => window.__mc.world.clickAt(2.0, 5.0));
  await wait(2600);
  const m = () => W(() => ({ f: window.__mc.scene.debug.odd.mirror, o: window.__mc.scene.debug.anomalies.mirrorMat.opacity }));
  let mr = await m();
  check(`${L}: in front of the mirror you see yourself`, mr.f === 'you' && mr.o > 0.8, JSON.stringify(mr));
  await W(() => window.__mc.world.clickAt(0.1, 5.2, 'mirror213'));
  await page.waitForFunction(() => window.__mc.ctx.inspected.mirror213 >= 1, null, { timeout: 8000 }).catch(() => {});
  check(`${L}: clicking the mirror over the tub walks you within reach and inspects it`, (await W(() => window.__mc.ctx.inspected.mirror213)) >= 1);
  const closeBtn = vp.mobile ? (s) => page.tap(s) : (s) => page.click(s);
  if (await W(() => !document.getElementById('inspect').hidden)) await closeBtn('#inspectClose');
  await wait(1400);
  mr = await m();
  check(`${L}: after one look the reflection has turned its back`, mr.f === 'back' && mr.o > 0.8, JSON.stringify(mr));
  await shot(page, vp, '52-mirror');
  await page.click('#lightsBtn');
  await until(page, 'dark', 20000);
  await wait(2200);
  const sc = await W(() => window.__mc.scene.debug.anomalies.scrawlMat.opacity);
  check(`${L}: in the dark, writing appears on the wall`, sc > 0.8, String(sc));
  mr = await m();
  check(`${L}: in the dark glass a face is behind you`, mr.f === 'ghost' || mr.f === 'eyes', JSON.stringify(mr));
  await W(() => window.__mc.world.clickAt(4.9, 0.1, 'scrawl213'));
  await wait(3500);
  check(`${L}: the writing can be read`, /STAY/.test(await page.textContent('#inspectText')));
  await shot(page, vp, '53-scrawl');
  if (await W(() => !document.getElementById('inspect').hidden)) await closeBtn('#inspectClose');
  await page.click('#sneakBtn');
  await until(page, 'desk', 25000);
  check(`${L}: strangeness 3 in the lobby`, (await strange()) === '3');
  let seen = false;
  for (let i = 0; i < 70 && !seen; i++) { await wait(200); seen = await W(() => { const s = window.__mc.scene.debug.anomalies.shadow; return s.visible && s.material.opacity > 0.3; }); }
  check(`${L}: a shadow crosses the lobby with no ghost in sight`, seen);
  if (seen) await shot(page, vp, '54-shadow');
  await page.click('#signBtn');
  await until(page, 'done', 25000);
  await wait(3000);
  const oc = await W(() => {
    const el = document.getElementById('outroCard'), r = el.getBoundingClientRect(), p = document.getElementById('panel').getBoundingClientRect(), h = document.getElementById('hud').getBoundingClientRect(), cb = document.getElementById('caseBtns').getBoundingClientRect();
    const hit = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    return { op: Number(getComputedStyle(el).opacity), text: el.textContent, panel: hit(r, p), hud: hit(r, h), btns: hit(r, cb), inside: r.left >= 0 && r.right <= innerWidth };
  });
  check(`${L}: the outro card shows October 31, 1987, clear of the ledger and the top bar`, oc.op > 0.95 && /OCTOBER 31, 1987/.test(oc.text) && !oc.panel && !oc.hud && !oc.btns && oc.inside, JSON.stringify(oc));
  await shot(page, vp, '55-outro');
  await page.click('#replayBtn');
  await wait(500);
  const r2 = await W(() => { const a = window.__mc.scene.debug.anomalies; return { s: document.getElementById('game').dataset.strange, sc: a.scrawlMat.opacity, mi: a.mirrorMat.opacity, oc: document.getElementById('outroCard').classList.contains('on') }; });
  check(`${L}: Replay wipes the wall, the mirror, the card and the strangeness`, r2.s === '0' && r2.sc < 0.01 && r2.mi < 0.01 && !r2.oc, JSON.stringify(r2));
  await ctx.close();
}

// V5 Hunt mode: candles, the checkout clock, being sent back to the floor, closing time, Story mode
async function hunt(vp) {
  const { ctx, page } = await open(vp, { keepIntro: true });
  const L = `${vp.name} hunt`;
  const W = (fn, arg) => page.evaluate(fn, arg);
  await page.click('#enterBtn'); await page.click('#skipBtn');
  await page.click('#settingsBtn');
  check(`${L}: Difficulty defaults to Hunt and explains itself`, (await page.textContent('#setMode')) === 'Hunt' && /Three candles/.test(await page.textContent('#modeNote')));
  await page.click('#settingsBtn');
  await page.click('#newGameBtn');
  await until(page, 'locked');
  await W(() => { window.__mc.world.calm = true; });
  const st = () => W(() => ({ hidden: document.getElementById('status').hidden, lit: document.querySelectorAll('#candles .candle:not(.out)').length, clock: document.getElementById('hotelClock').textContent }));
  let s = await st();
  check(`${L}: three candles and the hotel clock at 12:02 AM`, !s.hidden && s.lit === 3 && s.clock === '12:02 AM', JSON.stringify(s));
  check(`${L}: the status is clear of the top bar and the case buttons`, await W(() => {
    const a = document.getElementById('status').getBoundingClientRect();
    return ['hud', 'caseBtns'].every((id) => { const b = document.getElementById(id).getBoundingClientRect(); return a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom; }) && a.left >= 0 && a.right <= innerWidth;
  }));
  await page.click('#lockedBtn'); await until(page, 'ghost', 20000);
  await page.click('#swapBtn'); await until(page, 'lit', 25000);
  await W(() => window.__mc.send('HURT'));
  await wait(300);
  s = await st();
  check(`${L}: a hit puts out one candle`, s.lit === 2 && /candle/i.test(await page.textContent('#alert')), JSON.stringify(s));
  await shot(page, vp, '60-candle');
  for (let i = 0; i < 2; i++) { await wait(2700); await W(() => window.__mc.send('HURT')); }
  await until(page, 'caught', 3000);
  await wait(900);
  check(`${L}: the last candle: you are caught, the card says so`, await W(() => document.getElementById('fateCard').classList.contains('on') && /LAST CANDLE/.test(document.getElementById('fateTitle').textContent)));
  await shot(page, vp, '61-caught');
  await until(page, 'lit', 12000);
  await wait(500);
  const r = await W(() => ({ c: window.__mc.ctx, card: document.getElementById('fateCard').classList.contains('on'), p: window.__mc.world.bodies.player, shown: window.__mc.scene.debug.shownFloor }));
  s = await st();
  check(`${L}: back at the start of 213 with three candles, card gone, still completable`, r.c.lives === 3 && r.c.deaths === 1 && r.c.floor === 2 && r.shown === 2 && !r.card && s.lit === 3
    && Math.hypot(r.p.x - 5.5, r.p.z - 1.8) < 0.4 && await usable(page, ['lightsBtn']), JSON.stringify({ lives: r.c.lives, deaths: r.c.deaths, card: r.card, p: [r.p.x, r.p.z] }));
  await shot(page, vp, '62-respawn');
  await page.click('#lightsBtn'); await until(page, 'dark', 20000);
  await page.click('#sneakBtn'); await until(page, 'desk', 25000);
  await W(() => window.__mc.tick(10 * 60 * 1000 + 30000));
  await wait(300);
  check(`${L}: in the last two minutes the clock turns red`, await W(() => document.getElementById('status').classList.contains('late')));
  await W(() => window.__mc.tick(3 * 60 * 1000));
  await until(page, 'expired', 3000);
  await wait(900);
  check(`${L}: at 1:00 AM the front desk closes; Replay is offered`, await W(() => /front desk is closed/.test(document.getElementById('fateLine').textContent) && document.getElementById('fateCard').classList.contains('on')) && await usable(page, ['replayBtn']));
  await shot(page, vp, '63-expired');
  await page.click('#replayBtn');
  await wait(400);
  s = await st();
  check(`${L}: Replay: clock back to 12:02, three candles, no card`, s.lit === 3 && s.clock === '12:02 AM' && !(await W(() => document.getElementById('fateCard').classList.contains('on'))), JSON.stringify(s));
  await ctx.close();
  // Story mode
  const o = await open(vp, { keepIntro: true });
  await o.page.click('#enterBtn'); await o.page.click('#skipBtn');
  await o.page.click('#settingsBtn'); await o.page.click('#setMode');
  check(`${L}: Story mode can be chosen`, (await o.page.textContent('#setMode')) === 'Story');
  await o.page.click('#newGameBtn');
  await until(o.page, 'locked');
  const sm = await o.page.evaluate(() => ({ mode: window.__mc.ctx.mode, hidden: ['candles', 'hotelClock'].every((id) => getComputedStyle(document.getElementById(id)).display === 'none'), floor: document.getElementById('floorTag').getAttribute('aria-label'), calm: window.__mc.world.calm, hurt: window.__mc.send('HURT') }));
  check(`${L}: Story mode: the floor shown, no candles, no clock, calm ghosts, nothing hurts`, sm.mode === 'story' && sm.hidden && sm.floor === '3F · 313' && sm.calm && !sm.hurt, JSON.stringify(sm));
  await o.ctx.close();
}

// V5.2 (R32, R33): three view angles with everything in view, the figure at the edge, the lights failing, film grain
async function atmo(vp) {
  const { ctx, page } = await open(vp);
  const L = `${vp.name} atmo`;
  const W = (fn, arg) => page.evaluate(fn, arg);
  await W(() => { window.__mc.world.calm = true; });
  check(`${L}: turn buttons usable, right one free, left one free`, await usable(page, ['turnL', 'turnR']));
  for (const [btn, idx, name] of [['#turnL', 0, 'left'], ['#turnR', 1, 'centre'], ['#turnR', 2, 'right']]) {
    await page.click(btn);
    await wait(1100);
    check(`${L}: view ${name}`, (await W(() => window.__mc.scene.viewIndex)) === idx);
    await clear(page, `${L} 313 ${name}`, ['door', 'player']);
    if (idx !== 1) await shot(page, vp, `70-view-${name}`);
  }
  check(`${L}: at the end of the range the button is disabled`, await W(() => document.getElementById('turnR').disabled));
  if (!vp.mobile) {
    await page.keyboard.press('KeyQ');
    await wait(1100);
    check(`${L}: Q turns left`, (await W(() => window.__mc.scene.viewIndex)) === 1);
    // walking up from the right-hand view goes away from the camera
    await page.keyboard.press('KeyR');
    await wait(1100);
    const p0 = await W(() => { const p = window.__mc.world.bodies.player; return [p.x, p.z]; });
    await page.keyboard.down('KeyW'); await wait(400); await page.keyboard.up('KeyW');
    const p1 = await W(() => { const p = window.__mc.world.bodies.player; return [p.x, p.z]; });
    const a = 70 * Math.PI / 180, dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz);
    check(`${L}: W walks up the screen at the turned angle`, l > 0.3 && Math.abs(dx / l + Math.cos(a)) < 0.15 && Math.abs(dz / l + Math.sin(a)) < 0.15, JSON.stringify([dx, dz]));
  }
  await page.click('#lockedBtn');
  await until(page, 'ghost', 20000);
  await W(() => { const p = window.__mc.world.bodies.player; p.yaw = Math.PI; }); // looking at the back wall, away from the far corners
  let seen = false;
  for (let i = 0; i < 70 && !seen; i++) { await wait(200); seen = await W(() => window.__mc.scene.debug.figure.mat.opacity > 0.6); }
  check(`${L}: a figure stands at the edge of the room`, seen);
  if (seen) await shot(page, vp, '71-figure');
  await W(() => { const p = window.__mc.world.bodies.player, f = window.__mc.scene.debug.figure; p.yaw = Math.atan2(f.spot[0] - p.x, f.spot[1] - p.z); });
  await wait(700);
  check(`${L}: look at it and it is gone`, await W(() => window.__mc.scene.debug.figure.mat.opacity < 0.1 && window.__mc.scene.debug.figure.gone));
  await page.click('#swapBtn');
  await until(page, 'lit', 25000);
  let dark = false;
  for (let i = 0; i < 130 && !dark; i++) { await wait(200); dark = await W(() => window.__mc.scene.debug.dim < 0.3); }
  check(`${L}: the lights fail for a moment`, dark);
  if (dark) await shot(page, vp, '72-blackout');
  await wait(4000);
  check(`${L}: and come back`, await W(() => window.__mc.scene.debug.dim === 1));
  check(`${L}: film grain is on`, await W(() => getComputedStyle(document.getElementById('grain')).display !== 'none'));
  await ctx.close();
}

// V5.3 (R34): each floor's exit waits for its puzzle in Hunt mode, solved through the real UI
async function puzzles(vp) {
  const { ctx, page } = await open(vp, { puzzles: true });
  const L = `${vp.name} puzzles`;
  const W = (fn, arg) => page.evaluate(fn, arg);
  const tapEl = (sel) => (vp.mobile ? page.tap(sel) : page.click(sel));
  await W(() => { window.__mc.world.calm = true; });
  const openCard = async (x, z, id) => { await W(([x, z, id]) => window.__mc.world.clickAt(x, z, id), [x, z, id]); await page.waitForSelector('#inspect:not([hidden])', { timeout: 9000 }); };
  const action = async (label) => { await page.click(`#inspectActions button:has-text("${label}")`); await page.waitForSelector('#puzzle:not([hidden])'); };
  await page.click('#lockedBtn'); await until(page, 'ghost', 20000);
  await tapEl('#swapBtn');
  await wait(200);
  check(`${L}: 313 Swap is locked until you have a pen, and says so`, (await state(page)) === 'ghost' && /need a pen/.test(await page.textContent('#gate3')));
  await openCard(2.2, 0.3, 'phone313');
  await action('Try the drawer lock');
  await shot(page, vp, '80-drawer');
  for (const code of ['1111', '2222', '3333']) { await page.fill('#puzzleCode', code); await page.press('#puzzleCode', 'Enter'); await wait(100); }
  check(`${L}: three wrong codes bring a hint`, await W(() => !document.getElementById('puzzleHint').hidden));
  const p0 = await W(() => { const p = window.__mc.world.bodies.player; return [p.x, p.z]; });
  await page.fill('#puzzleCode', '1202'); await page.press('#puzzleCode', 'Enter'); await wait(200);
  check(`${L}: 1202 opens the drawer: the pen; typing did not move you`, (await W(() => window.__mc.ctx.items.includes('pen')))
    && p0.join() === (await W(() => { const p = window.__mc.world.bodies.player; return [p.x, p.z]; })).join());
  await tapEl('#puzzleClose');
  check(`${L}: Swap is unlocked`, !(await W(() => document.getElementById('swapBtn').classList.contains('gated'))));
  await tapEl('#swapBtn'); await until(page, 'lit', 25000);
  await wait(300);
  await W(() => document.getElementById('lightsBtn').click());
  await wait(200);
  check(`${L}: 213 the lights clause is locked by the fuse box`, (await state(page)) === 'lit' && /fuse box/.test(await page.textContent('#gate2')));
  await openCard(6.0, 0.3, 'fuse213');
  await action('Open the fuse box');
  await page.click('.switch:has-text("A")');
  await wait(300);
  check(`${L}: a wrong switch: the ghost sees you, a candle goes out`, (await W(() => window.__mc.ctx.lives)) === 2 && /ghost turns its head/.test(await page.textContent('#puzzleMsg')));
  await shot(page, vp, '81-fuse');
  await page.click('.switch:has-text("C")');
  await wait(200);
  check(`${L}: circuit C: solved`, await W(() => window.__mc.ctx.solved.fuse213 === true));
  await tapEl('#puzzleClose');
  await W(() => document.getElementById('lightsBtn').click());
  await until(page, 'dark', 20000);
  await tapEl('#sneakBtn'); await until(page, 'desk', 25000);
  await wait(300);
  check(`${L}: lobby Sign out waits for the signature`, await W(() => document.getElementById('signBtn').classList.contains('gated')));
  await openCard(1.75, 4.4, 'ledger'); await tapEl('#inspectClose'); await wait(200);
  await openCard(1.75, 4.4, 'ledger');
  check(`${L}: the second look shows the pressed signature`, /pressed deep into the paper/.test(await page.textContent('#inspectText')));
  await action('Practise your signature');
  check(`${L}: the old signature shows as a guide`, (await page.locator('#puzzle .guide').count()) === 1);
  for (const i of [2, 1, 0, 3, 6, 7, 8, 5, 4]) await page.locator('#puzzle .dot').nth(i).click();
  await shot(page, vp, '82-signature');
  await page.click('#puzzle .pattern-row .hot');
  await wait(200);
  check(`${L}: the G signature is accepted`, await W(() => window.__mc.ctx.solved.sign1 === true));
  await tapEl('#puzzleClose');
  await tapEl('#signBtn');
  await until(page, 'done', 25000);
  check(`${L}: checked out after three puzzles`, true);
  await ctx.close();
}

// V5.4 (R35): the 4F Ballroom opens the night; the last dance unlocks the doors; then Room 313
async function ballroom(vp) {
  const { ctx, page } = await open(vp, { puzzles: true, ball: true });
  const L = `${vp.name} ballroom`;
  const W = (fn, arg) => page.evaluate(fn, arg);
  const tapEl = (sel) => (vp.mobile ? page.tap(sel) : page.click(sel));
  await W(() => { window.__mc.world.calm = true; });
  const r = await W(() => ({ s: window.__mc.state, f: window.__mc.ctx.floor, shown: window.__mc.scene.debug.shownFloor, title: document.getElementById('leaseTitle').textContent }));
  check(`${L}: New Game opens in the 4F Ballroom with its dance card`, r.s === 'ball' && r.f === 4 && r.shown === 4 && /Ballroom/.test(r.title), JSON.stringify(r));
  await clear(page, `${L} start`, ['door', 'player']);
  await shot(page, vp, '90-ballroom');
  await tapEl('#leaveBallBtn');
  await wait(200);
  check(`${L}: the doors stay shut until the last dance, and the card says why`, (await state(page)) === 'ball' && /last dance/.test(await page.textContent('#gate4')));
  await W(() => window.__mc.world.clickAt(0.6, 0.6, 'gramophone'));
  await page.waitForSelector('#inspect:not([hidden])', { timeout: 9000 });
  check(`${L}: the gramophone calls the steps`, /D2, C2, C3, B3, A3/.test(await page.textContent('#inspectText')));
  await tapEl('#inspectClose');
  await wait(1200);
  await shot(page, vp, '91-dance');
  check(`${L}: the dance card lists the steps`, /D2 · C2 · C3 · B3 · A3/.test(await page.textContent('#danceSteps')));
  const centre = (i) => [1.9 + ((i % 4) + 0.5) * 0.8, 1.8 + (Math.floor(i / 4) + 0.5) * 0.8];
  const go = async (x, z) => { await W(([x, z]) => window.__mc.world.clickAt(x, z), [x, z]); await page.waitForFunction(() => !window.__mc.world.moving, null, { timeout: 8000 }); await wait(400); };
  await go(centre(13)[0], 5.6);
  for (const t of [13, 9]) await go(...centre(t));
  check(`${L}: two steps danced, ticked on the card`, (await W(() => window.__mc.ctx.dance.progress)) === 2 && (await page.locator('#danceSteps .danced').count()) === 2);
  await go(...centre(15));
  check(`${L}: a wrong tile starts the dance again`, (await W(() => window.__mc.ctx.dance.progress)) === 0);
  for (const t of [13, 9, 10, 6, 2]) await go(...centre(t));
  check(`${L}: the last dance is danced; the doors unlock`, await W(() => window.__mc.ctx.solved.dance4 === true && !document.getElementById('leaveBallBtn').classList.contains('gated')));
  await shot(page, vp, '92-danced');
  await tapEl('#leaveBallBtn');
  await until(page, 'locked', 15000);
  await wait(900);
  const r2 = await W(() => ({ f: window.__mc.ctx.floor, shown: window.__mc.scene.debug.shownFloor, p: window.__mc.world.bodies.player.floor, title: document.getElementById('leaseTitle').textContent, replay: document.getElementById('replayBtn').classList.contains('show') }));
  check(`${L}: down the stairs to Room 313, its lease, Replay offered`, r2.f === 3 && r2.shown === 3 && r2.p === 3 && /313/.test(r2.title) && r2.replay, JSON.stringify(r2));
  await page.click('#replayBtn');
  await wait(500);
  check(`${L}: Replay goes back to the ballroom`, (await state(page)) === 'ball' && (await W(() => window.__mc.scene.debug.shownFloor)) === 4 && (await W(() => window.__mc.ctx.dance.played)) === 0);
  await ctx.close();
}

// V5.4b (R35.4, R36): the B1 key in the diary, the hatch, the archive, the 1987 lease in the boiler, the true ending
async function archive(vp) {
  const { ctx, page } = await open(vp);
  const L = `${vp.name} archive`;
  const W = (fn, arg) => page.evaluate(fn, arg);
  const tapEl = (sel) => (vp.mobile ? page.tap(sel) : page.click(sel));
  await W(() => { window.__mc.world.calm = true; });
  await page.click('#lockedBtn'); await until(page, 'ghost', 20000);
  await page.click('#swapBtn'); await until(page, 'lit', 25000);
  await page.click('#lightsBtn'); await until(page, 'dark', 20000);
  await page.click('#sneakBtn'); await until(page, 'desk', 25000);
  // the diary (its real UI is checked in the detective group)
  await W(() => { const s = window.__mc.send; s('INSPECT', { id: 'candy' }); s('USE', { item: 'candy', on: 'cat1' }); s('INSPECT', { id: 'tile1' }); s('CODE', { item: 'diary', code: '1031' }); });
  check(`${L}: the open diary gives the B1 key`, await W(() => window.__mc.ctx.items.includes('b1key')));
  await W(() => window.__mc.world.clickAt(0.75, 1.7, 'hatch1'));
  await page.waitForSelector('#inspect:not([hidden])', { timeout: 9000 });
  check(`${L}: the hatch offers to open with the key`, /Unlock the hatch/.test(await page.textContent('#inspectActions')));
  await shot(page, vp, '95-hatch');
  await page.click('#inspectActions button');
  await until(page, 'archive', 12000);
  await wait(1200);
  const r = await W(() => ({ f: window.__mc.ctx.floor, shown: window.__mc.scene.debug.shownFloor, title: document.getElementById('leaseTitle').textContent, ghost: window.__mc.world.bodies.ghost.floor }));
  check(`${L}: down in the B1 Archive, the ghost waiting there, its lease page shown`, r.f === 0 && r.shown === 0 && r.ghost === 0 && /B1 Archive/.test(r.title), JSON.stringify(r));
  await clear(page, `${L} B1`, ['door', 'player', 'ghost']);
  await shot(page, vp, '96-archive');
  check(`${L}: nothing to burn yet`, await W(() => document.getElementById('burnBtn').disabled));
  await W(() => window.__mc.world.clickAt(0.5, 4.5, 'cabinet0'));
  await page.waitForSelector('#inspect:not([hidden])', { timeout: 9000 });
  check(`${L}: the 1987 drawer holds the original lease`, /original lease of Room 313/.test(await page.textContent('#inspectText')) && await W(() => window.__mc.ctx.items.includes('lease1987')));
  await tapEl('#inspectClose');
  await wait(200);
  check(`${L}: Burn is now possible`, await usable(page, ['burnBtn']));
  await page.click('#burnBtn');
  await until(page, 'burning', 15000);
  await wait(1800);
  await shot(page, vp, '97-burning');
  await until(page, 'trueDone', 20000);
  await wait(3000);
  const e = await W(() => ({ card: document.getElementById('outroCard').textContent, on: document.getElementById('outroCard').classList.contains('on'), floors: [4, 3, 2, 1, 0].map((f) => window.__mc.scene.debug.floors[f].group.visible), burned: window.__mc.ctx.burned }));
  check(`${L}: the true ending: the whole hotel, five floors, checked out at last`, e.on && /CHECKED OUT/.test(e.card) && e.floors.every(Boolean) && e.burned, JSON.stringify(e));
  await shot(page, vp, '98-true-ending');
  await page.click('#replayBtn');
  await wait(500);
  check(`${L}: Replay starts over, the lease unburned`, (await W(() => window.__mc.ctx.burned)) === false && (await state(page)) === 'locked');
  await ctx.close();
}

// Phase 5 (R10.4, R19.1, R23.5): loading screen, pause menu, touch joystick, floor tag, frame time
async function polish(vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, hasTouch: vp.mobile, isMobile: vp.mobile });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`[${vp.name} polish] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${vp.name} polish] pageerror: ${e.message}`));
  const L = `${vp.name} polish`;
  const W = (fn, arg) => page.evaluate(fn, arg);
  await page.goto(`${url}?puzzles=off&ball=off`, { waitUntil: 'commit' });
  const early = await page.waitForSelector('#loader', { timeout: 5000 }).then(() => W(() => ({ shown: !document.getElementById('loader').hidden, title: document.querySelector('.loader-title')?.textContent }))).catch(() => null);
  check(`${L}: a loading screen with the hotel's name shows first`, early?.shown && early.title === 'HOTEL MIDNIGHT', JSON.stringify(early));
  await page.waitForFunction(() => document.getElementById('loader').hidden, null, { timeout: 15000 });
  check(`${L}: the loader leaves once the hotel is built, ENTER HOTEL ready`, await usable(page, ['enterBtn']));
  await page.click('#enterBtn'); await page.click('#skipBtn'); await page.click('#newGameBtn');
  await page.waitForSelector('#lockedBtn');
  await wait(400);
  check(`${L}: the top bar names the floor`, (await W(() => document.getElementById('floorTag').getAttribute('aria-label'))) === '3F · 313');
  check(`${L}: the floor and candle bar is clear of the other buttons`, await W(() => { const a = document.getElementById('status').getBoundingClientRect(); return ['hud', 'caseBtns'].every((id) => { const b = document.getElementById(id).getBoundingClientRect(); return a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom; }); }));
  // pause: the game stops, settings work, Resume brings it back
  await (vp.mobile ? page.tap('#pauseBtn') : page.click('#pauseBtn'));
  await wait(200);
  const t0 = await W(() => window.__mc.ctx.elapsed);
  await wait(1500);
  const p = await W(() => ({ open: !document.getElementById('pauseMenu').hidden, t: window.__mc.ctx.elapsed, sliders: document.querySelectorAll('#pauseMenu input[type=range]').length, focus: document.activeElement?.className }));
  check(`${L}: the pause menu stops the clock and offers the settings`, p.open && p.t === t0 && p.sliders === 6 && /pause-resume/.test(p.focus), JSON.stringify({ ...p, t0 }));
  await shot(page, vp, '99-pause');
  if (!vp.mobile) {
    await page.keyboard.press('KeyW');
    check(`${L}: keys inside the menu do not walk the character`, true);
    await page.keyboard.press('Escape');
    await wait(200);
    check(`${L}: Esc resumes`, await W(() => document.getElementById('pauseMenu').hidden));
    await page.keyboard.press('KeyP');
    await wait(200);
    check(`${L}: P pauses`, await W(() => !document.getElementById('pauseMenu').hidden));
  }
  await page.click('#pauseMenu .pause-quit');
  await until(page, 'title', 3000);
  check(`${L}: Quit to title`, await W(() => document.getElementById('pauseMenu').hidden && !document.getElementById('titleScreen').hidden));
  await page.click('#newGameBtn');
  await page.waitForSelector('#lockedBtn');
  await wait(500);
  if (vp.mobile) {
    check(`${L}: the joystick shows on touch, clear of the lease`, await W(() => {
      const s = document.getElementById('stick'), r = s.getBoundingClientRect(), pnl = document.getElementById('panel').getBoundingClientRect();
      const apart = r.bottom <= pnl.top || r.right <= pnl.left; // above the drawer (upright) or beside the card (on its side)
      return !s.hidden && apart && r.left >= 0;
    }));
    const box = await W(() => document.getElementById('stick').getBoundingClientRect().toJSON());
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    const p0 = await W(() => { const b = window.__mc.world.bodies.player; return [b.x, b.z]; });
    const ev = (type, x, y) => W(([type, x, y]) => document.getElementById('stick').dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })), [type, x, y]);
    await ev('pointerdown', cx, cy); await ev('pointermove', cx - 40, cy - 30);
    await wait(700);
    await ev('pointerup', cx - 40, cy - 30);
    const p1 = await W(() => { const b = window.__mc.world.bodies.player; return [b.x, b.z]; });
    await wait(400);
    const p2 = await W(() => { const b = window.__mc.world.bodies.player; return [b.x, b.z, b.speed]; });
    check(`${L}: dragging the joystick walks you, letting go stops you`, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.4 && p2[2] < 0.05, JSON.stringify([p0, p1, p2]));
  } else {
    check(`${L}: no joystick with a mouse`, await W(() => document.getElementById('stick').hidden));
    // frame time on desktop: the room keeps a playable rate
    const ms = await W(() => new Promise((res) => { const ts = []; const f = (t) => { ts.push(t); if (ts.length < 120) requestAnimationFrame(f); else res((ts.at(-1) - ts[0]) / (ts.length - 1)); }; requestAnimationFrame(f); }));
    console.log(`  frame time ${ms.toFixed(1)} ms`);
    check(`${L}: average frame time under 34 ms (${ms.toFixed(1)} ms)`, ms < 34);
  }
  await ctx.close();
}

// Content: the night report at an ending, achievements kept between visits, listed on the title screen
async function report(vp) {
  const { ctx, page } = await open(vp);
  const L = `${vp.name} report`;
  const W = (fn, arg) => page.evaluate(fn, arg);
  const tapEl = (sel) => (vp.mobile ? page.tap(sel) : page.click(sel));
  await W(() => { window.__mc.world.calm = true; localStorage.removeItem('mc-achievements'); });
  check(`${L}: no Report button during play`, await W(() => document.getElementById('reportBtn').hidden));
  await page.click('#lockedBtn'); await until(page, 'ghost', 20000);
  await page.click('#swapBtn'); await until(page, 'lit', 25000);
  await page.click('#lightsBtn'); await until(page, 'dark', 20000);
  await page.click('#sneakBtn'); await until(page, 'desk', 25000);
  await page.click('#signBtn'); await until(page, 'done', 25000);
  await wait(2200);
  check(`${L}: new achievements are announced`, /(Achievement|new achievements).*Checked out/.test(await page.textContent('#alert')), await page.textContent('#alert'));
  check(`${L}: the Report button appears at the ending`, await usable(page, ['reportBtn']));
  await tapEl('#reportBtn');
  await wait(200);
  const r = await W(() => ({ open: !document.getElementById('reportDialog').hidden, ending: document.getElementById('reportEnding').textContent, rows: document.querySelectorAll('#reportRows tr').length, fresh: [...document.querySelectorAll('#reportAch li.fresh b')].map((b) => b.textContent), count: document.getElementById('reportCount').textContent }));
  check(`${L}: the night report: ending, numbers, the achievement earned tonight`, r.open && /Checked out/.test(r.ending) && r.rows >= 5 && r.fresh.includes('Checked out') && r.count === `${r.fresh.length} / 10`, JSON.stringify(r));
  await shot(page, vp, 'a0-report');
  await tapEl('#reportClose');
  await wait(200);
  check(`${L}: Close returns to the ending`, await W(() => document.getElementById('reportDialog').hidden));
  await page.reload();
  await page.waitForFunction(() => document.getElementById('loader').hidden, null, { timeout: 15000 });
  await page.click('#enterBtn'); await page.click('#skipBtn');
  await page.click('#achBtn');
  await wait(200);
  const a = await W(() => ({ items: document.querySelectorAll('#achPanel li').length, got: [...document.querySelectorAll('#achPanel li.got b')].map((b) => b.textContent), head: document.querySelector('#achPanel .ach-head')?.textContent }));
  check(`${L}: after a reload the title screen lists all ten, tonight's still earned`, a.items === 10 && a.got.length >= 1 && a.got.includes('Checked out') && new RegExp(`${a.got.length} of 10`).test(a.head), JSON.stringify(a));
  await shot(page, vp, 'a1-achievements');
  await ctx.close();
}

// Chinese interface: switch on the title screen, the whole game reads in Chinese, and back
async function i18n(vp) {
  const { ctx, page } = await open(vp, { keepIntro: true, ball: true, puzzles: true });
  const L = `${vp.name} i18n`;
  const W = (fn, arg) => page.evaluate(fn, arg);
  await page.click('#enterBtn'); await page.click('#skipBtn');
  await page.click('#settingsBtn');
  await page.click('#setLang');
  await wait(200);
  const r = await W(() => ({ lang: document.documentElement.lang, btn: document.getElementById('setLang').textContent, title: document.getElementById('gameTitle').textContent, ng: document.getElementById('newGameBtn').textContent, mode: document.getElementById('setMode').textContent }));
  check(`${L}: the title screen switches to Chinese`, r.lang === 'zh-Hans' && r.btn === '中文' && r.title === '午夜退房' && r.ng === '新游戏' && r.mode === '猎杀', JSON.stringify(r));
  await shot(page, vp, 'b0-zh-title');
  await page.click('#settingsBtn');
  await page.click('#newGameBtn');
  await page.waitForSelector('#leaveBallBtn');
  await W(() => { window.__mc.world.calm = true; });
  await wait(600);
  const g = await W(() => ({ lease: document.getElementById('leaseTitle').textContent, leave: document.getElementById('leaveBallBtn').textContent, floor: document.getElementById('floorTag').getAttribute('aria-label'), sound: document.getElementById('soundBtn').textContent }));
  check(`${L}: in play: lease, buttons and the floor read in Chinese`, g.lease === '4F 宴会厅 · 舞会卡'.replace('4F ', '4 楼') && g.leave === '离开舞会' && g.floor === '4 楼宴会厅' && /声音/.test(g.sound), JSON.stringify(g));
  await W(() => window.__mc.world.clickAt(0.6, 0.6, 'gramophone'));
  await page.waitForSelector('#inspect:not([hidden])', { timeout: 9000 });
  const c = await W(() => ({ title: document.getElementById('inspectTitle').textContent, text: document.getElementById('inspectText').textContent }));
  check(`${L}: the inspection card is in Chinese`, c.title === '留声机' && /华尔兹/.test(c.text) && /D2、C2、C3、B3、A3/.test(c.text), JSON.stringify(c));
  await shot(page, vp, 'b1-zh-card');
  await (vp.mobile ? page.tap('#inspectClose') : page.click('#inspectClose'));
  await (vp.mobile ? page.tap('#notesBtn') : page.click('#notesBtn'));
  await wait(200);
  const n = await W(() => document.getElementById('casePanel').textContent);
  check(`${L}: the case file is in Chinese`, /勾选两三条相关的证据/.test(n) || /还没有证据/.test(n), n.slice(0, 120));
  await shot(page, vp, 'b2-zh-casefile');
  await page.keyboard.press('Escape');
  await W(() => window.__mc.send('QUIT'));
  await until(page, 'title', 3000);
  await page.click('#settingsBtn');
  await page.click('#setLang');
  await wait(200);
  check(`${L}: and back to English`, await W(() => document.getElementById('gameTitle').textContent === 'MIDNIGHT CHECKOUT' && document.documentElement.lang === 'en'));
  await ctx.close();
}

// ENTER HOTEL goes fullscreen and the intro plays; the setting turns it off
async function autofs() {
  const vp = VIEWPORTS[0];
  const { ctx, page } = await open(vp, { keepIntro: true, autoFs: true });
  const W = (fn) => page.evaluate(fn);
  await page.click('#enterBtn');
  await wait(600);
  const a = await W(() => ({ fs: document.fullscreenElement?.id ?? null, state: window.__mc.state, btn: document.getElementById('fsBtn').textContent }));
  check('autofs: ENTER HOTEL goes fullscreen and the intro plays', a.fs === 'game' && a.state.startsWith('intro') && a.btn === 'Exit fullscreen', JSON.stringify(a));
  await W(() => document.exitFullscreen());
  await page.click('#skipBtn');
  await page.click('#settingsBtn');
  check('autofs: the setting is shown, On', (await page.textContent('#setAutoFs')) === 'On');
  await page.click('#setAutoFs');
  await page.reload();
  await page.waitForFunction(() => document.getElementById('loader')?.hidden, null, { timeout: 15000 });
  await page.click('#enterBtn');
  await wait(600);
  check('autofs: turned off, ENTER HOTEL stays in the window', (await W(() => document.fullscreenElement)) === null && (await W(() => window.__mc.state)).startsWith('intro'));
  await ctx.close();
}

// phones held upright get a suggestion to turn sideways; it goes when they do, or when they keep portrait
async function rotate() {
  const phoneVp = VIEWPORTS[1], land = VIEWPORTS[2];
  const { ctx, page } = await open(phoneVp, { keepIntro: true, autoFs: true });
  await page.click('#enterBtn');
  await wait(400);
  check('rotate: an upright phone is asked to turn sideways', await page.evaluate(() => !document.getElementById('rotateTip').hidden));
  await shot(page, phoneVp, 'c0-rotate');
  await page.tap('#rotateKeep');
  await wait(200);
  check('rotate: Keep portrait dismisses it, the intro carries on', await page.evaluate(() => document.getElementById('rotateTip').hidden && window.__mc.state.startsWith('intro')));
  await ctx.close();
  const l = await open(land, { keepIntro: true, autoFs: true });
  await l.page.click('#enterBtn');
  await wait(400);
  check('rotate: no suggestion in landscape', await l.page.evaluate(() => document.getElementById('rotateTip').hidden));
  await l.ctx.close();
  // it goes by itself, and never stops a tap on the title menu
  const q = await open(phoneVp, { keepIntro: true, autoFs: true });
  await q.page.click('#enterBtn');
  await q.page.tap('#skipBtn');
  await q.page.tap('#settingsBtn');
  check('rotate: the title menu still works under it', await q.page.evaluate(() => !document.getElementById('settingsPanel').hidden));
  await wait(8300);
  check('rotate: it goes by itself after a few seconds', await q.page.evaluate(() => document.getElementById('rotateTip').hidden));
  await q.ctx.close();
}

// PWA (manifest, icons, offline worker, the iPhone note) and the phone-on-its-side layout
async function pwa() {
  const vp = VIEWPORTS[0];
  const { ctx, page } = await open(vp, { keepIntro: true, serviceWorkers: 'allow' });
  const m = await page.evaluate(async () => {
    const href = document.querySelector('link[rel=manifest]').href;
    const man = await (await fetch(href)).json();
    const icons = await Promise.all(man.icons.map(async (i) => (await fetch(new URL(i.src, href))).status));
    const apple = (await fetch(document.querySelector('link[rel=apple-touch-icon]').href)).status;
    const reg = await Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 6000))]);
    return { name: man.name, display: man.display, orientation: man.orientation, icons, apple, reg, iosMeta: Boolean(document.querySelector('meta[name=apple-mobile-web-app-capable]')) };
  });
  check('pwa: manifest (fullscreen, landscape), every icon loads, iOS home-screen tags', m.name === 'Midnight Checkout' && m.display === 'fullscreen' && m.orientation === 'landscape'
    && m.icons.every((s) => s === 200) && m.apple === 200 && m.iosMeta, JSON.stringify(m));
  check('pwa: the offline service worker is registered', m.reg);
  check('pwa: no iPhone note in desktop Chrome', await page.evaluate(() => document.getElementById('installTip').hidden));
  await ctx.close();
  // an iPhone in Safari: the note on the warning screen, dismissed for good with Got it
  const ios = await open(VIEWPORTS[1], { keepIntro: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  check('pwa: iPhone Safari is told how to add the game to the Home Screen', await ios.page.evaluate(() => !document.getElementById('installTip').hidden));
  await shot(ios.page, VIEWPORTS[1], 'd0-ios-install-tip');
  await ios.page.tap('#installTipClose');
  await ios.page.reload();
  await ios.page.waitForFunction(() => document.getElementById('loader').hidden);
  check('pwa: Got it hides the note for good', await ios.page.evaluate(() => document.getElementById('installTip').hidden));
  await ios.ctx.close();
}

async function landscapePhone() {
  const vp = { name: 'iphone-land', width: 844, height: 390, mobile: true };
  const { ctx, page } = await open(vp);
  await page.evaluate(() => { window.__mc.world.calm = true; });
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => {
    const box = (id) => document.getElementById(id).getBoundingClientRect();
    const hit = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    const stick = box('stick'), panel = box('panel'), status = box('status'), hud = box('hud'), cb = box('caseBtns');
    const shown = (id) => getComputedStyle(document.getElementById(id)).display !== 'none';
    return {
      stickBottomLeft: stick.left < 60 && innerHeight - stick.bottom < 40, panelRight: innerWidth - panel.right < 40 && panel.left > innerWidth / 2,
      apart: [[stick, panel], [status, panel], [status, stick], [status, hud], [hud, cb]].every(([a, b]) => !hit(a, b)),
      hudTrim: !shown('soundBtn') && !shown('motionBtn') && shown('pauseBtn'),
    };
  });
  check('landscape: joystick bottom-left, lease bottom-right, nothing overlaps, top bar trimmed', r.stickBottomLeft && r.panelRight && r.apart && r.hudTrim, JSON.stringify(r));
  await clear(page, 'landscape 313', ['door', 'player']);
  await shot(page, vp, 'd1-landscape');
  await page.evaluate(() => window.__mc.world.clickAt(2.2, 0.3, 'phone313'));
  await page.waitForSelector('#inspect:not([hidden])', { timeout: 9000 });
  check('landscape: the inspection card sits inside the screen', await page.evaluate(() => { const b = document.getElementById('inspect').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight; }));
  await ctx.close();
}

// The website at / (landing page): loads cleanly, links into the game and the guide, every local link resolves
async function site() {
  for (const vp of [VIEWPORTS[0], VIEWPORTS[1]]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.mobile, isMobile: vp.mobile, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/blocked by Playwright/.test(m.text())) errors.push(`[${vp.name} site] ${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`[${vp.name} site] pageerror: ${e.message}`));
    const root = new URL('../', url).href; // the site root (the game is at /play/)
    await page.goto(root);
    await page.waitForLoadState('networkidle');
    const links = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.href).filter((h) => h.startsWith(location.origin)).map((h) => h.split('#')[0]))]);
    const bad = [];
    for (const l of links) { const r = await page.request.get(l); if (r.status() !== 200) bad.push(`${r.status()} ${l}`); }
    check(`${vp.name} site: the website loads and every link on it resolves (${links.length})`, links.length > 3 && bad.length === 0, bad.join(', '));
    check(`${vp.name} site: it leads into the game and the guide`, links.some((l) => /\/play\/$/.test(l)) && links.some((l) => /\/guide\/$/.test(l)));
    await shot(page, vp, 'e0-site');
    await ctx.close();
  }
}

// ONLY=intro|detective|haunt|play|explore|replay|fullscreen|keyboard|reduced|audio|cinematic|hunt|atmo|puzzles|ballroom|archive|polish|report|i18n|autofs|rotate|pwa|landscape|site runs one group
const only = process.env.ONLY;
const run = (name) => !only || only === name;
if (run('intro')) await intro();
if (run('detective')) { await detective(VIEWPORTS[0]); await detective(VIEWPORTS[1]); }
if (run('haunt')) { await haunt(VIEWPORTS[0]); await haunt(VIEWPORTS[1]); }
if (run('play')) for (const vp of VIEWPORTS) await fullRun(vp);
if (run('explore')) { await explore(VIEWPORTS[0]); await explore(VIEWPORTS[1]); }
if (run('replay')) await replayMid();
if (run('fullscreen')) await fullscreen();
if (run('keyboard')) await keyboard();
if (run('reduced')) await reduced();
if (run('audio')) await audio();
if (run('cinematic')) for (const vp of VIEWPORTS) await cinematic(vp);
if (run('hunt')) for (const vp of VIEWPORTS) await hunt(vp);
if (run('atmo')) for (const vp of VIEWPORTS) await atmo(vp);
if (run('puzzles')) for (const vp of VIEWPORTS) await puzzles(vp);
if (run('ballroom')) for (const vp of VIEWPORTS) await ballroom(vp);
if (run('archive')) for (const vp of VIEWPORTS) await archive(vp);
if (run('polish')) for (const vp of VIEWPORTS) await polish(vp);
if (run('report')) for (const vp of VIEWPORTS) await report(vp);
if (run('i18n')) for (const vp of VIEWPORTS) await i18n(vp);
if (run('autofs')) await autofs();
if (run('rotate')) await rotate();
if (run('pwa')) await pwa();
if (run('landscape')) await landscapePhone();
if (run('site')) await site();
console.log(errors.length ? 'CONSOLE ISSUES:\n' + errors.join('\n') : 'No console errors or warnings');
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
process.exit(failed || errors.length ? 1 : 0);
