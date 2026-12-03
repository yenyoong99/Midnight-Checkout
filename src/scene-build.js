// Geometry and textures for Hotel Midnight. Everything is boxes, planes and canvas-drawn pixel textures.
import * as THREE from 'three';
import { PLAYER } from './rules.js';

import { WALL_H, floorY, D3, D3_CX, HOLE, D2, DS, DF, DB4, DANCE, tileName, LADDER0, HATCH1 } from './world/layout.js';

export { WALL_H, FH, floorY, D3, D3_CX, HOLE, D2, DS, DF, DB4, LADDER0 } from './world/layout.js';
export const RAIL = 0.9;

const COLD = 0xa8dbe8;
export const L = (c) => new THREE.MeshLambertMaterial({ color: c });

export function box(w, h, d, color, { x = 0, y = 0, z = 0, mat } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y + h / 2, z); // y is the bottom of the box
  return m;
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const nearest = (t) => { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t; };
function pixTex(size, draw, rx = 1, ry = 1) {
  const t = nearest(canvasTexture(size, size, draw));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}
const texMat = (draw, w, h, tile) => new THREE.MeshLambertMaterial({ map: pixTex(16, draw, w / tile, h / tile) });
export const px = (g, color, x, y, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };

// ---- textures
const wallpaper = (base, stripe, motif) => (g) => {
  px(g, base, 0, 0, 16, 16);
  px(g, stripe, 0, 0, 3, 16);
  px(g, stripe, 8, 0, 3, 16);
  for (const [cx, cy] of [[5, 5], [13, 13]]) { px(g, motif, cx, cy - 1); px(g, motif, cx - 1, cy); px(g, motif, cx + 1, cy); px(g, motif, cx, cy + 1); }
};
function drawWood(g) {
  px(g, '#4d3a37', 0, 0, 16, 16);
  px(g, '#3a2a2a', 0, 0, 16, 1); px(g, '#3a2a2a', 0, 8, 16, 1);
  px(g, '#3a2a2a', 5, 1, 1, 7); px(g, '#3a2a2a', 12, 9, 1, 7);
  for (const [x, y] of [[2, 3], [9, 4], [14, 6], [3, 11], [8, 13], [11, 10]]) px(g, '#5a443f', x, y, 3, 1);
  for (const [x, y] of [[7, 2], [1, 6], [6, 12], [14, 14]]) px(g, '#42302e', x, y, 2, 1);
}
const panels = (base, edge, raised, groove) => (g) => {
  px(g, base, 0, 0, 16, 16);
  px(g, edge, 0, 0, 1, 16); px(g, edge, 8, 0, 1, 16);
  px(g, raised, 2, 2, 3, 12); px(g, raised, 10, 2, 3, 12);
  px(g, groove, 3, 4, 1, 7); px(g, groove, 11, 5, 1, 7);
};
const tiles = (base, grout, shine) => (g) => {
  px(g, base, 0, 0, 16, 16);
  px(g, grout, 0, 0, 16, 1); px(g, grout, 0, 8, 16, 1);
  px(g, grout, 0, 0, 1, 16); px(g, grout, 8, 0, 1, 16);
  px(g, shine, 2, 2, 2, 1); px(g, shine, 10, 10, 2, 1);
};
function drawChecker(g) {
  px(g, '#b7a98a', 0, 0, 16, 16);
  px(g, '#2b2427', 0, 0, 8, 8); px(g, '#2b2427', 8, 8, 8, 8);
  px(g, '#a29476', 9, 1, 5, 1); px(g, '#a29476', 1, 10, 5, 1);
  px(g, '#3a3135', 2, 2, 1, 1); px(g, '#3a3135', 12, 12, 1, 1);
}

const GLYPH = {
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '011', '001', '111'],
};
function makePlateTexture(text) {
  return nearest(canvasTexture(16, 9, (g) => {
    px(g, '#7a5c1c', 0, 0, 16, 9);
    px(g, '#d3ab4e', 1, 1, 14, 7);
    px(g, '#e6c46c', 1, 1, 14, 1);
    let x0 = 2;
    for (const ch of text) {
      GLYPH[ch].forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') px(g, '#2a1d08', x0 + x, 2 + y); }));
      x0 += 4;
    }
  }));
}
function makeSpillTexture([r, gg, b]) {
  return canvasTexture(64, 64, (g, s) => {
    const img = g.createImageData(s, s);
    for (let j = 0; j < s; j++) {
      for (let i = 0; i < s; i++) {
        const u = i / (s - 1), v = j / (s - 1);
        const edge = Math.min(1, Math.min(u, 1 - u) * 5);
        const a = Math.max(0, 1 - v) ** 1.4 * edge * edge;
        const k = (j * s + i) * 4;
        img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = Math.round(a * 255);
      }
    }
    g.putImageData(img, 0, 0);
  });
}
export function makeBlobTexture() {
  return canvasTexture(64, 64, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.25)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });
}
function makeHoleTexture() {
  return nearest(canvasTexture(16, 16, (g) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const r = Math.hypot((x - 7.5) / 8, (y - 7.5) / 8) + ((x * 7 + y * 13) % 5) * 0.05;
      if (r < 0.98) px(g, r < 0.72 ? '#010102' : '#0d0a0d', x, y);
    }
  }));
}
function makeCrackTexture() {
  return nearest(canvasTexture(32, 32, (g) => {
    const lines = [[16, 16, 2, 5], [16, 16, 30, 7], [16, 16, 27, 29], [16, 16, 5, 27], [16, 16, 18, 1], [16, 16, 31, 19]];
    g.fillStyle = '#0a0809';
    for (const [x0, y0, x1, y1] of lines) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= n; i++) {
        g.fillRect(Math.round(x0 + (x1 - x0) * i / n + Math.sin(i * 1.7) * 0.8), Math.round(y0 + (y1 - y0) * i / n + Math.cos(i * 1.3) * 0.8), 1, 1);
      }
    }
    g.fillRect(14, 14, 4, 4);
  }));
}
// dashed pixel outline used to mark the object you can inspect
export function makeFocusTexture() {
  return nearest(canvasTexture(16, 16, (g) => {
    for (let i = 0; i < 16; i++) {
      if (i % 4 === 3) continue;
      px(g, '#a8dbe8', i, 0); px(g, '#a8dbe8', i, 15); px(g, '#a8dbe8', 0, i); px(g, '#a8dbe8', 15, i);
    }
  }));
}
function makeClockTexture() {
  return nearest(canvasTexture(12, 12, (g) => {
    px(g, '#2f211b', 0, 0, 12, 12);
    px(g, '#e8d6b2', 1, 1, 10, 10);
    for (const [x, y] of [[5, 1], [10, 5], [5, 10], [1, 5]]) px(g, '#28201e', x, y, 2, 1);
    px(g, '#28201e', 5, 2, 1, 4); // hour hand at 12
    px(g, '#28201e', 6, 2, 1, 4); // minute hand just past 12
    // the red second hand is a separate mesh (scene-halloween.js), so it can tick backwards (R18.4)
  }));
}
function makeStripTexture() {
  return canvasTexture(4, 16, (g) => {
    for (let y = 0; y < 16; y++) { g.fillStyle = `rgba(168,219,232,${(1 - y / 15) ** 1.6})`; g.fillRect(0, y, 4, 1); }
  });
}

// ---- actors
export function makeActor(kind, blobTex) {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);
  const mats = [];
  const bodyMats = [];
  const eyeMat = new THREE.MeshLambertMaterial({ color: 0x050407, emissive: 0xdfe8ff, emissiveIntensity: 0 });
  mats.push(eyeMat);
  const part = (w, h, d, color, pos, emissive = 0x000000) => {
    const mat = new THREE.MeshLambertMaterial({ color, emissive });
    mats.push(mat);
    if (emissive) bodyMats.push(mat);
    inner.add(box(w, h, d, color, { ...pos, mat }));
  };
  const eye = (w, h, pos) => inner.add(box(w, h, 0.05, 0, { ...pos, mat: eyeMat }));
  let badgeY;
  if (kind === PLAYER) {
    const pe = 0x8c6a26;
    part(0.22, 0.38, 0.24, 0xa06a2a, { x: -0.15, y: 0 }, pe);
    part(0.22, 0.38, 0.24, 0xa06a2a, { x: 0.15, y: 0 }, pe);
    part(0.62, 0.52, 0.38, 0xffc84f, { y: 0.36 }, pe);
    part(0.42, 0.42, 0.14, 0xd98f2a, { y: 0.4, z: -0.26 }, pe);
    part(0.5, 0.44, 0.44, 0xffd878, { y: 0.88 }, pe);
    part(0.54, 0.1, 0.48, 0xd98f2a, { y: 1.28 }, pe);
    eye(0.08, 0.1, { x: -0.12, y: 1.0, z: 0.23 });
    eye(0.08, 0.1, { x: 0.12, y: 1.0, z: 0.23 });
    badgeY = 1.62;
  } else {
    const w = 0xe6e6ea, em = 0x9a9aa2;
    part(0.26, 0.26, 0.5, w, { x: -0.26, y: 0 }, em);
    part(0.26, 0.16, 0.5, w, { x: 0, y: 0 }, em);
    part(0.26, 0.26, 0.5, w, { x: 0.26, y: 0 }, em);
    part(0.78, 0.9, 0.52, w, { y: 0.22 }, em);
    part(0.14, 0.7, 0.24, 0xd2d2d8, { x: -0.46, y: 0.4 }, em);
    part(0.14, 0.7, 0.24, 0xd2d2d8, { x: 0.46, y: 0.4 }, em);
    part(0.66, 0.66, 0.56, 0xf4f4f6, { y: 1.1 }, em);
    eye(0.11, 0.17, { x: -0.16, y: 1.38, z: 0.29 });
    eye(0.11, 0.17, { x: 0.16, y: 1.38, z: 0.29 });
    badgeY = 2.08;
  }
  const s = kind === PLAYER ? 1.0 : 1.35;
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.045;
  blob.renderOrder = 3;
  group.add(blob);
  const size = kind === PLAYER ? { hx: 0.35, hy: 1.4, hz: 0.35 } : { hx: 0.55, hy: 1.8, hz: 0.35 };
  return { kind, group, inner, mats, bodyMats, eyeMat, blob, badgeY, size, walking: false, baseY: 0 };
}

// ---- room shell: slab, floor, side wall (x = 0), back wall (z = 0) with doorways, wallpaper, wainscot, trim
function buildShell(g, o) {
  const wallMat = L(o.wall);
  const capMat = L(o.cap);
  const trimMat = L(0x241d27);
  const railMat = L(o.rail);
  g.add(box(7, 0.6, 7, 0, { x: 3.5, y: -0.6, z: 3.5, mat: L(o.slab) }));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), texMat(o.floor, 7, 7, o.floorTile));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(3.5, 0.003, 3.5);
  g.add(floor);

  const plane = (w, h, draw, tile) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), texMat(draw, w, h, tile));
  // side wall
  g.add(box(0.25, WALL_H, 7, 0, { x: -0.125, z: 3.5, mat: wallMat }));
  g.add(box(0.27, 0.07, 7.27, 0, { x: -0.125, y: WALL_H, z: 3.5, mat: capMat }));
  for (const [y0, y1, draw, tile] of [[RAIL, WALL_H, o.paper, 1.5], [0, RAIL, o.wains, 1]]) {
    const m = plane(7, y1 - y0, draw, tile);
    m.rotation.y = Math.PI / 2;
    m.position.set(0.004, (y0 + y1) / 2, 3.5);
    g.add(m);
  }
  g.add(box(0.09, 0.08, 7, 0, { x: 0.045, y: RAIL, z: 3.5, mat: railMat }));
  g.add(box(0.06, 0.14, 7, 0, { x: 0.03, y: 0, z: 3.5, mat: trimMat }));

  // back wall with doorways
  const backPlane = (x0, x1, y0, y1, draw, tile) => {
    const m = plane(x1 - x0, y1 - y0, draw, tile);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.004);
    g.add(m);
  };
  const seg = (x0, x1, y0) => {
    if (x1 - x0 < 0.01) return;
    const cx = (x0 + x1) / 2;
    g.add(box(x1 - x0, WALL_H - y0, 0.25, 0, { x: cx, y: y0, z: -0.125, mat: wallMat }));
    g.add(box(x1 - x0, 0.07, 0.27, 0, { x: cx, y: WALL_H, z: -0.125, mat: capMat }));
    const a = Math.max(0, x0);
    if (x1 - a < 0.01) return;
    if (y0 === 0) {
      backPlane(a, x1, RAIL, WALL_H, o.paper, 1.5);
      backPlane(a, x1, 0, RAIL, o.wains, 1);
      g.add(box(x1 - a, 0.08, 0.09, 0, { x: (a + x1) / 2, y: RAIL, z: 0.045, mat: railMat }));
      g.add(box(x1 - a, 0.14, 0.06, 0, { x: (a + x1) / 2, y: 0, z: 0.03, mat: trimMat }));
    } else {
      backPlane(a, x1, y0, WALL_H, o.paper, 1.5);
    }
  };
  const ds = [...o.doors].sort((p, q) => p.x0 - q.x0);
  let x = -0.25;
  for (const d of ds) { seg(x, d.x0, 0); seg(d.x0, d.x1, d.h); x = d.x1; }
  seg(x, 7, 0);
  for (const d of ds) {
    g.add(box(0.1, d.h + 0.1, 0.32, 0, { x: d.x0 - 0.05, z: -0.1, mat: trimMat }));
    g.add(box(0.1, d.h + 0.1, 0.32, 0, { x: d.x1 + 0.05, z: -0.1, mat: trimMat }));
    g.add(box(d.x1 - d.x0 + 0.2, 0.1, 0.32, 0, { x: (d.x0 + d.x1) / 2, y: d.h, z: -0.1, mat: trimMat }));
  }
  const base = box(8.4, 0.3, o.baseD, 0x201b24, { x: 3.5, y: -0.9, z: o.baseZ });
  g.add(base);
  return { base, trimMat };
}

function makeDoor(g, d, { color = 0x6a4a3c, panel = 0x573b30, glass = false } = {}) {
  const hinge = new THREE.Group();
  hinge.position.set(d.x0, 0, -0.12);
  const w = d.x1 - d.x0;
  hinge.add(box(w - 0.04, d.h - 0.02, 0.12, 0, { x: w / 2, mat: L(color) }));
  if (glass) {
    const gm = new THREE.MeshBasicMaterial({ color: 0x5f8494 });
    hinge.add(box(w * 0.34, d.h * 0.55, 0.14, 0, { x: w * 0.27, y: d.h * 0.33, mat: gm }));
    hinge.add(box(w * 0.34, d.h * 0.55, 0.14, 0, { x: w * 0.73, y: d.h * 0.33, mat: gm }));
  } else {
    const pm = L(panel);
    const ph = (d.h - 0.6) / 2;
    for (const py of [0.2, 0.4 + ph]) {
      hinge.add(box(w * 0.31, ph, 0.14, 0, { x: w * 0.28, y: py, mat: pm }));
      hinge.add(box(w * 0.31, ph, 0.14, 0, { x: w * 0.69, y: py, mat: pm }));
    }
  }
  hinge.add(box(0.1, 0.1, 0.2, 0, { x: w - 0.15, y: 1.0, mat: new THREE.MeshLambertMaterial({ color: 0xd2a64a, emissive: 0x3a2a08 }) }));
  g.add(hinge);
  return hinge;
}

function makeDoorLight(g, d, { rgb = [168, 219, 232], color = COLD, len = 4.8, porchW = 3.2 } = {}) {
  const porchMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });
  const porch = new THREE.Mesh(new THREE.PlaneGeometry(porchW, 3.0), porchMat);
  porch.rotation.x = -Math.PI / 2;
  porch.position.set((d.x0 + d.x1) / 2 - 0.9, 0.02, -1.5);
  porch.renderOrder = 1;
  g.add(porch);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([d.x0, 0, 0, d.x1, 0, 0, d.x1 + 1.3, 0, len, d.x0 - 1.3, 0, len], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 2, 1, 0, 3, 2]);
  const spillMat = new THREE.MeshBasicMaterial({ map: makeSpillTexture(rgb), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const spill = new THREE.Mesh(geo, spillMat);
  spill.position.y = 0.035;
  spill.renderOrder = 2;
  g.add(spill);
  return { porchMat, spillMat };
}

function addPlate(g, text, x) {
  const brass = new THREE.MeshLambertMaterial({ color: 0x8a6a22, emissive: 0x2a1c05 });
  g.add(box(1.06, 0.64, 0.03, 0, { x, y: 1.4, z: 0.03, mat: brass }));
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5625), new THREE.MeshBasicMaterial({ map: makePlateTexture(text), color: 0xe0e0e0 }));
  plate.position.set(x, 1.72, 0.05);
  g.add(plate);
}

function addWindow(g, z, color) {
  const trim = L(0x241d27);
  g.add(box(0.06, 1.1, 1.5, 0, { x: 0.05, y: 1.2, z, mat: new THREE.MeshBasicMaterial({ color }) }));
  g.add(box(0.08, 1.1, 0.08, 0, { x: 0.07, y: 1.2, z, mat: trim }));
  g.add(box(0.08, 0.08, 1.5, 0, { x: 0.07, y: 1.71, z, mat: trim }));
}

// ---- Room 313
function buildF3(g) {
  const shell = buildShell(g, {
    wall: 0x382e3b, cap: 0x4c3f50, rail: 0x2f211b, slab: 0x4d3a37, floor: drawWood, floorTile: 2,
    paper: wallpaper('#3f3342', '#493b4d', '#57445a'), wains: panels('#4a3329', '#33211b', '#5a4034', '#3d2a22'),
    doors: [D3], baseD: 11.2, baseZ: 2.5,
  });
  addPlate(g, '313', 6.45);
  addWindow(g, 5.4, 0x1f2a52); // midnight blue
  g.add(box(0.07, 0.2, 0.2, 0, { x: 0.07, y: 1.95, z: 5.85, mat: new THREE.MeshBasicMaterial({ color: 0x8e9bbb }) }));
  const light = makeDoorLight(g, D3);
  const hinge = makeDoor(g, D3);
  // rug, bed, low table, lamp
  g.add(box(3.4, 0.02, 2.4, 0, { x: 3.1, z: 4.4, mat: L(0x5e3340) }), box(2.9, 0.025, 1.9, 0, { x: 3.1, z: 4.4, mat: L(0x7a4a4c) }));
  g.add(box(1.7, 0.35, 2.5, 0, { x: 0.95, z: 1.4, mat: L(0x5b4038) }));
  g.add(box(1.6, 0.25, 2.3, 0, { x: 0.95, y: 0.35, z: 1.45, mat: L(0xb9a38a) }));
  g.add(box(1.62, 0.12, 1.5, 0, { x: 0.95, y: 0.6, z: 1.95, mat: L(0x4f5d7a) }));
  g.add(box(1.2, 0.14, 0.5, 0, { x: 0.95, y: 0.6, z: 0.5, mat: L(0xe4d9c6) }));
  g.add(box(1.7, 0.8, 0.12, 0, { x: 0.95, z: 0.2, mat: L(0x4a332d) }));
  // nightstand with a rotary phone
  g.add(box(0.5, 0.55, 0.45, 0, { x: 2.2, z: 0.33, mat: L(0x4a332d) }));
  g.add(box(0.44, 0.04, 0.4, 0, { x: 2.2, y: 0.55, z: 0.33, mat: L(0x5b4038) }));
  g.add(box(0.26, 0.1, 0.2, 0, { x: 2.2, y: 0.59, z: 0.35, mat: L(0x1c1719) }));
  g.add(box(0.3, 0.06, 0.08, 0, { x: 2.2, y: 0.69, z: 0.3, mat: L(0x1c1719) }));
  // wardrobe against the back wall
  const wardMat = texMat(panels('#4f362b', '#2f1f19', '#5e4234', '#3a281f'), 1.1, 2.3, 1.1);
  g.add(box(1.1, 2.3, 0.6, 0, { x: 3.15, z: 0.3, mat: L(0x3f2b23) }));
  const front = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 2.2), wardMat);
  front.position.set(3.15, 1.12, 0.605);
  g.add(front);
  g.add(box(1.16, 0.08, 0.66, 0, { x: 3.15, y: 2.3, z: 0.3, mat: L(0x2f211b) }));
  g.add(box(0.04, 0.3, 0.04, 0, { x: 3.1, y: 1.0, z: 0.62, mat: new THREE.MeshLambertMaterial({ color: 0xd2a64a, emissive: 0x3a2a08 }) }));
  g.add(box(0.04, 0.3, 0.04, 0, { x: 3.2, y: 1.0, z: 0.62, mat: new THREE.MeshLambertMaterial({ color: 0xd2a64a, emissive: 0x3a2a08 }) }));
  // wall clock (side wall): stuck at two minutes past midnight
  g.add(box(0.06, 0.46, 0.46, 0, { x: 0.03, y: 1.72, z: 3.3, mat: L(0x2f211b) }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), new THREE.MeshBasicMaterial({ map: makeClockTexture(), color: 0xd8d0c0 }));
  face.rotation.y = Math.PI / 2;
  face.position.set(0.065, 1.95, 3.3);
  g.add(face);
  const tableMat = L(0x6b4a3a);
  g.add(box(1.1, 0.1, 0.8, 0, { x: 3.1, y: 0.4, z: 4.4, mat: tableMat }));
  for (const [dx, dz] of [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]]) g.add(box(0.1, 0.4, 0.1, 0, { x: 3.1 + dx, z: 4.4 + dz, mat: tableMat }));
  g.add(box(0.2, 0.12, 0.2, 0, { x: 3.1, y: 0.5, z: 4.4, mat: L(0x2a2024) }));
  const shade = new THREE.MeshBasicMaterial({ color: 0xffd08a });
  g.add(box(0.34, 0.3, 0.34, 0, { x: 3.1, y: 0.62, z: 4.4, mat: shade }));

  // barrier (red pulse when the TENANT is stopped)
  const barrierMat = new THREE.MeshBasicMaterial({ color: 0xc23c32, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const barrier = new THREE.Mesh(new THREE.PlaneGeometry(D3.x1 - D3.x0, D3.h), barrierMat);
  barrier.position.set(D3_CX, D3.h / 2, 0.02);
  barrier.renderOrder = 4;
  g.add(barrier);

  // corridor light under the closed door, and the feet passing outside
  const stripMat = new THREE.MeshBasicMaterial({ map: makeStripTexture(), transparent: true, opacity: 0.75, depthWrite: false });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(D3.x1 - D3.x0 - 0.1, 0.5), stripMat);
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(D3_CX, 0.03, 0.25);
  strip.renderOrder = 2;
  g.add(strip);
  const feetMat = new THREE.MeshBasicMaterial({ color: 0x0c0a0e, transparent: true, opacity: 0.9, depthWrite: false });
  const feet = [0, 1].map(() => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.26), feetMat);
    f.rotation.x = -Math.PI / 2;
    f.position.set(D3_CX, 0.034, 0.12);
    f.renderOrder = 3;
    f.visible = false;
    g.add(f);
    return f;
  });

  // crack decal and hole under the player's path
  const crackMat = new THREE.MeshBasicMaterial({ map: makeCrackTexture(), transparent: true, opacity: 0, depthWrite: false });
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), crackMat);
  crack.rotation.x = -Math.PI / 2;
  crack.position.set(HOLE.x, 0.045, HOLE.z);
  crack.renderOrder = 5;
  g.add(crack);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(HOLE.s, HOLE.s), new THREE.MeshBasicMaterial({ map: makeHoleTexture(), transparent: true, alphaTest: 0.5 }));
  hole.rotation.x = -Math.PI / 2;
  hole.position.set(HOLE.x, 0.05, HOLE.z);
  hole.renderOrder = 6;
  hole.visible = false;
  g.add(hole);

  return { ...shell, hinge, ...light, shade, barrierMat, stripMat, feet, crackMat, hole };
}

// ---- Room 213
function buildF2(g) {
  const shell = buildShell(g, {
    wall: 0x2f383b, cap: 0x3f4a4e, rail: 0x5e625e, slab: 0x2c3335, floor: tiles('#384246', '#252b2e', '#46545a'), floorTile: 1,
    paper: wallpaper('#2e393d', '#36454a', '#4a5d62'), wains: tiles('#7f857f', '#5f645f', '#959b95'),
    doors: [D2], baseD: 8.4, baseZ: 3.5,
  });
  addPlate(g, '213', 3.2);
  addWindow(g, 2.6, 0x243262);
  const light = makeDoorLight(g, D2, { rgb: [120, 136, 160], color: 0x46566a, len: 3.6 });
  const hinge = makeDoor(g, D2, { color: 0x5a4034, panel: 0x4a3329 });
  // clawfoot tub with dark water, mirror above it
  g.add(box(1.25, 0.6, 2.3, 0, { x: 0.8, y: 0.12, z: 5.2, mat: L(0xd9d6cc) }));
  g.add(box(1.0, 0.04, 2.05, 0, { x: 0.8, y: 0.7, z: 5.2, mat: L(0x1f2a2f) }));
  for (const [dx, dz] of [[-0.5, -1.0], [0.5, -1.0], [-0.5, 1.0], [0.5, 1.0]]) g.add(box(0.14, 0.12, 0.14, 0, { x: 0.8 + dx, z: 5.2 + dz, mat: L(0xa8832e) }));
  g.add(box(0.05, 1.0, 0.8, 0, { x: 0.04, y: 1.25, z: 5.2, mat: L(0x8a6a22) }));
  g.add(box(0.06, 0.86, 0.66, 0, { x: 0.05, y: 1.32, z: 5.2, mat: new THREE.MeshBasicMaterial({ color: 0x27323a }) }));
  // rug, chair
  g.add(box(2.2, 0.02, 1.6, 0, { x: 3.8, z: 3.8, mat: L(0x2f4247) }), box(1.8, 0.025, 1.2, 0, { x: 3.8, z: 3.8, mat: L(0x3d555b) }));
  const wood = L(0x4a3329);
  g.add(box(0.6, 0.08, 0.6, 0, { x: 5.0, y: 0.45, z: 6.0, mat: wood }));
  g.add(box(0.6, 0.7, 0.08, 0, { x: 5.0, y: 0.45, z: 6.28, mat: wood }));
  for (const [dx, dz] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) g.add(box(0.07, 0.45, 0.07, 0, { x: 5.0 + dx, z: 6.0 + dz, mat: wood }));
  // floor lamp (the light the lease controls)
  g.add(box(0.5, 0.06, 0.5, 0, { x: 6.2, z: 5.6, mat: L(0x2a2024) }));
  g.add(box(0.07, 1.5, 0.07, 0, { x: 6.2, y: 0.06, z: 5.6, mat: L(0x2a2024) }));
  const shade = new THREE.MeshBasicMaterial({ color: 0xffcf86 });
  g.add(box(0.62, 0.44, 0.62, 0, { x: 6.2, y: 1.45, z: 5.6, mat: shade }));
  return { ...shell, hinge, ...light, shade };
}

// ---- Lobby
function buildF1(g) {
  const shell = buildShell(g, {
    wall: 0x40262a, cap: 0x55343a, rail: 0x6a4b22, slab: 0x2a2224, floor: drawChecker, floorTile: 1.4,
    paper: wallpaper('#4a2227', '#55282e', '#7a5a2a'), wains: panels('#3a2420', '#24150f', '#4a2e26', '#2e1b16'),
    doors: [DS, DF], baseD: 11.2, baseZ: 2.5,
  });
  const light = makeDoorLight(g, DF);
  const stairHinge = makeDoor(g, DS, { color: 0x5a4034, panel: 0x4a3329 });
  const hinge = makeDoor(g, DF, { color: 0x3c2a22, glass: true });
  // front desk along the side wall
  const desk = L(0x5a3a2c);
  g.add(box(0.75, 1.0, 3.2, 0, { x: 1.75, z: 4.0, mat: desk }));
  g.add(box(0.95, 0.06, 3.4, 0, { x: 1.75, y: 1.0, z: 4.0, mat: L(0x7a5340) }));
  g.add(box(0.04, 0.08, 3.2, 0, { x: 2.14, y: 0.7, z: 4.0, mat: L(0xa8832e) }));
  const bell = new THREE.Group();
  bell.position.set(1.8, 1.06, 3.1);
  bell.add(box(0.22, 0.04, 0.22, 0, { mat: L(0x6a4b22) }));
  bell.add(box(0.16, 0.12, 0.16, 0, { y: 0.04, mat: new THREE.MeshLambertMaterial({ color: 0xd2a64a, emissive: 0x3a2a08 }) }));
  g.add(bell);
  g.add(box(0.36, 0.02, 0.56, 0, { x: 1.75, y: 1.06, z: 4.4, mat: L(0xe8d6b2) }));
  g.add(box(0.36, 0.022, 0.02, 0, { x: 1.75, y: 1.06, z: 4.4, mat: L(0x28201e) }));
  // key rack on the side wall: one hook is empty (313)
  g.add(box(0.06, 0.8, 1.8, 0, { x: 0.05, y: 1.35, z: 4.0, mat: L(0x2e1b16) }));
  const brass = new THREE.MeshLambertMaterial({ color: 0xd2a64a, emissive: 0x3a2a08 });
  for (const z of [3.4, 3.8, 4.6]) g.add(box(0.05, 0.18, 0.08, 0, { x: 0.1, y: 1.5, z, mat: brass }));
  // runner to the front door, plant
  g.add(box(1.2, 0.02, 4.2, 0, { x: 5.2, z: 2.2, mat: L(0x6b2228) }), box(2.6, 0.02, 1.1, 0, { x: 3.4, z: 4.0, mat: L(0x6b2228) }));
  g.add(box(0.5, 0.45, 0.5, 0, { x: 6.4, z: 6.3, mat: L(0x7a4a33) }));
  for (const [dx, dy, dz, h] of [[0, 0.45, 0, 0.7], [-0.15, 0.6, 0.1, 0.45], [0.15, 0.55, -0.1, 0.5]]) g.add(box(0.22, h, 0.22, 0, { x: 6.4 + dx, y: dy, z: 6.3 + dz, mat: L(0x2f5a3a) }));
  // chandelier
  g.add(box(0.04, 0.45, 0.04, 0, { x: 3.6, y: 2.55, z: 3.6, mat: L(0x6a4b22) }));
  g.add(box(0.6, 0.08, 0.6, 0, { x: 3.6, y: 2.5, z: 3.6, mat: brass }));
  const flame = new THREE.MeshBasicMaterial({ color: 0xffd59a });
  for (const [dx, dz] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]]) g.add(box(0.08, 0.14, 0.08, 0, { x: 3.6 + dx, y: 2.58, z: 3.6 + dz, mat: flame }));
  // V5.4b: the hatch in the floor, half under the rug, with an iron padlock
  const [hx0, hz0, hx1, hz1] = HATCH1;
  g.add(box(hx1 - hx0, 0.02, hz1 - hz0, 0, { x: (hx0 + hx1) / 2, z: (hz0 + hz1) / 2, mat: L(0x3a2a20) }));
  for (const dz of [0.2, 0.45]) g.add(box(hx1 - hx0 - 0.06, 0.025, 0.03, 0, { x: (hx0 + hx1) / 2, z: hz0 + dz, mat: L(0x24170f) }));
  g.add(box(0.1, 0.06, 0.08, 0, { x: (hx0 + hx1) / 2, y: 0.02, z: hz1 - 0.12, mat: L(0x4a4a50) }));
  return { ...shell, hinge, stairHinge, ...light, bell };
}

// ---- V5 R35 4F Ballroom: the 1987 Halloween ball, frozen mid-waltz
function drawParquet(g) {
  px(g, '#5a3a28', 0, 0, 16, 16);
  for (let i = 0; i < 4; i++) { px(g, '#6b462f', i * 4, 0, 2, 8); px(g, '#6b462f', i * 4 + 2, 8, 2, 8); }
  px(g, '#3e2819', 0, 7, 16, 1); px(g, '#3e2819', 0, 15, 16, 1);
}
// one dance-floor tile with its name painted in the corner (A1 .. D4)
function danceTile(name, dark) {
  // 3x5 pixel glyphs, drawn twice the size, so the name reads at any pixel size
  const G = {
    A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'], C: ['011', '100', '100', '100', '011'], D: ['110', '101', '101', '101', '110'],
    1: ['010', '110', '010', '010', '111'], 2: ['110', '001', '010', '100', '111'], 3: ['110', '001', '010', '001', '110'], 4: ['101', '101', '111', '001', '001'],
  };
  return canvasTexture(16, 16, (g) => {
    px(g, dark ? '#20162a' : '#d8c8a8', 0, 0, 16, 16);
    px(g, dark ? '#3a2a48' : '#bfa985', 0, 0, 16, 1); px(g, dark ? '#3a2a48' : '#bfa985', 0, 0, 1, 16);
    // a small star in the middle of each tile (the names are on the dance card's map: text on a tilted floor does not read)
    const ink = dark ? '#4a3a5e' : '#bfa985';
    px(g, ink, 7, 6, 2, 4); px(g, ink, 6, 7, 4, 2);
    void name; void G;
  });
}
function buildF4(g) {
  const shell = buildShell(g, {
    wall: 0x2c2440, cap: 0x3c3254, rail: 0x7a5a22, slab: 0x2a2232, floor: drawParquet, floorTile: 1.6,
    paper: wallpaper('#2a2340', '#332a4c', '#a8443c'), wains: panels('#3a2430', '#24151f', '#4a2e3a', '#2e1b26'),
    doors: [DB4], baseD: 11.2, baseZ: 2.5,
  });
  const light = makeDoorLight(g, DB4, { rgb: [255, 196, 120], color: 0x8a6a3a, len: 3.2 });
  const hinge = makeDoor(g, DB4, { color: 0x4a2e3a, panel: 0x3a2230 });
  addWindow(g, 2.6, 0x1c2340);
  addWindow(g, 4.6, 0x1c2340);
  // the dance floor: 16 tiles with their own glow material (the scene lights them for the last dance)
  const tileMats = [];
  for (let i = 0; i < DANCE.n * DANCE.n; i++) {
    const r = Math.floor(i / DANCE.n), c = i % DANCE.n;
    const mat = new THREE.MeshLambertMaterial({ map: nearest(danceTile(tileName(i), (r + c) % 2 === 1)), emissive: 0xffb868, emissiveIntensity: 0 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(DANCE.size - 0.02, DANCE.size - 0.02), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(DANCE.x0 + (c + 0.5) * DANCE.size, 0.012, DANCE.z0 + (r + 0.5) * DANCE.size);
    g.add(m);
    tileMats.push(mat);
  }
  // bandstand with a banner, chairs and a double bass
  const wood = L(0x4a2e22);
  g.add(box(1.6, 0.35, 1.9, 0, { x: 0.9, z: 5.95, mat: wood }));
  for (const [x, z] of [[0.55, 5.5], [1.2, 5.6], [0.6, 6.4], [1.3, 6.4]]) g.add(box(0.3, 0.45, 0.3, 0, { x, y: 0.35, z, mat: L(0x2a1d16) }));
  g.add(box(0.22, 1.25, 0.12, 0, { x: 1.25, y: 0.35, z: 6.1, mat: L(0x8a4a22) }));
  g.add(box(0.06, 0.5, 2.2, 0, { x: 0.06, y: 2.25, z: 5.9, mat: new THREE.MeshBasicMaterial({ color: 0xa8443c }) }));
  // gramophone on its table
  g.add(box(0.6, 0.65, 0.6, 0, { x: 0.6, z: 0.62, mat: wood }));
  g.add(box(0.36, 0.14, 0.36, 0, { x: 0.6, y: 0.65, z: 0.62, mat: L(0x2a1d16) }));
  const brass = new THREE.MeshLambertMaterial({ color: 0xd2a64a, emissive: 0x3a2a08 });
  g.add(box(0.05, 0.3, 0.05, 0, { x: 0.68, y: 0.79, z: 0.7, mat: brass }));
  g.add(box(0.34, 0.34, 0.3, 0, { x: 0.72, y: 1.02, z: 0.78, mat: brass }));
  // punch table: cloth, bowl, cups
  g.add(box(1.2, 0.75, 0.6, 0, { x: 6.1, z: 0.55, mat: L(0x1c1a24) }));
  g.add(box(1.24, 0.04, 0.64, 0, { x: 6.1, y: 0.75, z: 0.55, mat: L(0xe8d6b2) }));
  g.add(box(0.34, 0.16, 0.34, 0, { x: 6.1, y: 0.79, z: 0.55, mat: new THREE.MeshLambertMaterial({ color: 0x8a1e22, emissive: 0x2a0606 }) }));
  for (const dx of [-0.45, -0.32, 0.36, 0.48]) g.add(box(0.07, 0.09, 0.07, 0, { x: 6.1 + dx, y: 0.79, z: 0.5, mat: L(0xcfd6dc) }));
  // the frozen couple: a witch and a skeleton, masks for faces
  const witch = L(0x1a1426), bone = L(0xe6e2d6), mask = L(0xd8cfb8);
  g.add(box(0.36, 1.25, 0.3, 0, { x: 6.1, z: 6.05, mat: witch }), box(0.24, 0.26, 0.22, 0, { x: 6.1, y: 1.25, z: 6.05, mat: mask }));
  g.add(box(0.44, 0.05, 0.44, 0, { x: 6.1, y: 1.5, z: 6.05, mat: witch }), box(0.12, 0.34, 0.12, 0, { x: 6.1, y: 1.55, z: 6.05, mat: witch }));
  g.add(box(0.28, 1.35, 0.22, 0, { x: 6.42, z: 5.95, mat: bone }), box(0.22, 0.24, 0.2, 0, { x: 6.42, y: 1.35, z: 5.95, mat: mask }));
  // chandelier and streamers
  g.add(box(0.04, 0.5, 0.04, 0, { x: 3.5, y: 2.5, z: 3.4, mat: brass }));
  g.add(box(0.9, 0.08, 0.9, 0, { x: 3.5, y: 2.45, z: 3.4, mat: brass }));
  const flame = new THREE.MeshBasicMaterial({ color: 0xffd59a });
  for (const [dx, dz] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38], [0, -0.45], [0, 0.45]]) g.add(box(0.08, 0.14, 0.08, 0, { x: 3.5 + dx, y: 2.53, z: 3.4 + dz, mat: flame }));
  const streamer = [0xe0782e, 0x6a4c8c, 0xe0782e];
  streamer.forEach((c, i) => g.add(box(5.6, 0.04, 0.04, 0, { x: 3.6, y: 2.7 - i * 0.12, z: 0.12 + i * 0.05, mat: L(c) })));
  return { ...shell, hinge, ...light, tileMats };
}

// ---- V5.4b B1 Archive: boiler room and records
function drawConcrete(g) {
  px(g, '#3a3634', 0, 0, 16, 16);
  for (const [x, y] of [[2, 3], [9, 1], [13, 7], [5, 11], [11, 13], [1, 14]]) px(g, '#45403d', x, y, 2, 1);
  for (const [x, y] of [[7, 6], [3, 8], [14, 2]]) px(g, '#2e2a29', x, y, 1, 1);
  px(g, '#302c2a', 0, 15, 16, 1); px(g, '#302c2a', 15, 0, 1, 16);
}
const bricks = (g) => {
  px(g, '#4a2a24', 0, 0, 16, 16);
  for (let y = 0; y < 16; y += 4) { px(g, '#2e1a16', 0, y, 16, 1); for (let x = (y / 4) % 2 ? 4 : 0; x < 16; x += 8) px(g, '#2e1a16', x, y, 1, 4); }
};
function buildF0(g) {
  const shell = buildShell(g, {
    wall: 0x2e2320, cap: 0x3a2c28, rail: 0x4a4440, slab: 0x252221, floor: drawConcrete, floorTile: 1.6,
    paper: bricks, wains: bricks, doors: [], baseD: 11.2, baseZ: 2.5,
  });
  const iron = L(0x2a2a2e), rust = L(0x5a3a2a), brass = new THREE.MeshLambertMaterial({ color: 0xd2a64a, emissive: 0x3a2a08 });
  // the ladder up to the lobby hatch
  for (const x of [LADDER0.x0 + 0.1, LADDER0.x1 - 0.1]) g.add(box(0.07, LADDER0.h + 0.4, 0.07, 0, { x, z: 0.12, mat: rust }));
  for (let y = 0.3; y < LADDER0.h; y += 0.35) g.add(box(LADDER0.x1 - LADDER0.x0 - 0.1, 0.05, 0.05, 0, { x: (LADDER0.x0 + LADDER0.x1) / 2, y, z: 0.12, mat: rust }));
  // the boiler: an iron drum on a brick plinth, a fire door that glows, pipes up the walls
  g.add(box(1.9, 0.3, 1.55, 0, { x: 5.75, z: 0.92, mat: L(0x4a2a24) }));
  g.add(box(1.6, 1.7, 1.3, 0, { x: 5.75, y: 0.3, z: 0.9, mat: iron }));
  g.add(box(1.7, 0.1, 1.4, 0, { x: 5.75, y: 2.0, z: 0.9, mat: L(0x1c1c20) }));
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a });
  g.add(box(0.6, 0.45, 0.04, 0, { x: 5.75, y: 0.6, z: 1.56, mat: fireMat }));
  for (let i = 0; i < 4; i++) g.add(box(0.5, 0.03, 0.05, 0, { x: 5.75, y: 0.66 + i * 0.1, z: 1.58, mat: iron }));
  g.add(box(0.14, 1.2, 0.14, 0, { x: 5.2, y: 2.05, z: 0.6, mat: rust }), box(0.14, 1.2, 0.14, 0, { x: 6.3, y: 2.05, z: 0.6, mat: rust }));
  g.add(box(4.2, 0.12, 0.12, 0, { x: 3.0, y: 2.7, z: 0.15, mat: rust }), box(0.12, 0.12, 6.2, 0, { x: 0.15, y: 2.55, z: 3.4, mat: rust }));
  g.add(box(0.14, 0.14, 0.14, 0, { x: 4.6, y: 1.5, z: 0.15, mat: brass })); // a pressure gauge
  // filing cabinets along the side wall; the 1987 drawer is the clean one
  const steel = L(0x4a5a52), clean = L(0x7a8a82);
  for (let i = 0; i < 6; i++) {
    const z = 2.95 + i * 0.6;
    g.add(box(0.6, 1.5, 0.55, 0, { x: 0.42, z, mat: steel }));
    for (let d = 0; d < 4; d++) g.add(box(0.03, 0.3, 0.42, 0, { x: 0.73, y: 0.12 + d * 0.35, z, mat: i === 3 && d === 2 ? clean : L(0x3a4842) }));
  }
  // records desk with a lamp and a stack of leases, crates
  g.add(box(1.7, 0.75, 0.7, 0, { x: 3.8, z: 6.1, mat: L(0x3a2a22) }));
  g.add(box(0.5, 0.06, 0.4, 0, { x: 3.4, y: 0.75, z: 6.1, mat: L(0xe8d6b2) }), box(0.48, 0.05, 0.38, 0, { x: 3.42, y: 0.81, z: 6.08, mat: L(0xd8c6a2) }));
  g.add(box(0.06, 0.45, 0.06, 0, { x: 4.3, y: 0.75, z: 6.2, mat: brass }), box(0.3, 0.18, 0.3, 0, { x: 4.3, y: 1.15, z: 6.2, mat: new THREE.MeshBasicMaterial({ color: 0xffcf86 }) }));
  for (const [x, z, h] of [[6.2, 5.8, 0.7], [6.2, 6.4, 0.55], [5.95, 6.15, 0.5]]) g.add(box(0.55, h, 0.55, 0, { x, y: x === 5.95 ? 0.7 : 0, z, mat: L(0x5a4430) }));
  return { ...shell, fireMat };
}

export function buildHotel(scene) {
  const floors = {};
  for (const [f, build] of [[4, buildF4], [3, buildF3], [2, buildF2], [1, buildF1], [0, buildF0]]) {
    const group = new THREE.Group();
    group.position.y = floorY(f);
    const parts = build(group);
    scene.add(group);
    floors[f] = { group, ...parts };
  }
  return floors;
}
