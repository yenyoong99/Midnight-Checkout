import { AmbientLight, Box3, BufferAttribute, BufferGeometry, Color, DirectionalLight, Fog, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, PointLight, Points, PointsMaterial, Raycaster, Scene, Sprite, SpriteMaterial, Vector2, Vector3, WebGLRenderer } from 'three';
import { T } from './timing.js';
import { CONFIG } from './config.js';
import { PLAYER, GHOST } from './rules.js';
import { buildHotel, makeActor, makeBlobTexture, makeFocusTexture, box, L, floorY, D3, D3_CX, D2, DF, DB4, LADDER0, HOLE, canvasTexture, nearest } from './scene-build.js';
import { DANCE } from './world/layout.js';
const canvasTex = (w, h, draw) => nearest(canvasTexture(w, h, draw));
import { DECOR } from './world/layout.js';
import { addHalloween, addAnomalies, makeCat } from './scene-halloween.js';
import { clockMode, mirrorFrame, scrawlShown, shadowFloor, shadowAt, SHADOW_PATHS, blackout, figureWindow, FIGURE_SPOTS } from './anomalies.js';
import { createIntro } from './scene-intro.js';
import { t } from './i18n.js';
import { makeFloater, makeWatcher, makeMimic, makeDancer, makeBeam, makeNote } from './scene-ghosts.js';
import { FALSE_NOTE } from './world/layout.js';

// The scene draws: actor x/z/yaw come from the world; vertical offsets, lights, doors, fades and camera live here.
const AMB = { 4: 1.0, 3: 1.3, 2: 0.95, 1: 1.2, 0: 0.7 };
const KEY = { 4: 0.8, 3: 1.0, 2: 0.7, 1: 0.9, 0: 0.45 };
const DOOR_OF = { 4: DB4, 3: D3, 2: D2, 1: DF, 0: LADDER0 };

const lin = (t) => t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t * t;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const angleLerp = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

function setOpacity(actor, o) {
  if (actor.opacity === o) return;
  actor.opacity = o;
  for (const m of actor.mats) { m.transparent = o < 1; m.opacity = o; }
  actor.blob.material.opacity = o;
}

export function createScene({ container, getScale, getOverlays = () => [], getTop = () => 44, world, config = CONFIG }) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' });
  } catch {
    return { ok: false, update() {}, resize() {}, frame() {}, pick: () => null, project: () => null, keyRects: () => ({}), turn: () => false, viewIndex: 1, viewYaw: Math.PI / 4 };
  }
  renderer.setClearColor(0x151319);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Hotel Midnight seen from above. Your character and the ghost are in the room.');
  container.appendChild(renderer.domElement);
  const fadeEl = document.createElement('div');
  fadeEl.className = 'fade';
  container.appendChild(fadeEl);

  const scene = new Scene();
  const camera = new OrthographicCamera(-5, 5, 5, -5, 0.1, 120);
  const target = new Vector3(3.5, 0.8, 3.0);
  // V5 R32: the camera sits at one of three angles around the room (20°, 45°, 70°); 45° is the classic view
  const ANGLES = [20, 45, 70].map((d) => (d * Math.PI) / 180);
  const orbit = { idx: 1, az: ANGLES[1], target: ANGLES[1] };
  function placeCamera(az) {
    camera.position.copy(target).add(new Vector3(Math.SQRT2 * Math.cos(az), 0.95, Math.SQRT2 * Math.sin(az)).normalize().multiplyScalar(40));
    camera.lookAt(target);
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  }
  placeCamera(orbit.az);

  const floors = buildHotel(scene);
  const hw = addHalloween(floors);
  const an = addAnomalies(floors);
  const odd = { clock: { mode: null, t0: 0 }, mirror: 'empty', shadow: { floor: null, t0: 0 } };
  const intro = createIntro({ getScale });

  // ---- lights live at the root so their count never changes (no shader recompiles)
  const point = (color, x, y, z, dist, decay = 1.3) => { const l = new PointLight(color, 0, dist, decay); l.position.set(x, y, z); scene.add(l); return l; };
  const ambient = new AmbientLight(0x9a8bab, AMB[3]);
  const key = new DirectionalLight(0xd9c7e6, KEY[3]);
  key.position.set(-2, 8, 9);
  scene.add(ambient, key);
  const y2 = floorY(2), y1 = floorY(1), y4 = floorY(4), y0 = floorY(0);
  const lights = {
    lamp3: point(0xffb060, 3.1, 1.3, 4.4, 9),
    cold3: point(0xa8dbe8, D3_CX, 1.5, 0.9, 10, 1.2),
    lamp2: point(0xffb868, 6.2, y2 + 1.75, 5.6, 9),
    moon2: point(0x7f9fd6, 0.9, y2 + 2.0, 2.6, 7, 1.2),
    chand1: point(0xffbf70, 3.6, y1 + 2.3, 3.6, 10),
    cold1: point(0xa8dbe8, 5.2, y1 + 1.5, 0.9, 10, 1.2),
    chand4: point(0xffbf70, 3.5, y4 + 2.2, 3.4, 11),
    floor4: point(0xffb868, 3.5, y4 + 0.9, 3.4, 5, 1.6), // the dance floor's own glow for the last dance
    fire0: point(0xff6a2a, 5.75, y0 + 0.8, 2.3, 8, 1.3), // B1: the boiler's fire door
    lamp0: point(0xffcf86, 4.3, y0 + 1.4, 5.7, 5, 1.5),
  };
  const ghostGlow = point(0xbfd6ff, 0, 0, 0, 5, 1.5);
  // one candle light per floor for the jack-o'-lanterns; `pump` is how lit each floor's candles are (0..1)
  const pumpLights = {
    3: point(0xff8a3a, DECOR.pumpkin313[0], 0.95, DECOR.pumpkin313[2], 3.2, 1.6),
    2: point(0xff8a3a, DECOR.pumpkin213[0], y2 + 0.95, DECOR.pumpkin213[2], 3.2, 1.6),
    1: point(0xff8a3a, 5.2, y1 + 0.6, 0.7, 4.5, 1.6),
  };
  const pump = { 3: 1, 2: 1, 1: 1 };
  const PUMP = 2.4;
  const BASE = { lamp3: 9, cold3: 16, lamp2: 7, moon2: 2.4, chand1: 10, cold1: 2.5, chand4: 9, fire0: 9, lamp0: 4 };
  const SHADE = { on3: new Color(0xffd08a), on2: new Color(0xffcf86), off: new Color(0x3a3028) };

  // ---- actors, debris, focus marker
  const blobTex = makeBlobTexture();
  const actors = { [PLAYER]: makeActor(PLAYER, blobTex), [GHOST]: makeActor(GHOST, blobTex) };
  for (const a of Object.values(actors)) { a.dy = 0; a.hopY = 0; a.phase = 0; a.opacity = 1; a.last = null; scene.add(a.group); }
  // extra ghosts, the flashlight and the Mimic's note (lights at the root: their count never changes)
  const spooks = { mimic: makeMimic(), floater: makeFloater(), watcher: makeWatcher(), dancer: makeDancer() };
  for (const m of Object.values(spooks)) { m.group.visible = false; scene.add(m.group); }
  const beam = makeBeam(scene);
  // ---- V5 R33 atmosphere: haze with depth, dust in the air, a figure at the edge of the room
  scene.fog = new Fog(0x1c2340, 37, 60);
  const dust = (() => {
    const N = 80, pos = new Float32Array(N * 3), seed = [];
    for (let i = 0; i < N; i++) {
      const r = (k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; // fixed, not random
      seed.push([0.3 + r(1) * 6.4, 0.2 + r(2) * 2.5, 0.3 + r(3) * 6.4, r(4) * Math.PI * 2]);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    const pts = new Points(geo, new PointsMaterial({ color: 0xffd9a0, size: 1, sizeAttenuation: false, transparent: true, opacity: 0.45, depthWrite: false }));
    pts.frustumCulled = false;
    return { pts, seed, pos, geo };
  })();
  const figure = (() => {
    const map = canvasTex(16, 32, (g) => {
      const c = 'rgba(6,4,10,0.96)';
      g.fillStyle = c;
      g.beginPath(); g.ellipse(8, 6, 3.2, 4, 0, 0, Math.PI * 2); g.fill(); // head
      g.fillRect(4, 10, 8, 18); g.fillRect(3, 12, 10, 12); // body, shoulders
      g.fillRect(4, 28, 3, 4); g.fillRect(9, 28, 3, 4); // legs
      g.fillStyle = 'rgba(220,230,255,0.9)'; g.fillRect(6, 5, 1, 1); g.fillRect(9, 5, 1, 1); // two pale points
    });
    const mat = new SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false });
    const s = new Sprite(mat);
    s.center.set(0.5, 0);
    s.scale.set(0.8, 1.9, 1);
    s.visible = false;
    return { s, mat, n: -1, gone: false, spot: null, floor: null };
  })();
  const note = makeNote();
  note.position.set(FALSE_NOTE[0], 0.012, FALSE_NOTE[1]);
  floors[3].group.add(note);
  const cat = makeCat();
  cat.last = null;
  cat.phase = 0;
  scene.add(cat.group);
  const debrisMat = L(0x4d3a37);
  const debris = [[-0.3, -0.3], [0.3, -0.25], [-0.25, 0.3], [0.3, 0.3]].map(([dx, dz]) => {
    const d = box(0.5, 0.04, 0.5, 0, { mat: debrisMat });
    d.userData.offset = [dx, dz];
    scene.add(d);
    return d;
  });
  const markMat = new MeshBasicMaterial({ map: makeFocusTexture(), transparent: true, opacity: 0, depthWrite: false });
  const mark = new Mesh(new PlaneGeometry(1, 1), markMat);
  mark.rotation.x = -Math.PI / 2;
  mark.renderOrder = 7;
  scene.add(mark);

  // ---- role badges (313 only)
  const badges = {};
  for (const k of [PLAYER, GHOST]) {
    const b = document.createElement('div');
    b.className = 'badge';
    b.setAttribute('aria-hidden', 'true');
    b.style.opacity = '0';
    b.addEventListener('animationend', () => b.classList.remove('pulse'));
    container.appendChild(b);
    badges[k] = b;
  }
  let lastCtx = null;
  let lastState = 'locked';
  let badgesOn = false;
  function applyBadges(ctx) {
    for (const k of [PLAYER, GHOST]) {
      const role = ctx.tenant === k ? 'tenant' : 'landlord';
      badges[k].textContent = t(role.toUpperCase());
      badges[k].classList.toggle('tenant', role === 'tenant');
      badges[k].classList.toggle('landlord', role === 'landlord');
    }
  }
  const badgeShown = (k) => badgesOn && lastCtx?.floor === 3 && actors[k].group.visible && (k === PLAYER || lastCtx.ghostVisible);

  // ---- animation list
  let anims = [];
  const reducedNow = () => getScale() < 0.1;
  const tween = ({ dur, delay = 0, ease = lin, update, done }) => {
    const s = getScale();
    anims.push({ t: -delay * s, dur: Math.max(1, dur * s), ease, update, done });
  };
  function ramp(pairs, dur, delay = 0, ease = easeInOut) {
    let from = null;
    tween({
      dur, delay, ease,
      update: (t) => {
        if (!from) from = pairs.map(([o, , k = 'intensity']) => o[k]);
        pairs.forEach(([o, to, k = 'intensity'], i) => { o[k] = lerp(from[i], to, t); });
      },
    });
  }
  function shadeTo(mat, color, dur, delay = 0) {
    let from = null;
    tween({ dur, delay, ease: easeInOut, update: (t) => { if (!from) from = mat.color.clone(); mat.color.lerpColors(from, color, t); } });
  }
  const fade = { v: 0 };
  function fadeTo(v, dur, delay = 0) {
    if (reducedNow()) { fade.v = 0; return; }
    ramp([[fade, v, 'v']], dur, delay, lin);
  }
  const eyes = (a, glow, body, dur, delay = 0) => {
    ramp([[a.eyeMat, glow, 'emissiveIntensity'], ...a.bodyMats.map((m) => [m, body, 'emissiveIntensity'])], dur, delay);
  };
  function hop(a, dur = 300) { tween({ dur, ease: easeOut, update: (t) => { a.hopY = Math.sin(t * Math.PI) * 0.18; }, done: () => { a.hopY = 0; } }); }
  function squash(a, dur, amount = 0.12) {
    tween({ dur, ease: easeOut, update: (t) => { const s = Math.sin(t * Math.PI); a.inner.scale.set(1 + amount * s, 1 - amount * 0.8 * s, 1 + amount * s); }, done: () => a.inner.scale.set(1, 1, 1) });
  }
  function swing(hinge, to, dur, delay = 0, ease = easeInOut) { ramp([[hinge.rotation, to, 'y']], dur, delay, ease); }

  // ---- floors
  let shownFloor = 3;
  let tower = false;
  let towerTop = 4, towerBottom = 1;
  function showFloors(list) {
    tower = list.length > 1;
    for (const f of [4, 3, 2, 1, 0]) floors[f].group.visible = list.includes(f);
    towerTop = Math.max(...list); towerBottom = Math.min(...list);
    for (const f of [4, 3, 2, 1]) floors[f].base.visible = !tower || f === towerBottom;
    floors[0].base.visible = true;
    floors[2].base.visible = !tower;
  }
  function lightsOnly(f) {
    for (const k of Object.keys(lights)) lights[k].intensity = 0;
    if (f === 3) lights.lamp3.intensity = BASE.lamp3;
    if (f === 2) { lights.lamp2.intensity = BASE.lamp2; lights.moon2.intensity = BASE.moon2; }
    if (f === 1) { lights.chand1.intensity = BASE.chand1; lights.cold1.intensity = BASE.cold1; }
    if (f === 4) lights.chand4.intensity = BASE.chand4;
    if (f === 0) { lights.fire0.intensity = BASE.fire0; lights.lamp0.intensity = BASE.lamp0; }
    ambient.intensity = AMB[f];
    key.intensity = KEY[f];
  }
  function switchFloor(f) {
    shownFloor = f;
    showFloors([f]);
    lightsOnly(f);
    cam.floor = f;
    computeBase();
    cam.dropFrom = reducedNow() ? 0 : 1.6; // start a little higher, then ease down to the new floor
  }

  // ---- reset (positions come from the world)
  function resetAll() {
    anims = [];
    fade.v = 0;
    const f3 = floors[3], f2 = floors[2], f1 = floors[1];
    for (const h of [f3.hinge, f2.hinge, f1.hinge, f1.stairHinge]) h.rotation.y = 0;
    for (const m of [f3.spillMat, f3.porchMat, f2.spillMat, f2.porchMat, f1.spillMat, f1.porchMat, f3.barrierMat, f3.crackMat]) m.opacity = 0;
    f3.stripMat.opacity = 0.75;
    f3.hole.visible = false;
    f3.hole.scale.set(1, 1, 1);
    f3.shade.color.copy(SHADE.on3);
    f2.shade.color.copy(SHADE.on2);
    f1.bell.position.y = 1.06;
    for (const d of debris) { d.visible = false; d.rotation.set(0, 0, 0); }
    ghostGlow.intensity = 0;
    Object.assign(pump, { 3: 1, 2: 1, 1: 1 });
    hw.paperBats[1].rotation.z = 0;
    hw.pumpkins[2][0].group.rotation.y = Math.PI;
    hw.pumpkins[1].forEach((p) => { p.group.rotation.y = 0; });
    hw.candy.visible = true;
    an.scrawlMat.opacity = 0;
    an.mirrorMat.opacity = 0;
    an.shadowMat.opacity = 0;
    an.clockHand.rotation.x = -Math.PI / 2;
    odd.clock.mode = null;
    odd.mirror = 'empty';
    odd.shadow.floor = null;
    ghostFade.v = 1;
    for (const a of Object.values(actors)) {
      a.dy = 0; a.hopY = 0; a.last = null;
      a.inner.position.set(0, 0, 0);
      a.inner.scale.set(1, 1, 1);
      a.opacity = -1;
      setOpacity(a, 1);
      a.eyeMat.emissiveIntensity = 0;
      a.bodyMats.forEach((m) => { m.emissiveIntensity = 1; });
    }
    feetStart = performance.now();
    shownFloor = 3;
    showFloors([3]);
    lightsOnly(3);
    cam.floor = 3;
    cam.zoom = 1;
    cam.dropFrom = 0;
    cam.snap = true;
    computeBase();
  }

  // ---- V5.4b B1 Archive and the true ending
  const ghostFade = { v: 1 };
  function enterArchive() {
    anims = [];
    ghostFade.v = 1;
    const g = actors[GHOST];
    g.bodyMats.forEach((m) => { m.emissiveIntensity = 1; });
    switchFloor(0);
    eyes(g, 1.2, 0.8, 600);
    fade.v = reducedNow() ? 0 : 1;
    fadeTo(0, 600, 150);
  }
  function burnLease() {
    const g = actors[GHOST];
    // the fire flares (a slow ramp, never a flash), then the ghost lets go: eyes, then the rest of it
    ramp([[lights.fire0, 26]], 900, 200, easeOut);
    ramp([[lights.fire0, 4]], 1400, 1300);
    eyes(g, 0, 0.2, 900, 1200);
    ramp([[ghostFade, 0, 'v']], 1500, 1600);
  }
  function trueOutro() {
    showFloors([4, 3, 2, 1, 0]);
    // every lamp in the hotel on, warm; no ghost anywhere
    ramp([[lights.lamp3, BASE.lamp3], [lights.lamp2, BASE.lamp2], [lights.chand1, BASE.chand1], [lights.chand4, BASE.chand4], [lights.fire0, BASE.fire0 * 0.6], [lights.lamp0, BASE.lamp0], [ambient, 1.2]], 1200);
    floors[2].shade.color.copy(SHADE.on2);
    cam.floor = 'tower';
    computeBase();
  }

  // ---- V5 4F Ballroom
  function enterBall() {
    const f4 = floors[4];
    f4.hinge.rotation.y = 0;
    f4.tileMats.forEach((m) => { m.emissiveIntensity = 0; });
    dance.shown = lastCtx?.dance?.played ?? 0;
    dance.demo = null;
    switchFloor(4);
    cam.dropFrom = 0;
    cam.snap = true;
  }
  function leaveBall() {
    const f4 = floors[4];
    swing(f4.hinge, -Math.PI / 2, 700);
    ramp([[f4.spillMat, 0.7, 'opacity'], [f4.porchMat, 0.6, 'opacity']], 700);
    fadeTo(1, 500, 1300);
  }
  // the dance floor: the gramophone lights the five tiles one by one; danced tiles stay lit; solved, the floor glows
  const dance = { shown: 0, demo: null };
  function danceFloor(now, still) {
    const f4 = floors[4], c = lastCtx;
    if (!c?.dance || shownFloor !== 4) { lights.floor4.intensity = 0; return; }
    if (c.dance.played > dance.shown) { dance.shown = c.dance.played; dance.demo = now; }
    const STEP = 850;
    const k = dance.demo === null ? -1 : Math.floor((now - dance.demo) / STEP);
    if (k >= DANCE.steps.length + 1) dance.demo = null;
    const solved = Boolean(c.solved?.dance4);
    f4.tileMats.forEach((m, i) => {
      const at = DANCE.steps.indexOf(i);
      let v = 0;
      if (solved) v = 0.35 + (still ? 0.15 * Math.sin(now / 400 + i) : 0);
      else if (at >= 0 && at < c.dance.progress) v = 0.7;
      else if (dance.demo !== null && at === k) v = 1.1;
      m.emissiveIntensity += (v - m.emissiveIntensity) * 0.25;
    });
    lights.floor4.intensity = solved || dance.demo !== null || c.dance.progress ? 2.2 : 0;
  }

  // ---- Room 313
  function openDoor3() {
    const f3 = floors[3];
    swing(f3.hinge, -Math.PI / 2, T.doorSwing);
    ramp([[lights.cold3, BASE.cold3], [f3.spillMat, 0.85, 'opacity'], [f3.porchMat, 0.75, 'opacity'], [f3.stripMat, 0, 'opacity']], T.doorSwing + 500);
  }
  function scareDark() {
    const g = actors[GHOST];
    g.bodyMats.forEach((m) => { m.emissiveIntensity = 0.05; });
    ramp([[ambient, 0.2], [key, 0.08], [lights.lamp3, 0.8], [lights.cold3, 3], [pump, 0.12, 3]], 400);
    eyes(g, 1.6, 0.05, 300, 100);
  }
  function scareRecover() {
    const g = actors[GHOST], p = actors[PLAYER];
    ramp([[ambient, AMB[3]], [key, KEY[3]], [lights.lamp3, BASE.lamp3], [lights.cold3, BASE.cold3], [pump, 1, 3]], 600);
    hw.paperBats[1].rotation.z = Math.PI; // one paper bat has turned upside down while it was dark
    eyes(g, 0, 1, 600);
    ramp([[ghostGlow, 4]], 600);
    hop(p);
  }
  function bounceFx(k, dur) {
    const bm = floors[3].barrierMat;
    tween({ dur, ease: easeOut, update: (t) => { bm.opacity = 0.8 * Math.sin(t * Math.PI); } });
    squash(actors[k], dur);
  }
  function swapSigs() {
    for (const b of Object.values(badges)) { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
  }
  function revenge() {
    const p = actors[PLAYER];
    ramp([[floors[3].crackMat, 1, 'opacity']], T.revenge * 0.85, 0, easeIn);
    for (const d of debris) {
      const [dx, dz] = d.userData.offset;
      d.position.set(HOLE.x + dx, 0.004, HOLE.z + dz);
      d.visible = true;
    }
    if (!reducedNow()) {
      tween({
        dur: T.revenge, update: (t) => {
          debris.forEach((d, i) => { d.position.y = 0.004 + Math.abs(Math.sin(t * 60 + i * 2)) * 0.03 * t; d.rotation.z = Math.sin(t * 47 + i) * 0.06 * t; });
          p.inner.position.x = Math.sin(t * 80) * 0.02 * t;
        },
        done: () => { p.inner.position.x = 0; },
      });
    }
  }
  function falling() {
    const f3 = floors[3], p = actors[PLAYER];
    f3.hole.visible = true;
    ramp([[f3.hole.scale, 1, 'x'], [f3.hole.scale, 1, 'y']], T.holeOpen, 0, easeOut);
    f3.hole.scale.set(0.3, 0.3, 1);
    ramp([[f3.crackMat, 0, 'opacity']], 400);
    debris.forEach((d, i) => {
      tween({ delay: 40 * i, dur: 500, ease: easeIn, update: (t) => { d.position.y = 0.004 - 1.8 * t; d.rotation.x = t * (1 + i * 0.4); } });
    });
    tween({ delay: 120, dur: T.drop, ease: easeIn, update: (t) => { p.dy = -2.6 * t; p.inner.scale.set(1 - 0.1 * t, 1 + 0.15 * t, 1 - 0.1 * t); } });
    fadeTo(1, T.fadeOut, 700);
  }

  // ---- Room 213
  // sent back by the last candle: the room as it was when you fell in
  function restore2() {
    const f2 = floors[2], p = actors[PLAYER];
    anims = [];
    pump[2] = 1;
    p.bodyMats.forEach((m) => { m.emissiveIntensity = 1; });
    f2.hinge.rotation.y = 0;
    f2.spillMat.opacity = 0; f2.porchMat.opacity = 0;
    hw.pumpkins[2][0].group.rotation.y = Math.PI;
  }
  function landing() {
    const f2 = floors[2], p = actors[PLAYER], g = actors[GHOST];
    switchFloor(2);
    g.eyeMat.emissiveIntensity = 0;
    g.bodyMats.forEach((m) => { m.emissiveIntensity = 1; });
    ghostGlow.intensity = 3;
    p.inner.scale.set(1, 1, 1);
    p.dy = 3.4;
    f2.shade.color.copy(SHADE.on2);
    fadeTo(0, 450, 100);
    tween({ delay: 150, dur: 420, ease: easeIn, update: (t) => { p.dy = 3.4 * (1 - t); }, done: () => { p.dy = 0; squash(p, 260, 0.2); } });
    debris.forEach((d, i) => {
      const [dx, dz] = d.userData.offset;
      const x = HOLE.x + dx * 2.4, z = HOLE.z + dz * 2.4;
      d.rotation.set(0, i * 0.7, 0);
      d.visible = i < 3;
      tween({ delay: 200 + 60 * i, dur: 420, ease: easeIn, update: (t) => { d.position.set(x, floorY(2) + 3.2 * (1 - t) + 0.004, z); } });
    });
  }
  const walking2 = () => eyes(actors[GHOST], 1.4, 1, 300, 300);
  function stopped2() {
    squash(actors[PLAYER], T.stop2);
    eyes(actors[GHOST], 0, 1, 400, T.stop2 - 400);
  }
  function sneaking() {
    const f2 = floors[2], p = actors[PLAYER], g = actors[GHOST];
    ramp([[lights.lamp2, 0], [ambient, 0.28], [key, 0.1], [ghostGlow, 0.5], [lights.moon2, 3.2], [pump, 0, 2]], T.lightsOff);
    shadeTo(f2.shade, SHADE.off, T.lightsOff);
    eyes(g, 1.7, 0.04, T.lightsOff);
    ramp(p.bodyMats.map((m) => [m, 0.55, 'emissiveIntensity']), T.lightsOff);
  }
  function darkDoor() {
    const f2 = floors[2];
    hw.pumpkins[2][0].group.rotation.y = 0; // in the dark, the jack-o'-lantern on the chair turns to face the room
    swing(f2.hinge, -Math.PI / 2, 600);
    ramp([[f2.spillMat, 0.6, 'opacity'], [f2.porchMat, 0.5, 'opacity']], 600);
  }
  function relit() {
    const f2 = floors[2], p = actors[PLAYER], g = actors[GHOST];
    ramp([[lights.lamp2, BASE.lamp2], [ambient, AMB[2]], [key, KEY[2]], [lights.moon2, BASE.moon2], [ghostGlow, 3], [pump, 1, 2]], 400, 350);
    shadeTo(f2.shade, SHADE.on2, 400, 350);
    eyes(g, 0, 1, 400, 350);
    ramp(p.bodyMats.map((m) => [m, 1, 'emissiveIntensity']), 400, 350);
    swing(f2.hinge, 0, 180, 800, easeIn);
    ramp([[f2.spillMat, 0, 'opacity'], [f2.porchMat, 0, 'opacity']], 300, 800);
  }

  // ---- Lobby
  function arriveLobby() {
    const f1 = floors[1], p = actors[PLAYER];
    switchFloor(1);
    ghostGlow.intensity = 0;
    for (const d of debris) d.visible = false;
    p.bodyMats.forEach((m) => { m.emissiveIntensity = 1; });
    f1.stairHinge.rotation.y = -Math.PI / 2;
    fadeTo(0, 450, 50);
    swing(f1.stairHinge, 0, 300, 900);
  }
  function ringBell() {
    const b = floors[1].bell;
    // both jack-o'-lanterns turn to watch the front door
    hw.pumpkins[1].forEach((p) => { const [x, , z] = [p.group.position.x, 0, p.group.position.z]; ramp([[p.group.rotation, Math.atan2(5.2 - x, -z), 'y']], 900, 300); });
    tween({ dur: 400, update: (t) => { b.position.y = 1.06 + Math.sin(t * Math.PI) * 0.05; } });
  }
  function leaveLobby() {
    const f1 = floors[1];
    hw.candy.visible = false;
    swing(f1.hinge, -Math.PI / 2, 700);
    ramp([[lights.cold1, 14], [f1.spillMat, 0.85, 'opacity'], [f1.porchMat, 0.75, 'opacity']], 900);
  }
  function outro() {
    const g = actors[GHOST];
    showFloors([4, 3, 2, 1]);
    ramp([[lights.lamp3, 5], [lights.cold3, 10], [lights.lamp2, BASE.lamp2], [lights.moon2, BASE.moon2], [ghostGlow, 3], [ambient, 1.1]], 900);
    floors[2].shade.color.copy(SHADE.on2);
    eyes(g, 1.3, 0.6, 900, 400);
    cam.floor = 'tower';
    computeBase();
  }

  let stateAt = 0; // when the current state began (atmosphere timings count from here)
  function update({ state, ctx, prev }) {
    intro.setState(state);
    if (state !== lastState || prev === state) stateAt = performance.now();
    lastCtx = ctx;
    lastState = state;
    badgesOn = ['writing', 'ghost', 'trying', 'tryBumped', 'swapping', 'escaping', 'bumped'].includes(state);
    switch (state) {
      case 'locked': resetAll(); if (prev === 'ballExit' && !reducedNow()) { fade.v = 1; fadeTo(0, 700, 100); } break;
      case 'ball': resetAll(); enterBall(); break;
      case 'ballExit': leaveBall(); break;
      case 'toArchive': case 'toLobby': fadeTo(1, 500, 500); break;
      case 'desk': if (prev === 'toLobby') { anims = []; switchFloor(1); fade.v = reducedNow() ? 0 : 1; fadeTo(0, 600, 150); } break;
      case 'archive': enterArchive(); break;
      case 'burning': burnLease(); break;
      case 'trueOutro': trueOutro(); break;
      case 'unlocking': openDoor3(); break;
      case 'scare': scareDark(); break;
      case 'ghost': if (prev === 'scare') scareRecover(); break;
      case 'tryBumped': bounceFx(ctx.blocked ?? ctx.tenant, T.tryBounce); break;
      case 'swapping': swapSigs(); break;
      case 'bumped': bounceFx(ctx.blocked ?? ctx.tenant, T.bounce); break;
      case 'revenge': revenge(); break;
      case 'falling': falling(); break;
      case 'landing': if (prev === 'caught') restore2(); landing(); break;
      case 'walking': walking2(); break;
      case 'stopped': stopped2(); break;
      case 'sneaking': sneaking(); break;
      case 'dark': darkDoor(); break;
      case 'relit': relit(); break;
      case 'descending': fadeTo(1, 400); break;
      case 'lobby': if (prev === 'caught') anims = []; arriveLobby(); break;
      case 'caught': anims = []; fadeTo(1, 900, 300); break;
      case 'expired': fadeTo(0.85, 1600); break;
      case 'signing': ringBell(); break;
      case 'leaving': leaveLobby(); break;
      case 'outro': outro(); break;
      default: break;
    }
    applyBadges(ctx);
  }

  // ---- camera: fit the room into the area the lease and top bar leave free, then follow the player inside it
  const view = { l: -5, r: 5, t: 5, b: -5 };
  const cam = { floor: 3, zoom: 1, snap: true, dropFrom: 0, base: null };
  let size = { w: 0, h: 0, rw: 1, rh: 1 };
  const tmp = new Vector3();
  const ROOM_PTS = [
    [0, 3.1, 0], [7, 3.1, 0], [0, 3.1, 7], [7, 0, 7], [0, 0, 7], [7, 0, 0],
    [D3.x0 - 1.8, 0, -2.6], [D3.x1, 0, -2.6], [D3_CX, 3.0, 4.4], [-0.4, -0.7, 8], [7.4, -0.7, 8], [-0.4, -0.7, -1], [7.4, -0.7, -1],
  ];
  const toCam = (x, y, z) => { tmp.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); return [tmp.x, tmp.y]; };
  function boundsPts() {
    if (cam.floor === 'tower') return [...ROOM_PTS.filter((p) => p[1] > 0).map(([x, y, z]) => [x, y + floorY(towerTop), z]), ...ROOM_PTS.map(([x, y, z]) => [x, y + floorY(towerBottom), z])];
    return ROOM_PTS.map(([x, y, z]) => [x, y + floorY(cam.floor), z]);
  }
  function computeBase() {
    const { w: W, h: H } = size;
    if (!W || !H) return;
    let x0 = Infinity, x1 = -Infinity, ya = Infinity, yb = -Infinity;
    for (const [x, y, z] of boundsPts()) {
      const [cx, cy] = toCam(x, y, z);
      x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); ya = Math.min(ya, cy); yb = Math.max(yb, cy);
    }
    const pad = 0.3;
    x0 -= pad; x1 += pad; ya -= pad; yb += pad;
    const bw = x1 - x0, bh = yb - ya;
    const TOP = Math.max(44, getTop()), GAP = 12, BOT = 8;
    const cands = [];
    const overlays = getOverlays().filter((o) => o.right > o.left && o.bottom > o.top);
    if (!overlays.length) cands.push({ x: 0, y: TOP, w: W, h: H - TOP - BOT });
    for (const o of overlays) {
      cands.push({ x: 0, y: TOP, w: W, h: o.top - GAP - TOP });
      cands.push({ x: o.right + GAP, y: TOP, w: W - o.right - GAP, h: H - TOP - BOT });
      cands.push({ x: 0, y: TOP, w: o.left - GAP, h: H - TOP - BOT }); // a lease card on the right (phones on their side)
    }
    let best = null;
    for (const c of cands) {
      if (c.w < 80 || c.h < 80) continue;
      const s = Math.max(bw / (c.w * 0.96), bh / (c.h * 0.96));
      if (!best || s < best.s) best = { s, c };
    }
    if (!best) best = { s: Math.max(bw / W, bh / H), c: { x: 0, y: 0, w: W, h: H } };
    cam.base = { s: best.s, c: best.c, room: { x0, x1, y0: ya, y1: yb } };
  }
  // camera view for a free-area centre (fx, fy) in camera space at scale s (world units per css px)
  function viewAt(fx, fy, s) {
    const { c } = cam.base;
    const { w: W, h: H } = size;
    const ccx = fx - (c.x + c.w / 2 - W / 2) * s;
    const ccy = fy + (c.y + c.h / 2 - H / 2) * s;
    return { l: ccx - (W / 2) * s, r: ccx + (W / 2) * s, t: ccy + (H / 2) * s, b: ccy - (H / 2) * s };
  }
  // points that must stay inside the free area: the door, and every actor on this floor (with badge room)
  function mustSee() {
    const pts = [];
    const f = cam.floor;
    const d = DOOR_OF[f];
    const y = floorY(f);
    for (const [x, yy] of [[d.x0, 0], [d.x1, 0], [d.x0, d.h], [d.x1, d.h]]) pts.push(toCam(x, y + yy, 0));
    for (const k of [PLAYER, GHOST]) {
      const b = world.bodies[k], a = actors[k];
      if (!a.group.visible || b.floor !== f || b.z < -0.3) continue;
      for (const [dx, dz] of [[-0.4, -0.4], [0.4, 0.4], [0.4, -0.4], [-0.4, 0.4]]) for (const yy of [0, a.size.hy + 0.45]) pts.push(toCam(b.x + dx, y + yy, b.z + dz));
    }
    return pts;
  }
  function goalView() {
    const base = cam.base;
    if (!base) return null;
    const { room } = base;
    const fit = viewAt((room.x0 + room.x1) / 2, (room.y0 + room.y1) / 2, base.s);
    if (cam.floor === 'tower' || reducedNow()) return fit;
    const p = world.bodies[PLAYER];
    const want = lastState === 'scare' ? config.camera.scareZoom : config.camera.zoom;
    const [px, py] = toCam(p.x, floorY(cam.floor) + 0.7, p.z);
    const pts = mustSee();
    for (let Z = want; Z > 1.001; Z -= 0.04) {
      const s = base.s / Z, { c } = base;
      const Vw = c.w * s, Vh = c.h * s, m = config.camera.margin * s;
      let [lx, hx] = Vw >= room.x1 - room.x0 ? [(room.x0 + room.x1) / 2, (room.x0 + room.x1) / 2] : [room.x0 + Vw / 2, room.x1 - Vw / 2];
      let [ly, hy] = Vh >= room.y1 - room.y0 ? [(room.y0 + room.y1) / 2, (room.y0 + room.y1) / 2] : [room.y0 + Vh / 2, room.y1 - Vh / 2];
      if (lastState === 'scare') { lx = -Infinity; hx = Infinity; ly = -Infinity; hy = Infinity; } // cinematic: centre on the player
      for (const [x, y] of pts) {
        lx = Math.max(lx, x - Vw / 2 + m); hx = Math.min(hx, x + Vw / 2 - m);
        ly = Math.max(ly, y - Vh / 2 + m); hy = Math.min(hy, y + Vh / 2 - m);
      }
      if (lx > hx + 1e-6 || ly > hy + 1e-6) continue;
      return viewAt(clamp(px, lx, hx), clamp(py, ly, hy), s);
    }
    return fit;
  }
  const applyView = () => {
    // snap to whole render pixels so the pixel art does not shimmer while the camera moves
    const ux = (view.r - view.l) / size.rw, uy = (view.t - view.b) / size.rh;
    const l = Math.round(view.l / ux) * ux, t = Math.round(view.t / uy) * uy;
    camera.left = l; camera.right = l + (view.r - view.l); camera.top = t; camera.bottom = t - (view.t - view.b);
    camera.updateProjectionMatrix();
  };
  function resize() {
    const r = container.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w !== size.w || h !== size.h) {
      const cfg = config.render.pixel;
      const pix = typeof cfg === 'number' ? cfg : Math.min(6, Math.max(2, Math.round(Math.max(w, h) / 430)));
      const rw = Math.max(1, Math.floor(w / pix)), rh = Math.max(1, Math.floor(h / pix));
      size = { w, h, rw, rh };
      renderer.setPixelRatio(1);
      renderer.setSize(rw, rh, false);
      intro.resize(w, h);
      cam.snap = true;
    }
    computeBase();
  }

  // ---- picking and projection (css px relative to the container)
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const hitBox = new Box3();
  const hitPt = new Vector3();
  function pick(clientX, clientY) {
    const r = container.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const y0 = floorY(shownFloor);
    const hits = [];
    for (const o of world.visibleObjects(shownFloor)) {
      const [x0, z0, x1, z1] = world.rectOf(o);
      hitBox.min.set(x0 - 0.05, y0 + o.y[0], z0 - 0.05);
      hitBox.max.set(x1 + 0.05, y0 + o.y[1], z1 + 0.05);
      if (raycaster.ray.intersectBox(hitBox, hitPt)) hits.push({ o, d: hitPt.distanceTo(raycaster.ray.origin) });
    }
    // the nearest hit, unless something with a higher priority is right next to it along the ray
    // (a pumpkin on a table, the clue the cat is sitting on)
    hits.sort((a, b) => a.d - b.d);
    const near = hits.filter((h) => h.d < (hits[0]?.d ?? 0) + 0.6);
    near.sort((a, b) => (b.o.priority ?? 1) - (a.o.priority ?? 1) || a.d - b.d);
    const id = near[0]?.o.id ?? null;
    const t = (y0 - raycaster.ray.origin.y) / raycaster.ray.direction.y;
    if (!Number.isFinite(t)) return null;
    hitPt.copy(raycaster.ray.direction).multiplyScalar(t).add(raycaster.ray.origin);
    return { x: hitPt.x, z: hitPt.z, id };
  }
  function project(x, y, z) {
    tmp.set(x, y, z).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * size.w, y: (-tmp.y * 0.5 + 0.5) * size.h };
  }
  function projectBox(cx, cy0, cz, hx, hy, hz) {
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [cy0, cy0 + hy]) {
      const p = project(cx + sx * hx, y, cz + sz * hz);
      l = Math.min(l, p.x); r = Math.max(r, p.x); t = Math.min(t, p.y); b = Math.max(b, p.y);
    }
    return { left: l, top: t, right: r, bottom: b };
  }
  function keyRects() {
    const d = DOOR_OF[shownFloor];
    const out = { door: projectBox((d.x0 + d.x1) / 2, floorY(shownFloor), 0, (d.x1 - d.x0) / 2, d.h, 0.05) };
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k], b = world.bodies[k];
      if (!a.group.visible || b.floor !== shownFloor || a.opacity < 0.5 || a.dy < -0.3) continue;
      out[k] = projectBox(b.x, floorY(b.floor), b.z, a.size.hx, a.size.hy, a.size.hz);
    }
    return out;
  }
  const focusAnchor = () => {
    const o = world.focus;
    if (!o) return null;
    const [x0, z0, x1, z1] = world.rectOf(o);
    return project((x0 + x1) / 2, floorY(o.floor) + o.y[1] + 0.15, (z0 + z1) / 2);
  };

  new ResizeObserver(resize).observe(container);
  resize();
  let feetStart = performance.now();
  resetAll();

  // ---- Phase 4 anomalies (R18.3, R18.4, R26.7): what shows comes from anomalies.js; here it only fades and moves.
  const ease = (dt, tau) => 1 - Math.exp(-dt / tau);
  function anomalies(dt, now, still) {
    // 313 clock: one tick a second, backwards after the face, forwards in the outro, a twitch while stuck
    const mode = clockMode(lastState);
    if (mode !== odd.clock.mode) { odd.clock = { mode, t0: now, from: an.clockHand.rotation.x }; }
    const ticks = Math.floor((now - odd.clock.t0) / 1000);
    const STEP = (Math.PI * 2) / 60;
    if (!still) an.clockHand.rotation.x = odd.clock.from;
    else if (mode === 'backwards') an.clockHand.rotation.x = odd.clock.from + ticks * STEP;
    else if (mode === 'forwards') an.clockHand.rotation.x = odd.clock.from - ticks * STEP;
    else an.clockHand.rotation.x = odd.clock.from - ((now - odd.clock.t0) % 1000 < 140 ? STEP * 0.5 : 0);
    // 213 mirror: swap the picture while it is faded out, then fade back in (never a pop)
    const want = mirrorFrame(lastState, lastCtx ?? {}, world.bodies[PLAYER]);
    const mm = an.mirrorMat;
    if (want !== odd.mirror && mm.opacity < 0.05) { odd.mirror = want; if (want !== 'empty') { mm.map = an.mirrorTex[want]; mm.needsUpdate = true; } }
    const mTarget = odd.mirror === want && want !== 'empty' ? 0.95 : 0;
    mm.opacity += (mTarget - mm.opacity) * ease(dt, 140);
    // 213 writing on the wall fades in over about a second
    const sTarget = scrawlShown(lastState) ? 0.92 : 0;
    an.scrawlMat.opacity += (sTarget - an.scrawlMat.opacity) * ease(dt, 380);
    // a shadow crosses the floor on its own (hidden with reduced motion)
    const sf = shadowFloor(lastState);
    if (sf !== odd.shadow.floor) {
      odd.shadow = { floor: sf, t0: now - (sf ? SHADOW_PATHS[sf].every * 0.6 : 0) };
      an.shadow.removeFromParent();
      if (sf) {
        floors[sf].group.add(an.shadow);
        const p = SHADOW_PATHS[sf];
        an.shadow.rotation.z = Math.atan2(p.to[0] - p.from[0], p.to[1] - p.from[1]);
      }
    }
    const at = sf && still && floors[sf].group.visible ? shadowAt(sf, now - odd.shadow.t0) : null;
    an.shadow.visible = Boolean(at);
    if (at) { an.shadow.position.set(at.x, 0.03, at.z); an.shadowMat.opacity = at.opacity; }
  }

  // ---- V5 R33: dust drifting in the air, a figure at the edge of the room that is gone when you look at it
  function atmosphere(dt, now, still) {
    const f = shownFloor;
    if (dust.pts.parent !== floors[f].group) { dust.pts.removeFromParent(); floors[f].group.add(dust.pts); }
    const t = now / 1000;
    dust.seed.forEach(([x, y, z, ph], i) => {
      const k = still ? t : 0;
      dust.pos[i * 3] = x + Math.sin(k * 0.13 + ph) * 0.35;
      dust.pos[i * 3 + 1] = y + Math.sin(k * 0.21 + ph * 2) * 0.25;
      dust.pos[i * 3 + 2] = z + Math.cos(k * 0.11 + ph) * 0.35;
    });
    dust.geo.attributes.position.needsUpdate = true;
    dust.pts.material.opacity = (lastCtx?.lights === 'OFF' && f === 2 ? 0.2 : 0.45) * (cam.floor === 'tower' ? 0 : 1);

    const win = figureWindow(lastState, now - stateAt);
    const fg = figure, pb = world.bodies[PLAYER];
    if (win && win.n !== fg.n) {
      // a new appearance: the spot farthest from you, on this floor
      fg.n = win.n; fg.gone = false;
      const spots = FIGURE_SPOTS[f] ?? [];
      fg.spot = spots.slice().sort((a, b) => Math.hypot(b[0] - pb.x, b[1] - pb.z) - Math.hypot(a[0] - pb.x, a[1] - pb.z))[0] ?? null;
      fg.floor = f;
      fg.s.removeFromParent();
      if (fg.spot) { floors[f].group.add(fg.s); fg.s.position.set(fg.spot[0], 0, fg.spot[1]); }
    }
    let target = 0;
    if (win && fg.spot && fg.floor === f && !fg.gone) {
      // looking at it (facing within ~35°) or lighting it makes it go
      const dx = fg.spot[0] - pb.x, dz = fg.spot[1] - pb.z;
      const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - pb.yaw), Math.cos(Math.atan2(dx, dz) - pb.yaw)));
      if (ang < 0.6 && fg.mat.opacity > 0.3) fg.gone = true;
      else target = win.k < 0.85 ? 0.9 : 0;
    }
    const tau = fg.gone ? 90 : 500;
    fg.mat.opacity += (target - fg.mat.opacity) * (1 - Math.exp(-dt / tau));
    fg.s.visible = fg.mat.opacity > 0.01;
  }
  // R33 light failure: the room lights sag for a few seconds (applied only while drawing, so tweens are untouched)
  const ROOM_LIGHTS = () => [ambient, key, ...Object.values(lights)];
  function drawWithBlackout(now) {
    const dim = cam.floor === 'tower' ? 1 : blackout(lastState, now - stateAt);
    if (dim >= 1) { renderer.render(scene, camera); return; }
    const ls = ROOM_LIGHTS(), saved = ls.map((l) => l.intensity);
    ls.forEach((l) => { l.intensity *= dim; });
    renderer.render(scene, camera);
    ls.forEach((l, i) => { l.intensity = saved[i]; });
  }

  // ---- per-frame (driven by main's loop after world.step)
  function frame(dtMs, now) {
    const dt = Math.min(50, dtMs);
    if (intro.active) {
      // warning, intro shots and the title screen: the exterior / lobby / corridor sets
      fadeEl.style.opacity = intro.frame(dt).toFixed(3);
      for (const b of Object.values(badges)) b.style.opacity = '0';
      renderer.render(intro.scene, intro.camera);
      return;
    }
    for (const a of anims.slice()) {
      a.t += dt;
      if (a.t < 0) continue;
      const p = Math.min(1, a.t / a.dur);
      a.update(a.ease(p));
      if (p >= 1) { anims = anims.filter((x) => x !== a); a.done?.(); }
    }
    const still = !reducedNow();

    // actors from world bodies
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k], b = world.bodies[k];
      const jumped = !a.last || a.last.floor !== b.floor || Math.hypot(b.x - a.last.x, b.z - a.last.z) > 1.5;
      a.baseY = floorY(b.floor);
      a.group.position.set(b.x, a.baseY + a.dy, b.z);
      a.group.rotation.y = jumped || !still ? b.yaw : angleLerp(a.group.rotation.y, b.yaw, 1 - Math.exp(-dt / 70));
      a.group.visible = b.present && floors[b.floor].group.visible;
      let bob = 0;
      if (k === PLAYER && b.speed > 0.15 && still) { a.phase += b.speed * dt * 0.0026 * Math.PI; bob = Math.abs(Math.sin(a.phase)) * 0.07; }
      if (k === GHOST && still) bob = Math.sin(now / 1000 * 2.2) * 0.05 + 0.05;
      a.inner.position.y = a.hopY + bob;
      // R15.3 sneaking crouches you; R15.2 hiding takes you out of sight
      if (k === PLAYER && !anims.length) a.inner.scale.y = b.sneak && b.speed > 0.1 ? 0.86 : 1;
      // walking out through a doorway fades you out
      const hide = k === PLAYER && world.hidden ? 0 : 1;
      setOpacity(a, Math.min(hide, k === GHOST ? ghostFade.v : 1, b.z < -0.1 ? clamp(1 - (-0.1 - b.z) / 1.1, 0, 1) : 1));
      a.last = { x: b.x, z: b.z, floor: b.floor };
    }
    // candles and jack-o'-lanterns: a soft, slow flicker (never a flash); steady with reduced motion
    const fl = still ? 1 + 0.1 * Math.sin(now / 1000 * 6.3) + 0.06 * Math.sin(now / 1000 * 15.7 + 1) : 1;
    for (const f of [3, 2, 1]) {
      pumpLights[f].intensity = floors[f].group.visible ? PUMP * pump[f] * fl : 0;
      for (const p of hw.pumpkins[f]) p.faceMat.color.setScalar(Math.min(1, 0.3 + 0.7 * pump[f] * (0.92 + 0.08 * fl)));
    }
    hw.flames.forEach((m, i) => { m.visible = pump[2] > 0.4; m.scale.y = still ? 1 + 0.2 * Math.sin(now / 1000 * (7 + i)) : 1; });
    // a bat crosses each lit window every few seconds (hidden with reduced motion)
    hw.flyers.forEach((w, i) => {
      const c = (now + i * 4100) % 9000;
      const on = still && c < 1600 && floors[i === 0 ? 3 : 2].group.visible;
      w.bat.visible = on;
      if (on) { const t = c / 1600; w.bat.position.z = lerp(w.z0, w.z1, t); w.bat.position.y = 1.85 + Math.sin(t * Math.PI * 3) * 0.08; w.bat.scale.y = 0.7 + 0.3 * Math.abs(Math.sin(t * Math.PI * 8)); }
    });

    // the black cat: trots, sits with a slow tail sway, eyes brighter in the dark
    const kb = world.bodies.cat;
    const kj = !cat.last || cat.last.floor !== kb.floor || Math.hypot(kb.x - cat.last.x, kb.z - cat.last.z) > 1.5;
    cat.group.visible = kb.present && floors[kb.floor].group.visible;
    cat.group.position.set(kb.x, floorY(kb.floor), kb.z);
    cat.group.rotation.y = kj || !still ? kb.yaw : angleLerp(cat.group.rotation.y, kb.yaw, 1 - Math.exp(-dt / 90));
    const trot = kb.speed > 0.1 && still;
    if (trot) cat.phase += kb.speed * dt * 0.01;
    cat.inner.position.y = trot ? Math.abs(Math.sin(cat.phase * 2)) * 0.03 : 0;
    cat.body.rotation.x = trot ? 0 : -0.35; // sitting: haunches down
    cat.body.position.y = trot ? 0.1 : 0.06;
    cat.tail.rotation.z = still ? Math.sin(now / 1000 * (trot ? 6 : 1.4)) * 0.35 : 0;
    const darkRoom = lastCtx?.lights === 'OFF' && kb.floor === 2;
    cat.eyeMat.emissiveIntensity = darkRoom ? 1.8 : 0.6;
    cat.last = { x: kb.x, z: kb.z, floor: kb.floor };
    anomalies(dt, now, still);
    danceFloor(now, still);
    atmosphere(dt, now, still);
    // the manager's portrait watches you (R30.4)
    if (shownFloor === 1) {
      const pb = world.bodies[PLAYER];
      const lookX = clamp((pb.x - 3.0) * 0.012, -0.022, 0.022), lookY = clamp(-(pb.z - 2) * 0.004, -0.012, 0.006);
      for (const e of hw.pupils) { e.m.position.x = e.x0 + (still ? lookX : 0); e.m.position.y = 1.9125 + (still ? lookY : 0); }
      hw.mouth.scale.set(lastCtx?.signed ? 1.4 : 1, lastCtx?.signed ? 2 : 1, 1);
    }

    // the extra ghosts, drawn from their AI bodies
    for (const g of world.ghosts) {
      const m = spooks[g.def.type], b = g.body;
      m.group.visible = b.present && b.opacity > 0.01 && floors[g.floor].group.visible;
      if (!m.group.visible) continue;
      m.group.position.set(b.x, floorY(g.floor) + (g.def.type === 'floater' ? b.y : 0), b.z);
      m.group.rotation.y = !still ? b.yaw : angleLerp(m.group.rotation.y, b.yaw, 1 - Math.exp(-dt / 80));
      m.setOpacity(b.opacity);
      if (g.def.type === 'floater') {
        m.inner.rotation.z = b.flip ? Math.PI : 0;
        m.inner.position.y = still ? Math.sin(now / 1000 * 2.6) * 0.06 : 0;
        m.inner.scale.y = still ? 1 + Math.sin(now / 1000 * 5) * 0.04 : 1;
      }
      if (g.def.type === 'mimic') m.eyeMat.emissiveIntensity = b.eyes ? 1.8 : 0;
      if (g.def.type === 'watcher') m.inner.position.y = still && b.speed > 0.05 ? Math.abs(Math.sin(now / 1000 * 3)) * 0.03 : 0;
    }
    note.visible = shownFloor === 3 && world.visibleObjects(3).some((o) => o.id === 'falseNote');
    // R15.1 flashlight: a spot light and a soft cone on the floor in front of you
    const torch = world.flash, pb = world.bodies[PLAYER];
    const beamOn = torch.on && pb.present && !world.hidden && floors[pb.floor].group.visible;
    const ty = floorY(pb.floor), tx = Math.sin(pb.yaw), tz = Math.cos(pb.yaw);
    beam.light.intensity = beamOn ? 14 * Math.min(1, 0.35 + torch.charge) : 0;
    beam.light.position.set(pb.x, ty + 1.0, pb.z);
    beam.light.target.position.set(pb.x + tx * 3, ty, pb.z + tz * 3);
    beam.light.target.updateMatrixWorld();
    beam.decal.material.opacity = beamOn ? 0.45 * Math.min(1, 0.4 + torch.charge) : 0;
    beam.decal.position.set(pb.x + tx * 2.55, ty + 0.04, pb.z + tz * 2.55);
    beam.decal.rotation.z = pb.yaw + Math.PI;

    const gb = world.bodies[GHOST];
    ghostGlow.position.set(gb.x + 0.4, floorY(gb.floor) + 1.5, gb.z + 0.8);

    // focus marker: dashed outline under the object you can inspect
    const o = world.focus;
    if (o && o.floor === shownFloor) {
      const [x0, z0, x1, z1] = world.rectOf(o);
      mark.position.set((x0 + x1) / 2 + (x0 < 0.15 ? 0.12 : 0), floorY(o.floor) + 0.055, Math.max(0.12, (z0 + z1) / 2));
      mark.scale.set(Math.max(0.45, x1 - x0 + 0.2), Math.max(0.45, z1 - z0 + 0.2), 1);
      markMat.opacity = still ? 0.55 + 0.2 * Math.sin(now / 1000 * 3) : 0.7;
      mark.visible = true;
    } else {
      mark.visible = false;
    }

    // feet passing outside 313 while the door is locked: walk in, stop at your door, walk on
    const f3 = floors[3];
    const feetOn = lastCtx && !lastCtx.doorOpen && still && shownFloor === 3;
    let fx = null;
    if (feetOn) {
      const c = (now - feetStart) % 7000;
      if (c < 1500) fx = lerp(3.8, D3_CX, c / 1500);
      else if (c < 3300) fx = D3_CX;
      else if (c < 4800) fx = lerp(D3_CX, 6.4, (c - 3300) / 1500);
    }
    f3.feet.forEach((f, i) => {
      const x = fx === null ? null : fx + (i ? 0.17 : -0.17);
      f.visible = x !== null && x > D3.x0 + 0.1 && x < D3.x1 - 0.1;
      if (f.visible) f.position.x = x;
    });

    fadeEl.style.opacity = fade.v.toFixed(3);

    // camera angle (R32): ease to the chosen angle; the outro sways slowly over the whole tower
    const sway = still && (lastState === 'outro' || lastState === 'done');
    const want = sway ? ANGLES[1] + Math.sin(now / 6000) * 0.3 : orbit.target;
    if (Math.abs(want - orbit.az) > 1e-4) {
      orbit.az = !still ? want : orbit.az + (want - orbit.az) * (sway ? 1 : 1 - Math.exp(-dt / 150));
      if (Math.abs(want - orbit.az) < 0.002) orbit.az = want;
      placeCamera(orbit.az);
      computeBase();
      cam.snap = true;
    }
    // camera
    const goal = goalView();
    if (goal) {
      if (cam.dropFrom) { Object.assign(view, goal); view.t += cam.dropFrom; view.b += cam.dropFrom; cam.dropFrom = 0; }
      const k = cam.snap || !still ? 1 : 1 - Math.exp(-dt / config.camera.tau);
      view.l += (goal.l - view.l) * k; view.r += (goal.r - view.r) * k;
      view.t += (goal.t - view.t) * k; view.b += (goal.b - view.b) * k;
      cam.snap = false;
      applyView();
    }
    const head = (k) => project(actors[k].group.position.x, actors[k].group.position.y + actors[k].badgeY + actors[k].inner.position.y, actors[k].group.position.z);
    const heads = { [PLAYER]: head(PLAYER), [GHOST]: head(GHOST) };
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k], b = badges[k];
      if (badgeShown(k)) {
        const p = heads[k];
        const both = badgeShown(PLAYER) && badgeShown(GHOST);
        // side by side: the badge of whoever is further left on screen hangs to the left
        const leftMost = heads[k].x <= heads[k === PLAYER ? GHOST : PLAYER].x;
        const anchor = !both ? '-50%' : leftMost ? 'calc(-100% + 6px)' : '-6px';
        b.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(${anchor}, -100%)`;
        b.style.opacity = String(a.opacity);
      } else {
        b.style.opacity = '0';
      }
    }
    drawWithBlackout(now);
  }

  return {
    ok: true, update, resize, frame, pick, project, keyRects, focusAnchor,
    // R32: turn the view one step left (-1) or right (+1); returns false at the end of the range
    turn(dir) {
      const i = Math.max(0, Math.min(ANGLES.length - 1, orbit.idx + dir));
      if (i === orbit.idx) return false;
      orbit.idx = i;
      orbit.target = ANGLES[i];
      return true;
    },
    get viewIndex() { return orbit.idx; },
    get viewYaw() { return orbit.az; },
    // silent case-file changes (an inspection) reach the anomalies without a state change
    setCtx(ctx) { lastCtx = ctx; },
    // R8.5: CSS px per render pixel ('auto' or a number); takes effect at once
    setPixel(v) { config.render.pixel = v; size = { w: 0, h: 0, rw: 1, rh: 1 }; resize(); },
    debug: { camera, actors, floors, lights, view, cam, intro, spooks, beam, anomalies: an, figure, dust, get stateAt() { return stateAt; }, get dim() { return blackout(lastState, performance.now() - stateAt); }, get odd() { return odd; }, get shownFloor() { return shownFloor; } },
  };
}
