// Halloween Night decorations (R26, R30). Boxes, planes and pixel textures drawn in code.
// Nothing here is solid except the two lobby jack-o'-lanterns, which world/layout.js lists as furniture.
import * as THREE from 'three';
import { box, L, canvasTexture, nearest, px } from './scene-build.js';
import { DECOR } from './world/layout.js';

export const HALLOWEEN = { midnight: 0x1c2340, purple: 0x382e3b, pumpkin: 0xe0782e, blood: 0xa8443c, gold: 0xffb868 };

const tex = (w, h, draw) => nearest(canvasTexture(w, h, draw));
const FACE = tex(8, 8, (g) => {
  const lit = '#ffd27a', rim = '#ff9a3c';
  px(g, rim, 1, 1, 2, 2); px(g, lit, 2, 2); px(g, rim, 5, 1, 2, 2); px(g, lit, 5, 2); // eyes
  px(g, lit, 3, 4, 2, 1); // nose
  px(g, rim, 1, 5, 6, 1); px(g, lit, 2, 6, 4, 1); px(g, lit, 1, 5); px(g, lit, 3, 5); px(g, lit, 6, 5); // grin with teeth gaps
});
export const BAT = tex(9, 4, (g) => {
  const c = '#ffffff';
  px(g, c, 4, 0, 1, 3); px(g, c, 3, 1, 3, 2);
  px(g, c, 0, 1, 3, 1); px(g, c, 1, 2, 2, 1); px(g, c, 6, 1, 3, 1); px(g, c, 6, 2, 2, 1);
  px(g, c, 0, 2); px(g, c, 8, 2);
});
const MOON = tex(8, 8, (g) => {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (Math.hypot(x - 3.5, y - 3.5) < 3.7) px(g, (x + y) % 5 === 0 ? '#d8d2b8' : '#f1ecd2', x, y);
});
// quarter web radiating from the top-right corner
const WEB = tex(16, 16, (g) => {
  const c = '#c9c4cf';
  for (let i = 0; i < 16; i++) { px(g, c, 15 - i, i); px(g, c, 15 - Math.round(i * 0.45), i); px(g, c, 15 - i, Math.round(i * 0.45)); }
  for (const r of [4, 8, 12]) for (let a = 0; a <= 8; a++) { const t = (a / 8) * Math.PI / 2; px(g, c, 15 - Math.round(Math.cos(t) * r), Math.round(Math.sin(t) * r)); }
});
const PENNANT = (color) => tex(6, 6, (g) => { for (let y = 0; y < 6; y++) px(g, color, Math.floor(y / 2), y, 6 - 2 * Math.floor(y / 2), 1); });

const flat = (map, color, w, h, opts = {}) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, ...opts }));

export function makePumpkin(s = 1) {
  const group = new THREE.Group();
  const orange = L(HALLOWEEN.pumpkin), dark = L(0xa84f1c);
  group.add(box(0.3 * s, 0.24 * s, 0.3 * s, 0, { mat: orange }));
  group.add(box(0.33 * s, 0.2 * s, 0.07 * s, 0, { y: 0.02 * s, mat: dark }));
  group.add(box(0.07 * s, 0.2 * s, 0.33 * s, 0, { y: 0.02 * s, mat: dark }));
  group.add(box(0.05 * s, 0.07 * s, 0.05 * s, 0, { y: 0.24 * s, mat: L(0x4a3a1c) }));
  const faceMat = new THREE.MeshBasicMaterial({ map: FACE, transparent: true, alphaTest: 0.5 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.26 * s, 0.22 * s), faceMat);
  face.position.set(0, 0.12 * s, 0.171 * s);
  group.add(face);
  return { group, faceMat };
}

function bunting(g, { z0, z1, y }) {
  g.add(box(0.02, 0.02, z1 - z0, 0, { x: 0.04, y, z: (z0 + z1) / 2, mat: L(0x2a2024) }));
  const mats = [PENNANT('#e0782e'), PENNANT('#6a4c8c')];
  for (let i = 0, z = z0 + 0.15; z < z1; z += 0.32, i++) {
    const p = flat(mats[i % 2], 0xffffff, 0.22, 0.24);
    p.rotation.y = Math.PI / 2;
    p.position.set(0.045, y - 0.13, z);
    g.add(p);
  }
}

// a window gets a full moon and a bat that crosses it now and then
function nightWindow(g, z) {
  const moon = flat(MOON, 0xffffff, 0.34, 0.34);
  moon.rotation.y = Math.PI / 2;
  moon.position.set(0.085, 2.0, z + 0.35);
  g.add(moon);
  const bat = flat(BAT, 0x0d0b12, 0.24, 0.11);
  bat.rotation.y = Math.PI / 2;
  bat.position.set(0.09, 1.9, z);
  bat.visible = false;
  g.add(bat);
  return { bat, z0: z + 0.7, z1: z - 0.7 };
}

export function addHalloween(floors) {
  const f3 = floors[3].group, f2 = floors[2].group, f1 = floors[1].group;
  const out = { pumpkins: {}, flames: [], flyers: [] };

  // ---- Room 313: a jack-o'-lantern by the lamp, paper bats over the bed, bats past the window
  const p3 = makePumpkin(1);
  p3.group.position.set(...DECOR.pumpkin313);
  p3.group.rotation.y = Math.PI / 4;
  f3.add(p3.group);
  out.pumpkins[3] = [p3];
  const gl = DECOR.garland313;
  f3.add(box(gl.x1 - gl.x0, 0.02, 0.02, 0, { x: (gl.x0 + gl.x1) / 2, y: gl.y, z: 0.04, mat: L(0x2a2024) }));
  out.paperBats = [];
  for (let i = 0; i < 3; i++) {
    const b = flat(BAT, 0xa79eae, 0.38, 0.2);
    b.position.set(gl.x0 + 0.2 + i * 0.5, gl.y - 0.2 - (i % 2) * 0.12, 0.05);
    f3.add(b);
    out.paperBats.push(b);
  }
  out.flyers.push(nightWindow(f3, 5.4));

  // ---- Room 213: a jack-o'-lantern on the chair, black candles on the tub, a cobweb in the door corner
  const p2 = makePumpkin(1);
  p2.group.position.set(...DECOR.pumpkin213);
  p2.group.rotation.y = Math.PI; // facing the wall
  f2.add(p2.group);
  out.pumpkins[2] = [p2];
  const [cx, cy, cz] = DECOR.candles213;
  for (const [dx, h] of [[-0.12, 0.16], [0, 0.2], [0.12, 0.14]]) {
    f2.add(box(0.05, h, 0.05, 0, { x: cx + dx, y: cy, z: cz, mat: L(0x1a1418) }));
    const fm = new THREE.MeshBasicMaterial({ color: HALLOWEEN.gold });
    const flame = box(0.03, 0.05, 0.03, 0, { x: cx + dx, y: cy + h, z: cz, mat: fm });
    f2.add(flame);
    out.flames.push(flame);
  }
  const web = flat(WEB, 0xffffff, 0.7, 0.7, { opacity: 0.7 });
  web.rotation.y = Math.PI / 2;
  web.position.set(0.02, DECOR.web213[1], 0.35);
  f2.add(web);
  out.flyers.push(nightWindow(f2, 2.6));

  // ---- Lobby: jack-o'-lanterns at the front door, candy on the desk, pennants over it
  out.pumpkins[1] = DECOR.pumpkins1.map(([x, y, z]) => {
    const p = makePumpkin(1.6);
    p.group.position.set(x, y, z);
    f1.add(p.group);
    return p;
  });
  const [bx, by, bz] = DECOR.candy1;
  f1.add(box(0.28, 0.1, 0.28, 0, { x: bx, y: by, z: bz, mat: L(0x7a5a33) }));
  out.candy = new THREE.Group();
  [[-0.07, -0.06, 0xe0782e], [0.06, -0.05, 0x6a4c8c], [0, 0.06, 0xffb868], [-0.06, 0.07, 0xa8443c], [0.07, 0.06, 0xe0782e]].forEach(([dx, dz, c]) => {
    out.candy.add(box(0.07, 0.04, 0.05, 0, { x: bx + dx, y: by + 0.1, z: bz + dz, mat: L(c) }));
  });
  f1.add(out.candy);
  bunting(f1, DECOR.bunting1);
  return out;
}
