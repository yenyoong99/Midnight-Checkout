import * as THREE from 'three';
import { T } from './timing.js';
import { PLAYER, GHOST, blocksActor, ghostSees } from './rules.js';
import { buildHotel, makeActor, makeBlobTexture, box, L, floorY, D3, D3_CX, D2, DF, HOLE } from './scene-build.js';

const START3 = { [PLAYER]: [D3_CX, 3.4], [GHOST]: [4.72, 4.4] };
const LANE = { [PLAYER]: 5.5, [GHOST]: 4.6 };
const G2 = [1.8, 1.15];           // 213: ghost guards the door
const LAND2 = [HOLE.x, HOLE.z];   // 213: where the player lands
const OUTRO_GHOST = [4.6, 2.8];

const YAW_DOOR = Math.PI;
const YAW_CAMERA = Math.PI / 4;
const AMB = { 3: 1.3, 2: 0.95, 1: 1.2 };
const KEY = { 3: 1.0, 2: 0.7, 1: 0.9 };

const lin = (t) => t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t * t;
const lerp = (a, b, t) => a + (b - a) * t;
const angleLerp = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

function setOpacity(actor, o) {
  for (const m of actor.mats) { m.transparent = o < 1; m.opacity = o; }
  actor.blob.material.opacity = o;
}

export function createScene({ container, getScale, getOverlays = () => [] }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' });
  } catch {
    return { ok: false, update() {}, resize() {}, keyRects: () => ({}) };
  }
  renderer.setClearColor(0x151319);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'A miniature hotel: room 313, room 213 and the lobby');
  container.appendChild(renderer.domElement);
  const fadeEl = document.createElement('div');
  fadeEl.className = 'fade';
  container.appendChild(fadeEl);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 120);
  const target = new THREE.Vector3(3.5, 0.8, 3.0);
  camera.position.copy(target).add(new THREE.Vector3(1, 0.95, 1).normalize().multiplyScalar(40));
  camera.lookAt(target);
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

  const floors = buildHotel(scene);

  // ---- lights live at the root so their count never changes (no shader recompiles)
  const point = (color, x, y, z, dist, decay = 1.3) => { const l = new THREE.PointLight(color, 0, dist, decay); l.position.set(x, y, z); scene.add(l); return l; };
  const ambient = new THREE.AmbientLight(0x9a8bab, AMB[3]);
  const key = new THREE.DirectionalLight(0xd9c7e6, KEY[3]);
  key.position.set(-2, 8, 9);
  scene.add(ambient, key);
  const y2 = floorY(2), y1 = floorY(1);
  const lights = {
    lamp3: point(0xffb060, 3.1, 1.3, 4.4, 9),
    cold3: point(0xa8dbe8, D3_CX, 1.5, 0.9, 10, 1.2),
    lamp2: point(0xffb868, 6.2, y2 + 1.75, 5.6, 9),
    moon2: point(0x7f9fd6, 0.9, y2 + 2.0, 2.6, 7, 1.2),
    chand1: point(0xffbf70, 3.6, y1 + 2.3, 3.6, 10),
    cold1: point(0xa8dbe8, 5.2, y1 + 1.5, 0.9, 10, 1.2),
  };
  const ghostGlow = point(0xbfd6ff, 0, 0, 0, 5, 1.5);
  const BASE = { lamp3: 9, cold3: 16, lamp2: 7, moon2: 2.4, chand1: 10, cold1: 2.5 };
  const SHADE = { on3: new THREE.Color(0xffd08a), on2: new THREE.Color(0xffcf86), off: new THREE.Color(0x3a3028) };

  // ---- actors and debris
  const blobTex = makeBlobTexture();
  const actors = { [PLAYER]: makeActor(PLAYER, blobTex), [GHOST]: makeActor(GHOST, blobTex) };
  scene.add(actors[PLAYER].group, actors[GHOST].group);
  const debrisMat = L(0x4d3a37);
  const debris = [[-0.3, -0.3], [0.3, -0.25], [-0.25, 0.3], [0.3, 0.3]].map(([dx, dz]) => {
    const d = box(0.5, 0.04, 0.5, 0, { mat: debrisMat });
    d.userData.offset = [dx, dz];
    scene.add(d);
    return d;
  });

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
  let badgesOn = false;
  function applyBadges(ctx) {
    for (const k of [PLAYER, GHOST]) {
      const role = ctx.tenant === k ? 'tenant' : 'landlord';
      badges[k].textContent = role.toUpperCase();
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
  // ramp numeric properties: [object, target, key = 'intensity']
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
  // fade overlay for floor changes; skipped with reduced motion (no black blink)
  const fade = { v: 0 };
  function fadeTo(v, dur, delay = 0) {
    if (reducedNow()) { fade.v = 0; return; }
    ramp([[fade, v, 'v']], dur, delay, lin);
  }
  const eyes = (a, glow, body, dur, delay = 0) => {
    const pairs = [[a.eyeMat, glow, 'emissiveIntensity'], ...a.bodyMats.map((m) => [m, body, 'emissiveIntensity'])];
    ramp(pairs, dur, delay);
  };

  // ---- placement helpers
  let shownFloor = 3;
  function place(a, floor, [x, z], yaw) {
    a.baseY = floorY(floor);
    a.group.position.set(x, a.baseY, z);
    if (yaw !== undefined) a.group.rotation.y = yaw;
  }
  function walkPath(a, pts, dur, { delay = 0, ease = lin, face = true, bob = true, fadeOutZ = null, done } = {}) {
    const start = [a.group.position.x, a.group.position.z];
    const all = [start, ...pts];
    const lens = [];
    let total = 0;
    for (let i = 1; i < all.length; i++) { const l = Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]); lens.push(l); total += l; }
    if (total < 1e-6) { done?.(); return; }
    a.walking = true;
    tween({
      delay, dur, ease,
      update: (t) => {
        let d = t * total, i = 0;
        while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
        const k = lens[i] ? Math.min(1, d / lens[i]) : 1;
        const p0 = all[i], p1 = all[i + 1];
        a.group.position.x = lerp(p0[0], p1[0], k);
        a.group.position.z = lerp(p0[1], p1[1], k);
        if (face) a.group.rotation.y = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
        if (bob) a.inner.position.y = Math.abs(Math.sin(t * total * 2.6)) * 0.08;
        if (fadeOutZ !== null) setOpacity(a, 1 - Math.min(1, Math.max(0, (fadeOutZ - a.group.position.z) / 1.2)));
      },
      done: () => { a.walking = false; a.inner.position.y = 0; done?.(); },
    });
  }
  function turnTo(a, yaw, dur, delay = 0) {
    let y0 = null;
    tween({ delay, dur, ease: easeOut, update: (t) => { if (y0 === null) y0 = a.group.rotation.y; a.group.rotation.y = angleLerp(y0, yaw, t); } });
  }
  function hop(a, dur = 300) { tween({ dur, ease: easeOut, update: (t) => { a.inner.position.y = Math.sin(t * Math.PI) * 0.18; } }); }
  function squash(a, dur, amount = 0.12) {
    tween({ dur, ease: easeOut, update: (t) => { const s = Math.sin(t * Math.PI); a.inner.scale.set(1 + amount * s, 1 - amount * 0.8 * s, 1 + amount * s); }, done: () => a.inner.scale.set(1, 1, 1) });
  }
  function swing(hinge, to, dur, delay = 0, ease = easeInOut) { ramp([[hinge.rotation, to, 'y']], dur, delay, ease); }

  function showFloors(list) {
    for (const f of [3, 2, 1]) floors[f].group.visible = list.includes(f);
    floors[3].base.visible = list.length === 1;
    floors[2].base.visible = list.length === 1;
  }
  function lightsOnly(f) {
    for (const k of Object.keys(lights)) lights[k].intensity = 0;
    if (f === 3) lights.lamp3.intensity = BASE.lamp3;
    if (f === 2) { lights.lamp2.intensity = BASE.lamp2; lights.moon2.intensity = BASE.moon2; }
    if (f === 1) { lights.chand1.intensity = BASE.chand1; lights.cold1.intensity = BASE.cold1; }
    ambient.intensity = AMB[f];
    key.intensity = KEY[f];
  }
  function switchFloor(f) {
    shownFloor = f;
    showFloors([f]);
    lightsOnly(f);
    cameraTo(f, { from: 1.6, tau: 320 });
  }

  // ---- reset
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
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      place(a, 3, START3[k], k === PLAYER ? YAW_DOOR : YAW_CAMERA);
      a.group.visible = true;
      a.inner.position.y = 0;
      a.inner.scale.set(1, 1, 1);
      a.walking = false;
      setOpacity(a, 1);
      a.eyeMat.emissiveIntensity = 0;
      a.bodyMats.forEach((m) => { m.emissiveIntensity = 1; });
    }
    actors[GHOST].group.visible = false;
    feetStart = performance.now();
    shownFloor = 3;
    showFloors([3]);
    lightsOnly(3);
    cameraTo(3, { snap: true });
  }

  // ---- Room 313
  function openDoor3() {
    const f3 = floors[3];
    swing(f3.hinge, -Math.PI / 2, T.doorSwing);
    ramp([[lights.cold3, BASE.cold3], [f3.spillMat, 0.85, 'opacity'], [f3.porchMat, 0.75, 'opacity'], [f3.stripMat, 0, 'opacity']], T.doorSwing + 500);
  }
  function scareDark() {
    const g = actors[GHOST];
    place(g, 3, START3[GHOST], YAW_CAMERA);
    g.group.visible = true;
    setOpacity(g, 1);
    g.bodyMats.forEach((m) => { m.emissiveIntensity = 0.05; });
    ramp([[ambient, 0.2], [key, 0.08], [lights.lamp3, 0.8], [lights.cold3, 3]], 400);
    eyes(g, 1.6, 0.05, 300, 100);
  }
  function scareRecover() {
    const g = actors[GHOST], p = actors[PLAYER];
    ramp([[ambient, AMB[3]], [key, KEY[3]], [lights.lamp3, BASE.lamp3], [lights.cold3, BASE.cold3]], 600);
    eyes(g, 0, 1, 600);
    ghostGlow.position.set(START3[GHOST][0] + 0.4, 1.5, START3[GHOST][1] + 0.8);
    ramp([[ghostGlow, 4]], 600);
    turnTo(p, YAW_CAMERA, 300);
    hop(p);
  }
  function bounceFx(a, dur) {
    const bm = floors[3].barrierMat;
    tween({ dur, ease: easeOut, update: (t) => { bm.opacity = 0.8 * Math.sin(t * Math.PI); } });
    squash(a, dur);
  }
  function tryWalk(ctx) {
    const k = ctx.tenant;
    if (!blocksActor(ctx, k)) return;
    turnTo(actors[k], YAW_DOOR, 300);
    walkPath(actors[k], [[actors[k].group.position.x, 0.62]], T.tryWalk, { ease: easeInOut, face: false });
  }
  function tryBounce(ctx) {
    const k = ctx.blocked ?? ctx.tenant;
    const a = actors[k];
    bounceFx(a, T.tryBounce);
    walkPath(a, [START3[k]], T.tryBounce, { ease: easeOut, face: false });
    turnTo(a, YAW_CAMERA, T.tryBounce * 0.5, T.tryBounce * 0.5);
  }
  function swapSigs() {
    for (const b of Object.values(badges)) { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      let x0 = null, y0 = null;
      tween({
        delay: 250, dur: T.swap - 250, ease: easeInOut,
        update: (t) => {
          if (x0 === null) { x0 = a.group.position.x; y0 = a.group.rotation.y; }
          a.group.rotation.y = angleLerp(y0, YAW_DOOR, t);
          a.group.position.x = lerp(x0, LANE[k], t);
        },
      });
    }
  }
  function escaping(ctx) {
    for (const k of [PLAYER, GHOST]) if (blocksActor(ctx, k)) walkPath(actors[k], [[LANE[k], 0.62]], T.ghostWalk, { ease: easeInOut, face: false });
  }
  function bumped(ctx) {
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      if (blocksActor(ctx, k)) {
        bounceFx(a, T.bounce);
        walkPath(a, [[LANE[k], 2.8]], T.bounce, { ease: easeOut, face: false });
      } else {
        // the LANDLORD heads for the open door...
        walkPath(a, [[HOLE.x, HOLE.z]], T.bumpWalk, { delay: 200, face: false });
      }
    }
  }
  function revenge() {
    const p = actors[PLAYER];
    turnTo(p, YAW_CAMERA, 250, 150);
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
    tween({
      delay: 120, dur: T.drop, ease: easeIn,
      update: (t) => { p.group.position.y = p.baseY - 2.6 * t; p.inner.scale.set(1 - 0.1 * t, 1 + 0.15 * t, 1 - 0.1 * t); },
    });
    fadeTo(1, T.fadeOut, 700);
  }

  // ---- Room 213
  function landing() {
    const f2 = floors[2], p = actors[PLAYER], g = actors[GHOST];
    switchFloor(2);
    place(g, 2, G2, YAW_CAMERA);
    g.group.visible = true;
    setOpacity(g, 1);
    g.eyeMat.emissiveIntensity = 0;
    g.bodyMats.forEach((m) => { m.emissiveIntensity = 1; });
    ghostGlow.position.set(G2[0] + 0.5, floorY(2) + 1.5, G2[1] + 0.9);
    ghostGlow.intensity = 3;
    place(p, 2, LAND2, YAW_CAMERA);
    p.inner.scale.set(1, 1, 1);
    p.group.position.y = p.baseY + 3.4;
    f2.shade.color.copy(SHADE.on2);
    fadeTo(0, 450, 100);
    tween({ delay: 150, dur: 420, ease: easeIn, update: (t) => { p.group.position.y = p.baseY + 3.4 * (1 - t); }, done: () => squash(p, 260, 0.2) });
    debris.forEach((d, i) => {
      const [dx, dz] = d.userData.offset;
      const x = HOLE.x + dx * 2.4, z = HOLE.z + dz * 2.4;
      d.rotation.set(0, i * 0.7, 0);
      d.visible = i < 3;
      tween({ delay: 200 + 60 * i, dur: 420, ease: easeIn, update: (t) => { d.position.set(x, floorY(2) + 3.2 * (1 - t) + 0.004, z); } });
    });
  }
  function walking2(ctx) {
    const p = actors[PLAYER], g = actors[GHOST];
    walkPath(p, [[4.6, 1.5], [3.9, 1.35]], T.walk2);
    if (ghostSees(ctx)) {
      walkPath(g, [[3.0, 1.35]], T.walk2 * 0.55, { delay: T.walk2 * 0.4, ease: easeOut, bob: false });
      eyes(g, 1.4, 1, 300, T.walk2 * 0.4);
    }
  }
  function stopped2() {
    const p = actors[PLAYER], g = actors[GHOST];
    squash(p, T.stop2);
    walkPath(p, [LAND2], T.stop2, { ease: easeOut, face: false, bob: false });
    turnTo(p, YAW_CAMERA, 250, T.stop2 - 250);
    walkPath(g, [G2], T.stop2, { ease: easeInOut, bob: false });
    turnTo(g, YAW_CAMERA, 250, T.stop2 - 250);
    eyes(g, 0, 1, 400, T.stop2 - 400);
  }
  function sneaking(ctx) {
    const f2 = floors[2], p = actors[PLAYER], g = actors[GHOST];
    ramp([[lights.lamp2, 0], [ambient, 0.28], [key, 0.1], [ghostGlow, 0.5], [lights.moon2, 3.2]], T.lightsOff);
    shadeTo(f2.shade, SHADE.off, T.lightsOff);
    eyes(g, 1.7, 0.04, T.lightsOff);
    ramp(p.bodyMats.map((m) => [m, 0.55, 'emissiveIntensity']), T.lightsOff);
    if (!ghostSees(ctx)) {
      // blind, it drifts to where it last saw you; you slip along the back wall
      walkPath(g, [[3.0, 2.6], [5.0, 3.2]], 2200, { delay: 300, ease: easeInOut, bob: false });
      walkPath(p, [[4.4, 0.7], [D2.x0 + 0.8, 0.6]], 2400, { delay: 450 });
      swing(f2.hinge, -Math.PI / 2, 600, T.sneaking - 700);
      ramp([[f2.spillMat, 0.6, 'opacity'], [f2.porchMat, 0.5, 'opacity']], 600, T.sneaking - 700);
    }
  }
  function relit() {
    const f2 = floors[2], p = actors[PLAYER], g = actors[GHOST];
    walkPath(p, [[D2.x0 + 0.8, -1.4]], 700, { fadeOutZ: -0.1 });
    ramp([[lights.lamp2, BASE.lamp2], [ambient, AMB[2]], [key, KEY[2]], [lights.moon2, BASE.moon2], [ghostGlow, 3]], 400, 350);
    shadeTo(f2.shade, SHADE.on2, 400, 350);
    eyes(g, 0, 1, 400, 350);
    ramp(p.bodyMats.map((m) => [m, 1, 'emissiveIntensity']), 400, 350);
    walkPath(g, [[2.2, 1.0]], 450, { delay: 400, ease: easeIn, bob: false, done: () => turnTo(g, YAW_CAMERA, 300, 200) });
    swing(f2.hinge, 0, 180, 800, easeIn);
    ramp([[f2.spillMat, 0, 'opacity'], [f2.porchMat, 0, 'opacity']], 300, 800);
  }

  // ---- Lobby
  function arriveLobby() {
    const f1 = floors[1], p = actors[PLAYER];
    switchFloor(1);
    actors[GHOST].group.visible = false;
    ghostGlow.intensity = 0;
    for (const d of debris) d.visible = false;
    place(p, 1, [1.1, -0.4], 0);
    setOpacity(p, 1);
    p.bodyMats.forEach((m) => { m.emissiveIntensity = 1; });
    f1.stairHinge.rotation.y = -Math.PI / 2;
    fadeTo(0, 450, 50);
    walkPath(p, [[1.1, 1.0], [2.95, 2.6], [2.95, 4.0]], T.arrive - 250, { done: () => turnTo(p, -Math.PI / 2, 200) });
    swing(f1.stairHinge, 0, 300, 900);
  }
  function ringBell() {
    const b = floors[1].bell;
    tween({ dur: 400, update: (t) => { b.position.y = 1.06 + Math.sin(t * Math.PI) * 0.05; } });
  }
  function leaveLobby() {
    const f1 = floors[1], p = actors[PLAYER];
    swing(f1.hinge, -Math.PI / 2, 700);
    ramp([[lights.cold1, 14], [f1.spillMat, 0.85, 'opacity'], [f1.porchMat, 0.75, 'opacity']], 900);
    walkPath(p, [[5.2, 2.2], [5.2, -1.6]], 1700, { delay: 200, fadeOutZ: -0.2 });
  }
  function outro() {
    const g = actors[GHOST];
    showFloors([3, 2, 1]);
    // the ghost stays in 313 as its TENANT, eyes on you
    place(g, 3, OUTRO_GHOST, YAW_CAMERA);
    g.group.visible = true;
    setOpacity(g, 1);
    ghostGlow.position.set(OUTRO_GHOST[0] + 0.4, 1.5, OUTRO_GHOST[1] + 0.8);
    ramp([[lights.lamp3, 5], [lights.cold3, 10], [lights.lamp2, BASE.lamp2], [lights.moon2, BASE.moon2], [ghostGlow, 3], [ambient, 1.1]], 900);
    floors[2].shade.color.copy(SHADE.on2);
    eyes(g, 1.3, 0.6, 900, 400);
    cameraTo('tower', { tau: 520 });
  }

  function update({ state, ctx, prev }) {
    lastCtx = ctx;
    badgesOn = ['writing', 'ghost', 'trying', 'tryBumped', 'swapping', 'escaping', 'bumped'].includes(state);
    switch (state) {
      case 'locked': resetAll(); break;
      case 'unlocking': openDoor3(); break;
      case 'scare': scareDark(); break;
      case 'ghost': if (prev === 'scare') scareRecover(); break;
      case 'trying': tryWalk(ctx); break;
      case 'tryBumped': tryBounce(ctx); break;
      case 'swapping': swapSigs(); break;
      case 'escaping': escaping(ctx); break;
      case 'bumped': bumped(ctx); break;
      case 'revenge': revenge(); break;
      case 'falling': falling(); break;
      case 'landing': landing(); break;
      case 'walking': walking2(ctx); break;
      case 'stopped': stopped2(); break;
      case 'sneaking': sneaking(ctx); break;
      case 'relit': relit(); break;
      case 'descending': fadeTo(1, 400); break;
      case 'lobby': arriveLobby(); break;
      case 'signing': ringBell(); break;
      case 'leaving': leaveLobby(); break;
      case 'outro': outro(); break;
      default: break;
    }
    applyBadges(ctx);
  }

  // ---- camera fit into the area not covered by the lease panel or the top bar
  const view = { l: -5, r: 5, t: 5, b: -5 };
  let goal = null;
  let camFloor = 3;
  let tau = 120;
  let snap = true;
  let size = { w: 0, h: 0 };
  const tmp = new THREE.Vector3();
  const ROOM_PTS = [
    [0, 3.1, 0], [7, 3.1, 0], [0, 3.1, 7], [7, 0, 7], [0, 0, 7], [7, 0, 0],
    [D3.x0 - 1.8, 0, -2.6], [D3.x1, 0, -2.6], [D3_CX, 3.0, 4.4], [-0.4, -0.7, 8], [7.4, -0.7, 8], [-0.4, -0.7, -1], [7.4, -0.7, -1],
  ];
  function boundsPts() {
    if (camFloor === 'tower') return [...ROOM_PTS.filter((p) => p[1] > 0).map(([x, y, z]) => [x, y, z]), ...ROOM_PTS.map(([x, y, z]) => [x, y + floorY(1), z])];
    return ROOM_PTS.map(([x, y, z]) => [x, y + floorY(camFloor), z]);
  }
  function computeGoal() {
    const { w: W, h: H } = size;
    let x0 = Infinity, x1 = -Infinity, ya = Infinity, yb = -Infinity;
    for (const [x, y, z] of boundsPts()) {
      tmp.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      x0 = Math.min(x0, tmp.x); x1 = Math.max(x1, tmp.x); ya = Math.min(ya, tmp.y); yb = Math.max(yb, tmp.y);
    }
    const pad = 0.3;
    x0 -= pad; x1 += pad; ya -= pad; yb += pad;
    const bw = x1 - x0, bh = yb - ya, rcx = (x0 + x1) / 2, rcy = (ya + yb) / 2;
    const TOP = 44, GAP = 12, BOT = 8;
    const cands = [];
    const overlays = getOverlays().filter((o) => o.right > o.left && o.bottom > o.top);
    if (!overlays.length) cands.push({ x: 0, y: TOP, w: W, h: H - TOP - BOT });
    for (const o of overlays) {
      cands.push({ x: 0, y: TOP, w: W, h: o.top - GAP - TOP });
      cands.push({ x: o.right + GAP, y: TOP, w: W - o.right - GAP, h: H - TOP - BOT });
    }
    let best = null;
    for (const c of cands) {
      if (c.w < 80 || c.h < 80) continue;
      const s = Math.max(bw / (c.w * 0.96), bh / (c.h * 0.96));
      if (!best || s < best.s) best = { s, c };
    }
    if (!best) best = { s: Math.max(bw / W, bh / H), c: { x: 0, y: 0, w: W, h: H } };
    const { s, c } = best;
    const ccx = rcx - (c.x + c.w / 2 - W / 2) * s;
    const ccy = rcy + (c.y + c.h / 2 - H / 2) * s;
    goal = { l: ccx - (W / 2) * s, r: ccx + (W / 2) * s, t: ccy + (H / 2) * s, b: ccy - (H / 2) * s };
  }
  function cameraTo(f, { snap: sn = false, from = 0, tau: tt = 120 } = {}) {
    camFloor = f;
    tau = tt;
    computeGoal();
    if (sn || reducedNow()) { Object.assign(view, goal); snap = true; return; }
    if (from) { Object.assign(view, goal); view.t += from; view.b += from; }
  }
  const applyView = () => {
    camera.left = view.l; camera.right = view.r; camera.top = view.t; camera.bottom = view.b;
    camera.updateProjectionMatrix();
  };
  function resize() {
    const r = container.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w !== size.w || h !== size.h) {
      size = { w, h };
      const pix = Math.min(6, Math.max(2, Math.round(Math.max(w, h) / 430)));
      renderer.setPixelRatio(1);
      renderer.setSize(Math.max(1, Math.floor(w / pix)), Math.max(1, Math.floor(h / pix)), false);
      snap = true;
    }
    computeGoal();
  }
  new ResizeObserver(resize).observe(container);
  resize();
  let feetStart = performance.now();
  resetAll();

  // ---- key objects in css pixels, for visibility checks
  function projectBox(cx, cy0, cz, hx, hy, hz) {
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [cy0, cy0 + hy]) {
      tmp.set(cx + sx * hx, y, cz + sz * hz).project(camera);
      const X = (tmp.x * 0.5 + 0.5) * size.w, Y = (-tmp.y * 0.5 + 0.5) * size.h;
      l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); b = Math.max(b, Y);
    }
    return { left: l, top: t, right: r, bottom: b };
  }
  function keyRects() {
    const d = { 3: D3, 2: D2, 1: DF }[shownFloor];
    const out = { door: projectBox((d.x0 + d.x1) / 2, floorY(shownFloor), 0, (d.x1 - d.x0) / 2, d.h, 0.05) };
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      const onFloor = Math.abs(a.baseY - floorY(shownFloor)) < 0.01;
      if (!a.group.visible || !onFloor || a.mats[1].opacity < 0.5 || a.group.position.y < a.baseY - 0.3) continue;
      const p = a.group.position;
      out[k] = projectBox(p.x, a.baseY, p.z, a.size.hx, a.size.hy, a.size.hz);
    }
    return out;
  }

  // ---- loop
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    for (const a of anims.slice()) {
      a.t += dt;
      if (a.t < 0) continue;
      const p = Math.min(1, a.t / a.dur);
      a.update(a.ease(p));
      if (p >= 1) { anims = anims.filter((x) => x !== a); a.done?.(); }
    }
    const still = !reducedNow();
    const g = actors[GHOST];
    if (still && g.group.visible && !g.walking) g.inner.position.y = Math.sin(now / 1000 * 2.2) * 0.05 + 0.05;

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

    if (goal) {
      const k = snap || !still ? 1 : 1 - Math.exp(-dt / tau);
      view.l += (goal.l - view.l) * k; view.r += (goal.r - view.r) * k;
      view.t += (goal.t - view.t) * k; view.b += (goal.b - view.b) * k;
      if (Math.abs(goal.l - view.l) + Math.abs(goal.t - view.t) < 1e-4) { Object.assign(view, goal); snap = false; }
      applyView();
    }
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k], b = badges[k];
      if (badgeShown(k)) {
        tmp.set(a.group.position.x, a.group.position.y + a.badgeY + a.inner.position.y, a.group.position.z).project(camera);
        const both = badgeShown(PLAYER) && badgeShown(GHOST);
        const anchor = !both ? '-50%' : k === GHOST ? 'calc(-100% + 6px)' : '-6px';
        b.style.transform = `translate(${Math.round((tmp.x * 0.5 + 0.5) * size.w)}px, ${Math.round((-tmp.y * 0.5 + 0.5) * size.h)}px) translate(${anchor}, -100%)`;
        b.style.opacity = String(a.mats[1].opacity);
      } else {
        b.style.opacity = '0';
      }
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return { ok: true, update, resize, keyRects, debug: { camera, actors, floors, lights, get shownFloor() { return shownFloor; } } };
}
