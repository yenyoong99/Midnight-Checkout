// R28 Halloween intro, drawn in code: full moon and bats, Hotel Midnight in fog, a car arrives, the guest goes in,
// the doors close, the bell rings by itself, the ledger writes Room 313, a knock in the 313 corridor.
// The machine owns the shot order and timing (intro* states); this module only draws the current shot.
import * as THREE from 'three';
import { box, L, canvasTexture, nearest, px, makeActor, makeBlobTexture } from './scene-build.js';
import { BAT, makePumpkin, HALLOWEEN } from './scene-halloween.js';
import { shotMs } from './machine.js';
import { PLAYER } from './rules.js';

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
const easeOut = (t) => 1 - (1 - t) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

const tex = (w, h, draw) => nearest(canvasTexture(w, h, draw));
const basic = (map, opts = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, ...opts });
function plane(w, h, mat) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); }

// ---- textures
const SKY = canvasTexture(4, 64, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#070a1c'); grad.addColorStop(0.55, '#141a3c'); grad.addColorStop(0.85, '#2a1d3d'); grad.addColorStop(1, '#3a2440');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
});
const STARS = tex(512, 192, (g) => {
  for (let i = 0; i < 170; i++) px(g, i % 7 ? '#9ea4c8' : '#fff4d6', (i * 211) % 512, (i * 37 + (i % 5) * 11) % 150);
});
const MOON = tex(24, 24, (g) => {
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const d = Math.hypot(x - 11.5, y - 11.5);
    if (d > 11.3) continue;
    const crater = [[8, 8, 2.6], [15, 13, 3.2], [10, 16, 1.8], [16, 6, 1.4]].some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r);
    px(g, crater ? '#d9cfa8' : d > 10 ? '#efe4bd' : '#fbf3d5', x, y);
  }
});
const HALO = canvasTexture(64, 64, (g, s) => {
  const grad = g.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,240,200,0.55)'); grad.addColorStop(0.35, 'rgba(255,214,150,0.18)'); grad.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = grad; g.fillRect(0, 0, s, s);
});
const FOG = canvasTexture(64, 16, (g, w, h) => {
  for (let i = 0; i < 22; i++) {
    const x = (i * 37) % w, y = 6 + ((i * 13) % 6), r = 5 + (i % 4) * 2;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(170,180,215,0.5)'); grad.addColorStop(1, 'rgba(170,180,215,0)');
    g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
});
FOG.wrapS = THREE.RepeatWrapping;
const BRICK = tex(16, 16, (g) => {
  px(g, '#2c2233', 0, 0, 16, 16);
  for (let y = 0; y < 16; y += 4) { px(g, '#1f1826', 0, y, 16, 1); for (let x = (y / 4) % 2 ? 4 : 0; x < 16; x += 8) px(g, '#1f1826', x, y, 1, 4); }
  px(g, '#352a3d', 2, 1, 2, 1); px(g, '#352a3d', 10, 9, 3, 1);
});
BRICK.wrapS = BRICK.wrapT = THREE.RepeatWrapping;
BRICK.repeat.set(6, 5);
function signTexture() {
  return tex(96, 16, (g) => {
    g.fillStyle = '#0b0910'; g.fillRect(0, 0, 96, 16);
    g.font = 'bold 11px "Courier New", monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ff8a3a';
    g.fillText('HOTEL MIDNIGHT', 48, 8.5);
  });
}
function clockTexture() {
  return tex(16, 16, (g) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 7.6) px(g, d > 6.4 ? '#2f211b' : '#e8d6b2', x, y); }
    px(g, '#28201e', 7, 3, 1, 5); // hour hand near 12
    px(g, '#28201e', 6, 3, 1, 5); px(g, '#a8443c', 6, 2); // minute hand at 59
  });
}
function doorPlate(text) {
  return tex(36, 14, (g) => {
    px(g, '#7a5c1c', 0, 0, 36, 14); px(g, '#d3ab4e', 1, 1, 34, 12);
    g.font = 'bold 12px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1d08'; g.fillText(text, 18, 7.5);
  });
}

// twisted tree from a fixed seed: a leaning trunk and crooked branches
function tree(seed, h = 6) {
  const g = new THREE.Group();
  const mat = L(0x120e16);
  let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const limb = (parent, len, thick, depth) => {
    const pivot = new THREE.Group();
    const m = box(thick, len, thick, 0, { mat });
    pivot.add(m);
    parent.add(pivot);
    if (depth <= 0) return pivot;
    for (let i = 0; i < 2 + (depth > 1 ? 1 : 0); i++) {
      const child = limb(pivot, len * (0.55 + rnd() * 0.2), thick * 0.62, depth - 1);
      child.position.y = len * (0.55 + rnd() * 0.4);
      child.rotation.z = (rnd() - 0.5) * 2.0;
      child.rotation.x = (rnd() - 0.5) * 0.9;
    }
    return pivot;
  };
  const trunk = limb(g, h * 0.45, 0.32, 3);
  trunk.rotation.z = (rnd() - 0.5) * 0.35;
  return g;
}

function makeCar() {
  const g = new THREE.Group();
  const paint = L(0x5a1f22), dark = L(0x121014), glass = new THREE.MeshBasicMaterial({ color: 0x2b3554 });
  g.add(box(2.8, 0.55, 1.25, 0, { y: 0.32, mat: paint }));
  g.add(box(1.5, 0.5, 1.15, 0, { x: -0.2, y: 0.87, mat: paint }));
  g.add(box(1.3, 0.36, 1.17, 0, { x: -0.2, y: 0.93, mat: glass }));
  for (const [x, z] of [[-0.9, 0.62], [0.9, 0.62], [-0.9, -0.62], [0.9, -0.62]]) g.add(box(0.5, 0.5, 0.12, 0, { x, y: 0.07, z, mat: dark }));
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff0c4 });
  for (const z of [0.42, -0.42]) g.add(box(0.06, 0.16, 0.24, 0, { x: 1.42, y: 0.45, z, mat: lampMat }));
  const tail = new THREE.MeshBasicMaterial({ color: HALLOWEEN.blood });
  for (const z of [0.45, -0.45]) g.add(box(0.05, 0.12, 0.18, 0, { x: -1.42, y: 0.5, z, mat: tail }));
  // headlight beam on the road
  const beam = plane(5, 1.6, basic(HALO, { color: 0xfff0c4, opacity: 0.5 }));
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(3.6, 0.03, 0);
  g.add(beam);
  const light = new THREE.PointLight(0xfff0c4, 6, 9, 1.4);
  light.position.set(2.4, 0.8, 0);
  g.add(light);
  return g;
}

export function createIntro({ getScale }) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x141a30, 22, 70);
  const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 200);
  const reduced = () => getScale() < 0.1;

  // ---- exterior (origin): sky, moon, bats, hotel, trees, fog, pumpkins, road
  const sky = plane(480, 220, new THREE.MeshBasicMaterial({ map: SKY, fog: false }));
  sky.position.set(-60, 60, -60);
  scene.add(sky);
  const stars = plane(480, 110, basic(STARS, { opacity: 0.9 }));
  stars.position.set(-60, 62, -59.5);
  scene.add(stars);
  const MOON_AT = v3(-31, 27, -45); // up and to the left, clear of the hotel's silhouette
  const halo = plane(32, 32, basic(HALO, { opacity: 0.9, blending: THREE.AdditiveBlending }));
  halo.position.copy(MOON_AT).add(v3(0, 0, -0.4));
  const moon = plane(11, 11, basic(MOON, { alphaTest: 0.5, transparent: false, depthWrite: true }));
  moon.position.copy(MOON_AT);
  scene.add(halo, moon);
  const bats = [0, 1, 2, 3, 4].map((i) => {
    const b = plane(1.4 - i * 0.12, 0.62 - i * 0.05, basic(BAT, { color: 0x07060a, alphaTest: 0.5, transparent: false, depthWrite: true }));
    b.userData = { speed: 4 + i * 0.7, phase: i * 5.3, y: MOON_AT.y - 2 + (i % 3) * 1.7 };
    b.position.z = MOON_AT.z + 2 + i;
    scene.add(b);
    return b;
  });

  scene.add(new THREE.AmbientLight(0x56608f, 0.9));
  const moonLight = new THREE.DirectionalLight(0xb9c6ff, 0.8);
  moonLight.position.copy(MOON_AT);
  scene.add(moonLight);

  const ground = plane(160, 80, new THREE.MeshLambertMaterial({ color: 0x151a24 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const road = plane(160, 3.2, new THREE.MeshLambertMaterial({ color: 0x0f1118 }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.01, 6.4);
  scene.add(road);
  const path = plane(2.2, 5, new THREE.MeshLambertMaterial({ color: 0x2a2630 }));
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.015, 2.4);
  scene.add(path);

  // hotel: three storeys, the top-right window is 313
  const hotel = new THREE.Group();
  const wallMat = new THREE.MeshLambertMaterial({ map: BRICK });
  hotel.add(box(13, 10.5, 7, 0, { y: 0, z: -3.5, mat: wallMat }));
  hotel.add(box(13.6, 0.4, 7.6, 0, { y: 10.5, z: -3.5, mat: L(0x1a1420) }));
  hotel.add(box(4.2, 2.4, 4, 0, { y: 10.9, z: -4, mat: wallMat }));
  const roof = box(4.8, 0.3, 4.6, 0, { y: 13.3, z: -4, mat: L(0x14101a) });
  hotel.add(roof);
  const lit = new THREE.MeshBasicMaterial({ color: 0xffb868 });
  const dim = new THREE.MeshBasicMaterial({ color: 0x1c2340 });
  const cold = new THREE.MeshBasicMaterial({ color: 0xa8dbe8 });
  const windows = [];
  for (const [row, y] of [[1, 1.7], [2, 4.6], [3, 7.6]]) {
    for (let c = 0; c < 6; c++) {
      const x = -5.2 + c * 2.08;
      if (row === 1 && (c === 2 || c === 3)) continue; // entrance
      const is313 = row === 3 && c === 4;
      const mat = is313 ? lit : row === 1 ? lit : (c * row) % 4 === 1 ? lit : dim;
      const w = box(1.1, 1.5, 0.08, 0, { x, y, z: 0.02, mat });
      hotel.add(w);
      hotel.add(box(1.3, 0.12, 0.2, 0, { x, y: y - 0.06, z: 0.06, mat: L(0x14101a) }));
      windows.push({ w, is313 });
    }
  }
  const signMat = new THREE.MeshBasicMaterial({ map: signTexture(), color: 0x000000 });
  const sign = plane(6, 1.0, signMat);
  sign.position.set(0, 3.55, 0.12);
  hotel.add(box(6.3, 1.2, 0.1, 0, { y: 2.95, z: 0.04, mat: L(0x0b0910) }), sign);
  const signGlow = new THREE.PointLight(0xff7a2e, 0, 8, 1.6);
  signGlow.position.set(0, 3.5, 1.4);
  hotel.add(signGlow);
  // entrance: canopy, steps, double doors and the warm lobby behind them
  hotel.add(box(3.6, 0.18, 1.6, 0, { y: 2.75, z: 0.8, mat: L(0x3a1418) }));
  hotel.add(box(3.4, 0.18, 1.2, 0, { y: 0, z: 0.6, mat: L(0x2a2630) }), box(3.0, 0.18, 0.8, 0, { y: 0.18, z: 0.4, mat: L(0x2a2630) }));
  const inside = plane(2.2, 2.4, new THREE.MeshBasicMaterial({ color: 0xffb868 }));
  inside.position.set(0, 1.56, -0.05);
  hotel.add(inside);
  const doorMat = L(0x3c2a22);
  const doors = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.set(side * 1.1, 0.36, 0.04);
    hinge.add(box(1.08, 2.4, 0.1, 0, { x: -side * 0.54, mat: doorMat }));
    hinge.add(box(0.5, 1.2, 0.12, 0, { x: -side * 0.54, y: 0.9, mat: new THREE.MeshBasicMaterial({ color: 0x5f8494 }) }));
    hotel.add(hinge);
    return { hinge, side };
  });
  const porch = new THREE.PointLight(0xffb060, 5, 7, 1.6);
  porch.position.set(0, 2.4, 1.6);
  hotel.add(porch);
  scene.add(hotel);

  const pumpkins = [];
  for (const [x, z, s] of [[-1.9, 0.9, 2.4], [1.9, 0.9, 2.4], [-1.4, 4.4, 1.8], [1.5, 3.4, 1.6]]) {
    const p = makePumpkin(s);
    p.group.position.set(x, 0, z);
    p.group.rotation.y = -x * 0.12;
    scene.add(p.group);
    pumpkins.push(p);
  }
  const pumpkinLight = new THREE.PointLight(0xff8a3a, 7, 8, 1.5);
  pumpkinLight.position.set(0, 0.8, 2.2);
  scene.add(pumpkinLight);
  for (const [seed, x, z, h, ry] of [[3, -9, 3, 7, 0.3], [11, 9.5, 2, 8, -0.6], [21, -14, -6, 9, 1.1], [37, 15, -8, 9, 2.2], [5, -9.5, 8.5, 5, 0.8]]) {
    const t = tree(seed, h);
    t.position.set(x, 0, z);
    t.rotation.y = ry;
    scene.add(t);
  }
  const fogs = [];
  for (let i = 0; i < 7; i++) {
    const f = plane(34, 3.2, basic(FOG, { opacity: 0.32 - i * 0.02, fog: false }));
    f.material.map = FOG.clone();
    f.material.map.needsUpdate = true;
    f.material.map.repeat.set(2, 1);
    f.position.set(0, 0.6 + (i % 3) * 0.45, 9 - i * 2.2);
    f.userData = { speed: 0.012 + (i % 3) * 0.006 };
    scene.add(f);
    fogs.push(f);
  }
  const car = makeCar();
  car.position.set(-20, 0, 6.6);
  scene.add(car);
  const guest = makeActor(PLAYER, makeBlobTexture());
  scene.add(guest.group);

  // ---- lobby desk close-up (x = 100)
  const LX = 100;
  const lobby = new THREE.Group();
  lobby.position.x = LX;
  const lfloor = plane(12, 10, new THREE.MeshLambertMaterial({ color: 0x3a3135 }));
  lfloor.rotation.x = -Math.PI / 2;
  lobby.add(lfloor);
  lobby.add(box(12, 4, 0.2, 0, { z: -1.2, mat: L(0x40262a) }));
  lobby.add(box(4.2, 1.0, 1.0, 0, { z: 0, mat: L(0x5a3a2c) }), box(4.4, 0.08, 1.2, 0, { y: 1.0, z: 0, mat: L(0x7a5340) }));
  const lclock = plane(0.8, 0.8, new THREE.MeshBasicMaterial({ map: clockTexture(), transparent: true, alphaTest: 0.5 }));
  lclock.position.set(-1.3, 2.05, -1.08);
  lobby.add(lclock);
  lobby.add(box(1.6, 0.9, 0.06, 0, { x: 1.3, y: 2.2, z: -1.08, mat: L(0x2e1b16) }));
  const brass = new THREE.MeshLambertMaterial({ color: 0xd2a64a, emissive: 0x3a2a08 });
  for (const x of [0.8, 1.1, 1.7, 2.0]) lobby.add(box(0.06, 0.2, 0.08, 0, { x, y: 2.4, z: -1.0, mat: brass })); // 313's hook (1.4) is empty
  const bell = new THREE.Group();
  bell.position.set(-1.0, 1.08, 0.15);
  bell.add(box(0.3, 0.05, 0.3, 0, { mat: L(0x6a4b22) }), box(0.22, 0.16, 0.22, 0, { y: 0.05, mat: brass }));
  lobby.add(bell);
  const ledgerCanvas = document.createElement('canvas');
  ledgerCanvas.width = 120; ledgerCanvas.height = 70;
  const ledgerTex = nearest(new THREE.CanvasTexture(ledgerCanvas));
  ledgerTex.colorSpace = THREE.SRGBColorSpace;
  const ledger = plane(1.6, 0.93, new THREE.MeshLambertMaterial({ map: ledgerTex }));
  ledger.rotation.x = -Math.PI / 2;
  ledger.position.set(0.35, 1.1, 0.1);
  lobby.add(ledger);
  const pen = box(0.04, 0.04, 0.34, 0, { mat: L(0x1c1719) });
  lobby.add(pen);
  const lp = makePumpkin(1.4);
  lp.group.position.set(1.7, 1.08, 0.05);
  lobby.add(lp.group);
  const lobbyLight = new THREE.PointLight(0xffbf70, 9, 9, 1.3);
  lobbyLight.position.set(0, 3, 2);
  lobby.add(lobbyLight);
  scene.add(lobby);
  const LINE = '313  Guest';
  let ledgerChars = -1;
  function drawLedger(n) {
    if (n === ledgerChars) return;
    ledgerChars = n;
    const g = ledgerCanvas.getContext('2d');
    g.fillStyle = '#e8d6b2'; g.fillRect(0, 0, 120, 70);
    g.fillStyle = '#c9b48d'; g.fillRect(59, 0, 2, 70);
    for (let y = 16; y < 70; y += 14) { g.fillStyle = '#b9a77f'; g.fillRect(2, y, 116, 1); }
    g.textBaseline = 'alphabetic';
    g.font = 'bold 9px monospace'; g.fillStyle = '#28201e'; g.fillText('GUEST LEDGER', 4, 11);
    g.fillStyle = '#7a6d5e'; g.fillText('212 Guest  Oct 30', 4, 28);
    g.font = 'bold 15px monospace'; g.fillStyle = '#1f3d52'; g.fillText(LINE.slice(0, n), 4, 46);
    if (n >= LINE.length) { g.font = 'bold 9px monospace'; g.fillText('Oct 31, 1987', 4, 60); }
    ledgerTex.needsUpdate = true;
  }
  drawLedger(0);

  // ---- 313 corridor (x = 200)
  const CX = 200;
  const corridor = new THREE.Group();
  corridor.position.x = CX;
  const carpet = plane(2.6, 16, new THREE.MeshLambertMaterial({ color: 0x4a1c22 }));
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.z = 2;
  corridor.add(carpet);
  for (const s of [-1, 1]) corridor.add(box(0.2, 3, 16, 0, { x: s * 1.4, z: 2, mat: L(0x2c2233) }));
  corridor.add(box(3, 0.2, 16, 0, { y: 3, z: 2, mat: L(0x120e16) }));
  corridor.add(box(3, 3, 0.2, 0, { z: -6, mat: L(0x2c2233) }));
  const cdoor = L(0x6a4a3c);
  corridor.add(box(1.2, 2.2, 0.1, 0, { z: -5.88, mat: cdoor }));
  const plate313 = plane(0.95, 0.37, new THREE.MeshBasicMaterial({ map: doorPlate('313') }));
  plate313.position.set(0.0, 2.45, -5.82);
  corridor.add(plate313);
  for (const [z, n] of [[2.5, '309'], [-1.5, '311']]) for (const s of [-1, 1]) {
    const d = box(0.1, 2.2, 1.1, 0, { x: s * 1.29, z, mat: cdoor });
    corridor.add(d);
    const pl = plane(0.42, 0.18, new THREE.MeshBasicMaterial({ map: doorPlate(s < 0 ? n : String(Number(n) - 1)) }));
    pl.rotation.y = -s * Math.PI / 2;
    pl.position.set(s * 1.27, 1.7, z + 0.75);
    corridor.add(pl);
  }
  const sconce = new THREE.PointLight(0xffb060, 2.2, 6, 1.6);
  sconce.position.set(-1.1, 2.2, 0);
  corridor.add(sconce);
  const strip = plane(1.1, 0.4, basic(HALO, { color: 0xa8dbe8, opacity: 0.6 }));
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(0, 0.02, -5.6);
  corridor.add(strip);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0 });
  const eyes = new THREE.Group();
  eyes.add(box(0.07, 0.11, 0.02, 0, { x: -0.09, mat: eyeMat }), box(0.07, 0.11, 0.02, 0, { x: 0.09, mat: eyeMat }));
  eyes.position.set(-0.46, 1.55, -5.8);
  corridor.add(eyes);
  scene.add(corridor);

  // ---- shot poses: p is progress through the shot (0..1); with reduced motion each shot is one still
  const STILL = { warning: 0, introMoon: 0.5, introHotel: 1, introArrive: 0.82, introLobby: 1, introCorridor: 0.65, introTitle: 0.5, title: 1 };
  const HOTEL_AT = v3(0, 5.2, 0);
  const look = v3();
  // tall screens: back the camera off along its view line so the subject still fits
  function place(pos, tgt) {
    const k = camera.aspect < 1.3 ? (1.3 / camera.aspect) ** 0.75 : 1;
    camera.position.copy(tgt).addScaledVector(pos.clone().sub(tgt), k);
    camera.lookAt(tgt);
  }
  function exterior(pose, p, time) {
    // camera: moon -> pan down to the hotel -> dolly towards the entrance
    const pos = v3(0, 2.4, 17), tgt = MOON_AT.clone();
    if (pose === 'hotel' || pose === 'arrive' || pose === 'menu') tgt.lerpVectors(MOON_AT, HOTEL_AT, pose === 'hotel' ? easeInOut(p) : 1);
    if (pose === 'hotel') pos.y = lerp(2.4, 3.0, easeInOut(p));
    if (pose === 'menu') { pos.set(0, 2.4, 21); tgt.set(-2, 8.5, 0); } // hotel low in the frame, sky for the title
    if (pose === 'arrive') {
      const k = easeInOut(p);
      pos.set(lerp(0, 1.2, k), lerp(3.0, 2.2, k), lerp(17, 10.5, k));
      tgt.lerpVectors(HOTEL_AT, v3(0, 2.4, 0), k);
    }
    if (pose === 'moon') tgt.x += p * 1.2;
    place(pos, tgt);
    // sign lights up during the reveal (a ramp, not a flash)
    const signOn = pose === 'moon' ? 0 : pose === 'hotel' ? seg(p, 0.45, 0.75) : 1;
    signMat.color.setScalar(signOn);
    signGlow.intensity = 6 * signOn;
    // car arrives, the guest walks in, the doors open then close behind
    const carP = pose === 'arrive' ? easeOut(seg(p, 0, 0.38)) : pose === 'menu' ? 1 : 0;
    car.position.x = lerp(-20, -2.6, carP);
    car.visible = pose === 'arrive' || pose === 'menu';
    const open = pose === 'arrive' ? seg(p, 0.6, 0.7) - seg(p, 0.88, 0.96) : 0;
    for (const d of doors) d.hinge.rotation.y = d.side * open * 1.35;
    inside.visible = open > 0.02;
    const walk = pose === 'arrive' ? seg(p, 0.44, 0.88) : 0;
    guest.group.visible = pose === 'arrive' && p > 0.42 && p < 0.9;
    const gx = lerp(-1.4, 0, easeInOut(Math.min(1, walk * 1.5))), gz = walk < 0.66 ? lerp(5.4, 1.1, walk / 0.66) : lerp(1.1, -0.4, (walk - 0.66) / 0.34);
    guest.group.position.set(gx, walk > 0.75 ? 0.36 : walk > 0.66 ? 0.18 : 0, gz);
    guest.group.rotation.y = Math.PI;
    guest.inner.position.y = reduced() ? 0 : Math.abs(Math.sin(time * 9)) * 0.06;
    // bats cross the moon; with reduced motion they hang still on it
    bats.forEach((b, i) => {
      const u = reduced() ? 0.45 + i * 0.05 : ((time * b.userData.speed + b.userData.phase) % 34) / 34;
      b.position.x = MOON_AT.x + 14 - u * 30;
      b.position.y = b.userData.y + Math.sin(u * 18 + i) * 0.5;
      b.scale.y = reduced() ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(time * (11 + i)));
    });
    const flick = reduced() ? 1 : 1 + 0.12 * Math.sin(time * 6.1) + 0.06 * Math.sin(time * 14.3);
    pumpkinLight.intensity = 7 * flick;
    for (const pk of pumpkins) pk.faceMat.color.setScalar(Math.min(1, 0.92 * flick));
    if (!reduced()) for (const f of fogs) f.material.map.offset.x = (time * f.userData.speed) % 1;
  }
  function lobbyShot(p, time) {
    const k = easeInOut(p);
    // wide on the empty desk and the clock (11:59), then down onto the ledger as it writes itself
    place(v3(LX + lerp(1.8, 0.5, k), lerp(2.4, 2.5, k), lerp(4.8, 1.6, k)), v3(LX + lerp(-0.2, 0.35, k), lerp(1.6, 1.05, k), lerp(-0.4, 0.1, k)));
    const ring = seg(p, 0.16, 0.26);
    bell.position.y = 1.08 + (reduced() ? 0 : Math.sin(ring * Math.PI * 3) * 0.05 * (1 - ring));
    const write = seg(p, 0.36, 0.84);
    const n = Math.round(write * LINE.length);
    drawLedger(n);
    pen.visible = write > 0 && write < 1;
    pen.position.set(LX + 0.35 - 0.6 + (n / LINE.length) * 0.7, 1.16 + (reduced() ? 0 : Math.abs(Math.sin(time * 20)) * 0.02), 0.08);
    pen.rotation.set(0.6, 0.4, 0);
    lp.faceMat.color.setScalar(reduced() ? 1 : 0.9 + 0.1 * Math.sin(time * 7));
  }
  function corridorShot(p, time) {
    const k = easeInOut(p);
    place(v3(CX, 1.55, lerp(9, 4.5, k)), v3(CX, 1.4, -6));
    eyeMat.opacity = seg(p, 0.42, 0.52) * (1 - seg(p, 0.8, 0.9));
    sconce.intensity = reduced() ? 2.2 : 2.2 + 0.3 * Math.sin(time * 5.3);
  }

  let mode = null, t = 0, time = 0;
  const FADE = 400;
  const fadeShots = { introMoon: [true, false], introArrive: [false, true], introLobby: [true, true], introCorridor: [true, true], introTitle: [true, false], title: [true, false] };
  return {
    scene, camera,
    get active() { return mode !== null; },
    get mode() { return mode; },
    setState(state) {
      const next = STILL[state] === undefined ? null : state;
      if (next !== mode) { mode = next; t = 0; ledgerChars = -1; }
    },
    resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); },
    // returns the black-fade opacity for this frame
    frame(dt) {
      if (!mode) return 0;
      t += dt;
      time += dt / 1000;
      const dur = mode in fadeShots && mode.startsWith('intro') ? shotMs(mode, getScale()) : Infinity;
      const p = reduced() ? STILL[mode] : Number.isFinite(dur) ? Math.min(1, t / dur) : 1;
      if (mode === 'introLobby') lobbyShot(p, time);
      else if (mode === 'introCorridor') corridorShot(p, time);
      else {
        const pose = { warning: 'moon', introMoon: 'moon', introHotel: 'hotel', introArrive: 'arrive', introTitle: 'moon', title: 'menu' }[mode];
        exterior(pose, p, time);
      }
      const [fin, fout] = fadeShots[mode] ?? [false, false];
      let fade = mode === 'warning' ? 0.55 : mode === 'introTitle' ? 0.6 : 0;
      if (fin) fade = Math.max(fade, 1 - Math.min(1, t / FADE));
      if (fout && Number.isFinite(dur)) fade = Math.max(fade, Math.min(1, (t - (dur - FADE)) / FADE));
      return Math.max(0, Math.min(1, fade));
    },
  };
}
