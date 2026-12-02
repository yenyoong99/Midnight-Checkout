import * as THREE from 'three';
import { T } from './timing.js';
import { PLAYER, GHOST, blocksActor } from './rules.js';

const C = { bg: 0x151319, wall: 0x382e3b, paper: 0xe8d6b2, cold: 0xa8dbe8, stamp: 0xa8443c };

// Room: x 0..7 (side wall at x=0, left on screen), z 0..7 (back wall at z=0, right on screen).
const DOOR = { x0: 4.3, x1: 5.9, h: 2.2 };
const DOOR_CX = (DOOR.x0 + DOOR.x1) / 2;
const START = {
  player: new THREE.Vector3(DOOR_CX, 0, 3.4),
  ghost: new THREE.Vector3(4.72, 0, 4.4),
};
const YAW_DOOR = Math.PI;       // facing -z, toward the door
const YAW_CAMERA = Math.PI / 4; // facing the camera so eyes read
const WALL_H = 3;

const lin = (t) => t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
const easeOut = (t) => 1 - (1 - t) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;
const angleLerp = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

function box(w, h, d, color, { x = 0, y = 0, z = 0, mat } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y + h / 2, z); // y is the bottom of the box
  return m;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Small hard-edged texture, tiled. One tile covers `tile` world units.
function pixTex(size, draw, repeatX = 1, repeatY = 1) {
  const t = canvasTexture(size, size, draw);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.needsUpdate = true;
  return t;
}

const px = (g, color, x, y, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };

function drawWallpaper(g) {
  px(g, '#3f3342', 0, 0, 16, 16);
  px(g, '#493b4d', 0, 0, 3, 16);
  px(g, '#493b4d', 8, 0, 3, 16);
  px(g, '#57445a', 5, 4); px(g, '#57445a', 4, 5); px(g, '#57445a', 6, 5); px(g, '#57445a', 5, 6);
  px(g, '#57445a', 13, 12); px(g, '#57445a', 12, 13); px(g, '#57445a', 14, 13); px(g, '#57445a', 13, 14);
}
function drawWood(g) {
  px(g, '#4d3a37', 0, 0, 16, 16);
  px(g, '#3a2a2a', 0, 0, 16, 1);       // seam row 1
  px(g, '#3a2a2a', 0, 8, 16, 1);       // seam row 2
  px(g, '#3a2a2a', 5, 1, 1, 7);        // end joint row 1
  px(g, '#3a2a2a', 12, 9, 1, 7);       // end joint row 2
  for (const [x, y] of [[2, 3], [9, 4], [14, 6], [3, 11], [8, 13], [11, 10]]) px(g, '#5a443f', x, y, 3, 1);
  for (const [x, y] of [[7, 2], [1, 6], [6, 12], [14, 14]]) px(g, '#42302e', x, y, 2, 1);
}
function drawWainscot(g) {
  px(g, '#4a3329', 0, 0, 16, 16);
  px(g, '#33211b', 0, 0, 1, 16);
  px(g, '#33211b', 8, 0, 1, 16);
  px(g, '#5a4034', 2, 2, 3, 12);
  px(g, '#5a4034', 10, 2, 3, 12);
  px(g, '#3d2a22', 3, 4, 1, 7);
  px(g, '#3d2a22', 11, 5, 1, 7);
}

const GLYPH = { 3: ['111', '001', '011', '001', '111'], 1: ['010', '110', '010', '010', '111'] };
function makePlateTexture() {
  const t = canvasTexture(16, 9, (g) => {
    px(g, '#7a5c1c', 0, 0, 16, 9);
    px(g, '#d3ab4e', 1, 1, 14, 7);
    px(g, '#e6c46c', 1, 1, 14, 1);
    let x0 = 2;
    for (const ch of '313') {
      GLYPH[ch].forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') px(g, '#2a1d08', x0 + x, 2 + y); }));
      x0 += 4;
    }
  });
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  return t;
}

function makeSpillTexture() {
  return canvasTexture(64, 64, (g, s) => {
    const img = g.createImageData(s, s);
    for (let j = 0; j < s; j++) {
      for (let i = 0; i < s; i++) {
        const u = i / (s - 1);
        const v = j / (s - 1);
        const edge = Math.min(1, Math.min(u, 1 - u) * 5);
        const a = Math.max(0, 1 - v) ** 1.4 * edge * edge;
        const k = (j * s + i) * 4;
        img.data[k] = 168; img.data[k + 1] = 219; img.data[k + 2] = 232;
        img.data[k + 3] = Math.round(a * 255);
      }
    }
    g.putImageData(img, 0, 0);
  });
}

function makeBlobTexture() {
  return canvasTexture(64, 64, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.25)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });
}

function makeActor(kind, blobTex) {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);
  const mats = [];
  const part = (w, h, d, color, pos, emissive = 0x000000) => {
    const mat = new THREE.MeshLambertMaterial({ color, emissive });
    mats.push(mat);
    const m = box(w, h, d, color, { ...pos, mat });
    inner.add(m);
    return m;
  };
  let badgeY;
  if (kind === PLAYER) {
    const pe = 0x8c6a26;
    part(0.22, 0.38, 0.24, 0xa06a2a, { x: -0.15, y: 0 }, pe);
    part(0.22, 0.38, 0.24, 0xa06a2a, { x: 0.15, y: 0 }, pe);
    part(0.62, 0.52, 0.38, 0xffc84f, { y: 0.36 }, pe);
    part(0.42, 0.42, 0.14, 0xd98f2a, { y: 0.4, z: -0.26 }, pe); // backpack, reads from behind
    part(0.5, 0.44, 0.44, 0xffd878, { y: 0.88 }, pe);
    part(0.54, 0.1, 0.48, 0xd98f2a, { y: 1.28 }, pe);           // cap
    part(0.08, 0.1, 0.04, 0x1b1517, { x: -0.12, y: 1.0, z: 0.23 });
    part(0.08, 0.1, 0.04, 0x1b1517, { x: 0.12, y: 1.0, z: 0.23 });
    badgeY = 1.62;
  } else {
    const ghostWhite = 0xe6e6ea;
    const em = 0x9a9aa2;
    part(0.26, 0.26, 0.5, ghostWhite, { x: -0.26, y: 0 }, em);
    part(0.26, 0.16, 0.5, ghostWhite, { x: 0, y: 0 }, em);
    part(0.26, 0.26, 0.5, ghostWhite, { x: 0.26, y: 0 }, em);
    part(0.78, 0.9, 0.52, ghostWhite, { y: 0.22 }, em);
    part(0.14, 0.7, 0.24, 0xd2d2d8, { x: -0.46, y: 0.4 }, em);
    part(0.14, 0.7, 0.24, 0xd2d2d8, { x: 0.46, y: 0.4 }, em);
    part(0.66, 0.66, 0.56, 0xf4f4f6, { y: 1.1 }, em);
    part(0.11, 0.17, 0.05, 0x050407, { x: -0.16, y: 1.38, z: 0.29 });
    part(0.11, 0.17, 0.05, 0x050407, { x: 0.16, y: 1.38, z: 0.29 });
    badgeY = 2.08;
  }
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(kind === PLAYER ? 1.0 : 1.35, kind === PLAYER ? 1.0 : 1.35),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.045;
  blob.renderOrder = 3;
  group.add(blob);
  const size = kind === PLAYER ? { hx: 0.35, hy: 1.4, hz: 0.35 } : { hx: 0.55, hy: 1.8, hz: 0.35 };
  return { kind, group, inner, mats, blob, badgeY, size, hop: 0, walking: false };
}

function setOpacity(actor, o) {
  for (const m of actor.mats) { m.transparent = o < 1; m.opacity = o; }
  actor.blob.material.opacity = o;
}

export function createScene({ container, getScale, getOverlays = () => [] }) {
  const stub = { ok: false, update() {}, resize() {}, keyRects: () => ({}) };
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' });
  } catch {
    return stub;
  }
  renderer.setClearColor(C.bg);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'A miniature hotel room with a door, a bed, a rug and a lamp');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 80);
  const target = new THREE.Vector3(3.5, 0.8, 3.0);
  camera.position.copy(target).add(new THREE.Vector3(1, 0.95, 1).normalize().multiplyScalar(30));
  camera.lookAt(target);
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

  // ---- lights
  scene.add(new THREE.AmbientLight(0x9a8bab, 1.3));
  const key = new THREE.DirectionalLight(0xd9c7e6, 1.0);
  key.position.set(-2, 8, 9);
  scene.add(key);
  const LAMP_BASE = 9;
  const COLD_MAX = 16;
  const GLOW_MAX = 4;
  const lampLight = new THREE.PointLight(0xffb060, LAMP_BASE, 9, 1.3);
  lampLight.position.set(3.1, 1.3, 4.4);
  scene.add(lampLight);
  const coldLight = new THREE.PointLight(C.cold, 0, 10, 1.2);
  coldLight.position.set(DOOR_CX, 1.5, 0.9);
  scene.add(coldLight);
  const ghostGlow = new THREE.PointLight(0xbfd6ff, 0, 5, 1.5); // faint rim so the silhouette reads
  ghostGlow.position.set(START.ghost.x + 0.4, 1.5, START.ghost.z + 0.8);
  scene.add(ghostGlow);

  const L = (c) => new THREE.MeshLambertMaterial({ color: c });
  const texMat = (draw, w, h, tile) => new THREE.MeshLambertMaterial({ map: pixTex(16, draw, w / tile, h / tile) });

  // ---- table base, floor
  scene.add(box(8.4, 0.3, 11.2, 0x201b24, { x: 3.5, y: -0.6, z: 2.5 }));
  scene.add(box(7, 0.3, 7, 0, { x: 3.5, y: -0.3, z: 3.5, mat: L(0x4d3a37) }));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), texMat(drawWood, 7, 7, 2));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(3.5, 0.003, 3.5);
  scene.add(floor);

  // ---- walls (solid blocks) with a doorway
  const wallMat = L(C.wall);
  const capMat = L(0x4c3f50);
  const trimMat = L(0x241d27);
  const railMat = L(0x2f211b);
  scene.add(box(0.25, WALL_H, 7, 0, { x: -0.125, z: 3.5, mat: wallMat }));
  scene.add(box(0.27, 0.07, 7.27, 0, { x: -0.125, y: WALL_H, z: 3.5, mat: capMat }));
  const backSeg = (x0, x1, y0, y1) => {
    const cx = (x0 + x1) / 2;
    scene.add(box(x1 - x0, y1 - y0, 0.25, 0, { x: cx, y: y0, z: -0.125, mat: wallMat }));
    scene.add(box(x1 - x0, 0.07, 0.27, 0, { x: cx, y: y1, z: -0.125, mat: capMat }));
  };
  backSeg(-0.25, DOOR.x0, 0, WALL_H);
  backSeg(DOOR.x1, 7, 0, WALL_H);
  backSeg(DOOR.x0, DOOR.x1, DOOR.h, WALL_H);

  // wallpaper above the wainscot, wood panels below. Planes sit 4 mm in front of the wall blocks.
  const RAIL = 0.9;
  const backPlane = (x0, x1, y0, y1, draw, tile) => {
    const w = x1 - x0, h = y1 - y0;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), texMat(draw, w, h, tile));
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.004);
    scene.add(m);
  };
  for (const [a, b] of [[0, DOOR.x0], [DOOR.x1, 7]]) {
    backPlane(a, b, RAIL, WALL_H, drawWallpaper, 1.5);
    backPlane(a, b, 0, RAIL, drawWainscot, 1);
    scene.add(box(b - a, 0.08, 0.09, 0, { x: (a + b) / 2, y: RAIL, z: 0.045, mat: railMat }));
    scene.add(box(b - a, 0.14, 0.06, 0, { x: (a + b) / 2, y: 0, z: 0.03, mat: trimMat }));
  }
  backPlane(DOOR.x0, DOOR.x1, DOOR.h, WALL_H, drawWallpaper, 1.5);
  const side = (y0, y1, draw, tile) => {
    const h = y1 - y0;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7, h), texMat(draw, 7, h, tile));
    m.rotation.y = Math.PI / 2;
    m.position.set(0.004, (y0 + y1) / 2, 3.5);
    scene.add(m);
  };
  side(RAIL, WALL_H, drawWallpaper, 1.5);
  side(0, RAIL, drawWainscot, 1);
  scene.add(box(0.09, 0.08, 7, 0, { x: 0.045, y: RAIL, z: 3.5, mat: railMat }));
  scene.add(box(0.06, 0.14, 7, 0, { x: 0.03, y: 0, z: 3.5, mat: trimMat }));

  // door frame
  scene.add(box(0.1, DOOR.h + 0.1, 0.32, 0, { x: DOOR.x0 - 0.05, z: -0.1, mat: trimMat }));
  scene.add(box(0.1, DOOR.h + 0.1, 0.32, 0, { x: DOOR.x1 + 0.05, z: -0.1, mat: trimMat }));
  scene.add(box(DOOR.x1 - DOOR.x0 + 0.2, 0.1, 0.32, 0, { x: DOOR_CX, y: DOOR.h, z: -0.1, mat: trimMat }));

  // room number plate on the wall next to the door
  const brass = new THREE.MeshLambertMaterial({ color: 0x8a6a22, emissive: 0x2a1c05 });
  scene.add(box(1.06, 0.64, 0.03, 0, { x: 6.45, y: 1.4, z: 0.03, mat: brass }));
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5625), new THREE.MeshBasicMaterial({ map: makePlateTexture(), color: 0xe0e0e0 }));
  plate.position.set(6.45, 1.4 + 0.32, 0.05);
  scene.add(plate);

  // window on the side wall (dim, so the door light stays the coldest thing)
  const winMat = new THREE.MeshBasicMaterial({ color: 0x34415f });
  scene.add(box(0.06, 1.1, 1.5, 0, { x: 0.05, y: 1.2, z: 5.4, mat: winMat }));
  scene.add(box(0.08, 1.1, 0.08, 0, { x: 0.07, y: 1.2, z: 5.4, mat: trimMat }));
  scene.add(box(0.08, 0.08, 1.5, 0, { x: 0.07, y: 1.71, z: 5.4, mat: trimMat }));
  scene.add(box(0.07, 0.2, 0.2, 0, { x: 0.07, y: 1.95, z: 5.85, mat: new THREE.MeshBasicMaterial({ color: 0x8e9bbb }) }));

  // ---- outside: porch
  const porchMat = new THREE.MeshBasicMaterial({ color: C.cold, transparent: true, opacity: 0, depthWrite: false });
  const porch = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.0), porchMat);
  porch.rotation.x = -Math.PI / 2;
  porch.position.set(DOOR_CX - 0.9, 0.02, -1.5);
  porch.renderOrder = 1;
  scene.add(porch);

  // ---- door leaf (hinge on the left jamb, swings into the room, away from the ghost)
  const hinge = new THREE.Group();
  hinge.position.set(DOOR.x0, 0, -0.12);
  const leaf = box(DOOR.x1 - DOOR.x0 - 0.04, DOOR.h - 0.02, 0.12, 0, { x: (DOOR.x1 - DOOR.x0) / 2, mat: L(0x6a4a3c) });
  hinge.add(leaf);
  const panelMat = L(0x573b30);
  for (const py of [0.2, 1.2]) {
    hinge.add(box(0.5, 0.8, 0.14, 0, { x: 0.45, y: py, mat: panelMat }));
    hinge.add(box(0.5, 0.8, 0.14, 0, { x: 1.1, y: py, mat: panelMat }));
  }
  hinge.add(box(0.1, 0.1, 0.2, 0, { x: 1.45, y: 1.0, mat: new THREE.MeshLambertMaterial({ color: 0xd2a64a, emissive: 0x3a2a08 }) }));
  scene.add(hinge);

  // ---- furniture
  scene.add(box(3.4, 0.02, 2.4, 0, { x: 3.1, z: 4.4, mat: L(0x5e3340) }), box(2.9, 0.025, 1.9, 0, { x: 3.1, z: 4.4, mat: L(0x7a4a4c) }));
  scene.add(box(1.7, 0.35, 2.5, 0, { x: 0.95, y: 0, z: 1.4, mat: L(0x5b4038) }));
  scene.add(box(1.6, 0.25, 2.3, 0, { x: 0.95, y: 0.35, z: 1.45, mat: L(0xb9a38a) }));
  scene.add(box(1.62, 0.12, 1.5, 0, { x: 0.95, y: 0.6, z: 1.95, mat: L(0x4f5d7a) }));
  scene.add(box(1.2, 0.14, 0.5, 0, { x: 0.95, y: 0.6, z: 0.5, mat: L(0xe4d9c6) }));
  scene.add(box(1.7, 0.8, 0.12, 0, { x: 0.95, y: 0, z: 0.2, mat: L(0x4a332d) }));
  const tableMat = L(0x6b4a3a);
  scene.add(box(1.1, 0.1, 0.8, 0, { x: 3.1, y: 0.4, z: 4.4, mat: tableMat }));
  for (const [dx, dz] of [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]]) scene.add(box(0.1, 0.4, 0.1, 0, { x: 3.1 + dx, z: 4.4 + dz, mat: tableMat }));
  scene.add(box(0.2, 0.12, 0.2, 0, { x: 3.1, y: 0.5, z: 4.4, mat: L(0x2a2024) }));
  scene.add(box(0.34, 0.3, 0.34, 0, { x: 3.1, y: 0.62, z: 4.4, mat: new THREE.MeshBasicMaterial({ color: 0xffd08a }) }));

  // ---- light spill on the floor
  const spillGeo = new THREE.BufferGeometry();
  spillGeo.setAttribute('position', new THREE.Float32BufferAttribute([DOOR.x0, 0, 0, DOOR.x1, 0, 0, DOOR.x1 + 1.3, 0, 4.8, DOOR.x0 - 1.3, 0, 4.8], 3));
  spillGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  spillGeo.setIndex([0, 2, 1, 0, 3, 2]);
  const spillMat = new THREE.MeshBasicMaterial({ map: makeSpillTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const spill = new THREE.Mesh(spillGeo, spillMat);
  spill.position.y = 0.035;
  spill.renderOrder = 2;
  scene.add(spill);

  // ---- barrier (shows only when the TENANT is stopped)
  const barrierMat = new THREE.MeshBasicMaterial({ color: 0xc23c32, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const barrier = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.x1 - DOOR.x0, DOOR.h), barrierMat);
  barrier.position.set(DOOR_CX, DOOR.h / 2, 0.02);
  barrier.renderOrder = 4;
  scene.add(barrier);

  // ---- actors
  const blobTex = makeBlobTexture();
  const actors = { [PLAYER]: makeActor(PLAYER, blobTex), [GHOST]: makeActor(GHOST, blobTex) };
  scene.add(actors[PLAYER].group, actors[GHOST].group);

  // ---- role badges (HTML, projected from each actor's head)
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
  function applyBadges(ctx) {
    lastCtx = ctx;
    for (const k of [PLAYER, GHOST]) {
      const role = ctx.tenant === k ? 'tenant' : 'landlord';
      badges[k].textContent = role.toUpperCase();
      badges[k].classList.toggle('tenant', role === 'tenant');
      badges[k].classList.toggle('landlord', role === 'landlord');
    }
  }
  const badgeShown = (k) => Boolean(lastCtx && lastCtx.clause2Visible && actors[k].group.visible && (k === PLAYER || lastCtx.ghostVisible));

  // ---- animation list
  let anims = [];
  const tween = ({ dur, delay = 0, ease = lin, update, done }) => {
    const s = getScale();
    anims.push({ t: -delay * s, dur: Math.max(1, dur * s), ease, update, done });
  };

  function resetAll() {
    anims = [];
    hinge.rotation.y = 0;
    coldLight.intensity = 0;
    ghostGlow.intensity = 0;
    lampLight.intensity = LAMP_BASE;
    spillMat.opacity = 0;
    porchMat.opacity = 0;
    barrierMat.opacity = 0;
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      a.group.position.copy(START[k]);
      a.group.rotation.y = k === PLAYER ? YAW_DOOR : YAW_CAMERA;
      a.group.scale.setScalar(1);
      a.group.visible = true;
      a.inner.position.y = 0;
      a.inner.scale.set(1, 1, 1);
      a.walking = false;
      setOpacity(a, 1);
    }
    actors[GHOST].group.visible = false;
    lastCtx = null;
  }

  function openDoor() {
    tween({ dur: T.doorSwing, ease: easeInOut, update: (p) => { hinge.rotation.y = -Math.PI / 2 * p; } });
    tween({
      dur: T.doorSwing + 500, ease: easeInOut,
      update: (p) => { coldLight.intensity = COLD_MAX * p; spillMat.opacity = 0.85 * p; porchMat.opacity = 0.75 * p; },
    });
  }

  function ghostAppears() {
    const g = actors[GHOST];
    const p = actors[PLAYER];
    g.group.visible = true;
    g.group.rotation.y = YAW_CAMERA;
    tween({
      dur: T.ghostPop, ease: easeOut,
      update: (t) => { setOpacity(g, t); g.group.position.y = (1 - t) * -0.35; g.inner.scale.set(1, 0.8 + 0.2 * t, 1); },
      done: () => { g.group.position.y = 0; },
    });
    tween({ dur: 700, ease: easeInOut, update: (t) => { ghostGlow.intensity = GLOW_MAX * t; } });
    const y0 = p.group.rotation.y;
    tween({
      dur: 300, ease: easeOut,
      update: (t) => { p.group.rotation.y = angleLerp(y0, YAW_CAMERA, t); p.inner.position.y = Math.sin(t * Math.PI) * 0.18; },
    });
    // lamp dips and recovers over ~0.9 s (no flash)
    tween({ dur: 900, update: (t) => { lampLight.intensity = LAMP_BASE * (1 - 0.35 * Math.sin(t * Math.PI)); } });
  }

  function turnTo(a, yaw, dur, delay = 0) {
    const y0 = a.group.rotation.y;
    tween({ delay, dur, ease: easeOut, update: (t) => { a.group.rotation.y = angleLerp(y0, yaw, t); } });
  }

  function walkTo(a, z1, dur, ease, delay = 0, done) {
    const z0 = a.group.position.z;
    a.walking = true;
    tween({
      delay, dur, ease,
      update: (t) => {
        a.group.position.z = lerp(z0, z1, t);
        a.inner.position.y = Math.abs(Math.sin(t * Math.abs(z1 - z0) * 2.6)) * 0.08;
      },
      done: () => { a.walking = false; a.inner.position.y = 0; done?.(); },
    });
  }

  // barrier pulse (ramps over the full duration, never a flash) plus a squash on the blocked actor
  function bounceFx(a, dur) {
    tween({
      dur, ease: easeOut,
      update: (t) => {
        const s = Math.sin(t * Math.PI);
        barrierMat.opacity = 0.8 * s;
        a.inner.scale.set(1 + 0.12 * s, 1 - 0.1 * s, 1);
      },
      done: () => { a.inner.scale.set(1, 1, 1); },
    });
  }

  function swapSigs(ctx) {
    for (const b of Object.values(badges)) { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      const x0 = a.group.position.x;
      const y0 = a.group.rotation.y;
      const lane = k === GHOST ? 4.72 : 5.5;
      tween({
        delay: 250, dur: T.swap - 250, ease: easeInOut,
        update: (t) => { a.group.rotation.y = angleLerp(y0, YAW_DOOR, t); a.group.position.x = lerp(x0, lane, t); },
      });
    }
  }

  // Optional try: the TENANT walks at the door. blocksActor() decides, not this file.
  function tryWalk(ctx) {
    const k = ctx.tenant;
    if (!blocksActor(ctx, k)) return;
    turnTo(actors[k], YAW_DOOR, 300);
    walkTo(actors[k], 0.62, T.tryWalk, easeInOut);
  }
  function tryBounce(ctx) {
    const k = ctx.blocked ?? ctx.tenant;
    const a = actors[k];
    bounceFx(a, T.tryBounce);
    walkTo(a, START[k].z, T.tryBounce, easeOut);
    turnTo(a, k === PLAYER ? YAW_CAMERA : YAW_CAMERA, T.tryBounce * 0.5, T.tryBounce * 0.5);
  }

  function escaping(ctx) {
    for (const k of [PLAYER, GHOST]) if (blocksActor(ctx, k)) walkTo(actors[k], 0.62, T.ghostWalk, easeInOut);
  }
  function bumped(ctx) {
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      if (blocksActor(ctx, k)) {
        bounceFx(a, T.bounce);
        walkTo(a, 2.0, T.bounce, easeOut);
      } else {
        const z0 = a.group.position.z;
        a.walking = true;
        tween({
          delay: T.playerDelay, dur: T.playerWalk, ease: lin,
          update: (t) => {
            a.group.position.z = lerp(z0, -1.9, t);
            a.inner.position.y = Math.abs(Math.sin(t * 5.2 * 2.6)) * 0.08;
            setOpacity(a, 1 - Math.min(1, Math.max(0, (a.group.position.z + 0.4) / -1.4)));
          },
          done: () => { a.walking = false; a.group.visible = false; },
        });
      }
    }
  }

  function update({ state, ctx, prev }) {
    if (state === 'locked') { resetAll(); applyBadges(ctx); return; }
    if (state === 'unlocking') openDoor();
    if (state === 'ghost' && prev === 'writing') ghostAppears();
    if (state === 'trying') tryWalk(ctx);
    if (state === 'tryBumped') tryBounce(ctx);
    if (state === 'swapping') swapSigs(ctx);
    if (state === 'escaping') escaping(ctx);
    if (state === 'bumped') bumped(ctx);
    applyBadges(ctx);
  }

  // ---- camera fit: whole room inside the area not covered by the lease panel or the top bar
  const view = { l: -5, r: 5, t: 5, b: -5 };
  let goal = null;
  let snap = true;
  let size = { w: 0, h: 0 };
  const tmp = new THREE.Vector3();

  const BOUNDS = [
    [0, 3.1, 0], [7, 3.1, 0], [0, 3.1, 7], [7, 0, 7], [0, 0, 7], [7, 0, 0],
    [DOOR.x0 - 1.8, 0, -2.6], [DOOR.x1, 0, -2.6], [DOOR_CX, 3.0, 4.4], [-0.4, -0.7, 8], [7.4, -0.7, 8], [-0.4, -0.7, -1], [7.4, -0.7, -1],
  ];
  function computeGoal() {
    const { w: W, h: H } = size;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y, z] of BOUNDS) {
      tmp.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      x0 = Math.min(x0, tmp.x); x1 = Math.max(x1, tmp.x); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y);
    }
    const pad = 0.3;
    x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
    const bw = x1 - x0, bh = y1 - y0;
    const rcx = (x0 + x1) / 2, rcy = (y0 + y1) / 2;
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
      const s = Math.max(bw / (c.w * 0.96), bh / (c.h * 0.96)); // world units per css pixel
      if (!best || s < best.s) best = { s, c };
    }
    if (!best) best = { s: Math.max(bw / W, bh / H), c: { x: 0, y: 0, w: W, h: H } };
    const { s, c } = best;
    const ccx = rcx - (c.x + c.w / 2 - W / 2) * s;
    const ccy = rcy + (c.y + c.h / 2 - H / 2) * s;
    goal = { l: ccx - (W / 2) * s, r: ccx + (W / 2) * s, t: ccy + (H / 2) * s, b: ccy - (H / 2) * s };
  }
  function applyView() {
    camera.left = view.l; camera.right = view.r; camera.top = view.t; camera.bottom = view.b;
    camera.updateProjectionMatrix();
  }

  function resize() {
    const r = container.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    if (w !== size.w || h !== size.h) {
      size = { w, h };
      const pix = Math.min(6, Math.max(2, Math.round(Math.max(w, h) / 430)));
      renderer.setPixelRatio(1);
      renderer.setSize(Math.max(1, Math.floor(w / pix)), Math.max(1, Math.floor(h / pix)), false);
      snap = true; // aspect changed, never ease across it
    }
    computeGoal();
  }
  new ResizeObserver(resize).observe(container);
  resize();
  resetAll();

  // ---- key objects in css pixels (door, actors), for visibility checks
  function projectBox(cx, cy0, cz, hx, hy, hz) {
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [cy0, cy0 + hy]) {
      tmp.set(cx + sx * hx, y, cz + sz * hz).project(camera);
      const X = (tmp.x * 0.5 + 0.5) * size.w;
      const Y = (-tmp.y * 0.5 + 0.5) * size.h;
      l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); b = Math.max(b, Y);
    }
    return { left: l, top: t, right: r, bottom: b };
  }
  function keyRects() {
    const out = { door: projectBox(DOOR_CX, 0, 0, (DOOR.x1 - DOOR.x0) / 2, DOOR.h, 0.05) };
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      if (!a.group.visible) continue;
      const p = a.group.position;
      out[k] = projectBox(p.x, 0, p.z, a.size.hx, a.size.hy, a.size.hz);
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
    const still = getScale() >= 0.1;
    if (still) {
      const g = actors[GHOST];
      if (!g.walking && g.group.visible) g.inner.position.y = Math.sin(now / 1000 * 2.2) * 0.05 + 0.05;
    }
    if (goal) {
      const k = snap || !still ? 1 : 1 - Math.exp(-dt / 120);
      view.l += (goal.l - view.l) * k; view.r += (goal.r - view.r) * k;
      view.t += (goal.t - view.t) * k; view.b += (goal.b - view.b) * k;
      if (Math.abs(goal.l - view.l) + Math.abs(goal.t - view.t) < 1e-4) { Object.assign(view, goal); snap = false; }
      applyView();
    }
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      const b = badges[k];
      if (badgeShown(k)) {
        tmp.set(a.group.position.x, a.badgeY + a.inner.position.y, a.group.position.z).project(camera);
        // With both actors shown, the Ghost's badge grows to the left and the Player's to the right.
        const both = badgeShown(PLAYER) && badgeShown(GHOST);
        const anchor = !both ? '-50%' : k === GHOST ? 'calc(-100% + 6px)' : '-6px';
        b.style.transform = `translate(${Math.round((tmp.x * 0.5 + 0.5) * size.w)}px, ${Math.round((-tmp.y * 0.5 + 0.5) * size.h)}px) translate(${anchor}, -100%)`;
        b.style.opacity = String(a.mats[0].opacity);
      } else {
        b.style.opacity = '0';
      }
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return { ok: true, update, resize, keyRects, debug: { camera, actors, renderer } };
}
