// V4 browser check. Usage: npm run preview, then node scripts/shots.mjs [url]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] || 'http://localhost:4173/';
const out = 'docs/shots/v4';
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
  const { keepIntro, ...opts } = extra;
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, hasTouch: vp.mobile, isMobile: vp.mobile, ...opts });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`[${vp.name}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${vp.name}] pageerror: ${e.message}`));
  await page.goto(url);
  if (keepIntro) await page.waitForSelector('#enterBtn');
  if (!keepIntro) {
    // through the R16 warning, a skipped R28 intro and the title screen
    await page.click('#enterBtn');
    await page.click('#skipBtn');
    await page.click('#newGameBtn');
  }
  if (!keepIntro) await page.waitForSelector('#lockedBtn');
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
  const fp = await fctx.newPage();
  fp.on('pageerror', (e) => errors.push(`[fs-fail] pageerror: ${e.message}`));
  await fp.goto(url);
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

await intro();
for (const vp of VIEWPORTS) await fullRun(vp);
await explore(VIEWPORTS[0]);
await explore(VIEWPORTS[1]);
await replayMid();
await fullscreen();
await keyboard();
await reduced();

console.log(errors.length ? 'CONSOLE ISSUES:\n' + errors.join('\n') : 'No console errors or warnings');
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} checks passed`);
process.exit(failed || errors.length ? 1 : 0);
