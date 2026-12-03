// Halloween Night decorations (R26, R30). Boxes, planes and pixel textures drawn in code.
// Nothing here is solid except the two lobby jack-o'-lanterns, which world/layout.js lists as furniture.
import * as THREE from 'three';
import { box, L, canvasTexture, nearest, px } from './scene-build.js';
import { DECOR } from './world/layout.js';
import { SCRAWL, MIRROR } from './anomalies.js';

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

// R27.4 black cat: boxes only. `eyeMat` glows more in the dark; `tail` sways while it sits.
export function makeCat() {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);
  const fur = L(0x141018), fur2 = L(0x1d1822);
  const body = box(0.18, 0.18, 0.4, 0, { y: 0.1, mat: fur });
  inner.add(body);
  for (const [x, z] of [[-0.06, 0.14], [0.06, 0.14], [-0.06, -0.14], [0.06, -0.14]]) inner.add(box(0.05, 0.1, 0.05, 0, { x, z, mat: fur2 }));
  const head = new THREE.Group();
  head.position.set(0, 0.26, 0.2);
  head.add(box(0.17, 0.15, 0.15, 0, { mat: fur }));
  head.add(box(0.05, 0.07, 0.04, 0, { x: -0.055, y: 0.15, mat: fur }), box(0.05, 0.07, 0.04, 0, { x: 0.055, y: 0.15, mat: fur }));
  const eyeMat = new THREE.MeshLambertMaterial({ color: 0x0b0a08, emissive: 0xc8e06a, emissiveIntensity: 0.6 });
  head.add(box(0.035, 0.035, 0.02, 0, { x: -0.04, y: 0.07, z: 0.077, mat: eyeMat }), box(0.035, 0.035, 0.02, 0, { x: 0.04, y: 0.07, z: 0.077, mat: eyeMat }));
  head.add(box(0.06, 0.02, 0.02, 0, { y: -0.012, z: 0.078, mat: new THREE.MeshLambertMaterial({ color: 0xb08a2e, emissive: 0x2a1c05 }) })); // collar tag
  inner.add(head);
  const tail = new THREE.Group();
  tail.position.set(0, 0.2, -0.19);
  tail.add(box(0.04, 0.3, 0.04, 0, { mat: fur }));
  tail.rotation.x = -0.5;
  inner.add(tail);
  group.scale.setScalar(1.45);
  return { group, inner, body, head, tail, eyeMat };
}

// Phase 2 props (R11.3/11.4, R30.4): 213 wall vent, lobby notice board, loose tile, the manager's portrait
function addProps(floors) {
  const f2 = floors[2].group, f1 = floors[1].group;
  f2.add(box(0.55, 0.4, 0.04, 0, { x: 4.675, y: 0.1, z: 0.02, mat: L(0x1a1f22) }));
  for (let i = 0; i < 4; i++) f2.add(box(0.5, 0.035, 0.05, 0, { x: 4.675, y: 0.16 + i * 0.09, z: 0.03, mat: L(0x5e625e) }));
  // notice board on the side wall past the desk
  f1.add(box(0.05, 0.9, 0.8, 0, { x: 0.03, y: 1.25, z: 6.3, mat: L(0x7a5a33) }));
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.5), new THREE.MeshBasicMaterial({ map: tex(8, 12, (g) => {
    px(g, '#e0782e', 0, 0, 8, 12); px(g, '#28201e', 1, 1, 6, 1); px(g, '#28201e', 2, 3, 4, 3); px(g, '#ffb868', 3, 4, 1, 1); px(g, '#ffb868', 4, 4, 1, 1); px(g, '#28201e', 1, 8, 6, 1); px(g, '#28201e', 2, 10, 4, 1);
  }) }));
  poster.rotation.y = Math.PI / 2;
  poster.position.set(0.06, 1.72, 6.12);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.38), new THREE.MeshBasicMaterial({ map: tex(8, 10, (g) => {
    px(g, '#d9cfb8', 0, 0, 8, 10); for (let y = 1; y < 10; y += 2) px(g, '#7a6d5e', 1, y, y === 1 ? 6 : 5, 1);
  }) }));
  paper.rotation.y = Math.PI / 2;
  paper.position.set(0.06, 1.62, 6.5);
  f1.add(poster, paper);
  // a loose floor tile under the portrait
  const tile = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: tex(8, 8, (g) => {
    px(g, '#b7a98a', 0, 0, 8, 8); px(g, '#2b2427', 0, 0, 8, 1); px(g, '#2b2427', 0, 7, 8, 1); px(g, '#2b2427', 0, 0, 1, 8); px(g, '#2b2427', 7, 0, 1, 8); px(g, '#6a5f4c', 2, 3, 3, 1);
  }) }));
  tile.rotation.x = -Math.PI / 2;
  tile.rotation.z = 0.05;
  tile.position.set(2.1, 0.008, 0.88);
  f1.add(tile);
  // portrait of the manager between the doors; eyes follow the player (scene moves the pupils)
  f1.add(box(1.1, 1.1, 0.06, 0, { x: 3.0, y: 1.35, z: 0.03, mat: L(0x6a4b22) }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: tex(12, 12, (g) => {
    px(g, '#2a1d2f', 0, 0, 12, 12); px(g, '#8a6a5a', 3, 2, 6, 7); px(g, '#1c1418', 2, 1, 8, 2); px(g, '#3a2a30', 2, 9, 8, 3); px(g, '#e8d6b2', 5, 10, 2, 2);
    px(g, '#e8e2d0', 4, 5, 1, 1); px(g, '#e8e2d0', 7, 5, 1, 1);
  }) }));
  face.position.set(3.0, 1.9, 0.065);
  f1.add(face);
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0a0608 });
  const pupils = [-0.11, 0.11].map((dx) => { const m = box(0.04, 0.05, 0.01, 0, { x: 3.0 + dx * 1.02, y: 1.9125, z: 0.075, mat: pupilMat }); f1.add(m); return { m, x0: m.position.x }; });
  const mouth = box(0.2, 0.03, 0.01, 0, { x: 3.0, y: 1.71, z: 0.075, mat: new THREE.MeshBasicMaterial({ color: 0x3a1418 }) });
  f1.add(mouth);
  return { pupils, mouth };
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
  Object.assign(out, addProps(floors));
  return out;
}

// ---- Phase 4 anomalies (R18.3, R18.4, R26.7). The scene decides what shows from anomalies.js.
const GLASS = '#27323a';
const figure = (g, { eyes = true, back = false, dim = false }) => {
  const k = (c) => (dim ? c + '99' : c);
  px(g, k('#d98f2a'), 2, 1, 6, 1); // hat brim
  px(g, k('#ffd878'), 3, 2, 4, 3); // head
  if (eyes) { px(g, '#050407', 4, 3); px(g, '#050407', 6, 3); }
  px(g, k('#ffc84f'), 2, 5, 6, 4); // body
  if (back) px(g, k('#d98f2a'), 3, 5, 4, 3); // the backpack: you are seeing its back
  px(g, k('#a06a2a'), 3, 9, 1, 2); px(g, k('#a06a2a'), 6, 9, 1, 2); // legs
};
const MIRROR_TEX = {
  you: tex(10, 12, (g) => { px(g, GLASS, 0, 0, 10, 12); figure(g, {}); }),
  back: tex(10, 12, (g) => { px(g, GLASS, 0, 0, 10, 12); figure(g, { eyes: false, back: true }); }),
  eyes: tex(10, 12, (g) => { px(g, '#141b20', 0, 0, 10, 12); px(g, '#dfe8ff', 6, 3); px(g, '#dfe8ff', 8, 3); }),
  ghost: tex(10, 12, (g) => {
    px(g, '#141b20', 0, 0, 10, 12);
    figure(g, { dim: true });
    px(g, '#e6e6ea', 5, 1, 5, 5); px(g, '#f4f4f6', 6, 0, 3, 1); // a white face over your shoulder
    px(g, '#050407', 6, 2, 1, 2); px(g, '#050407', 8, 2, 1, 2);
  }),
};
// STAY in the ghost's dark red ink: 5x5 letters, each with a drip running down
const GLYPHS = {
  S: ['####', '#...', '####', '...#', '####'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..'],
  A: ['.##.', '#..#', '####', '#..#', '#..#'],
  Y: ['#...#', '.#.#.', '..#..', '..#..', '..#..'],
};
const SCRAWL_W = 23, SCRAWL_H = 8;
const SCRAWL_TEX = tex(SCRAWL_W, SCRAWL_H, (g) => {
  const c = '#a8443c', d = '#6e2824';
  let x = 1;
  for (const ch of SCRAWL.text) {
    const rows = GLYPHS[ch];
    rows.forEach((row, y) => [...row].forEach((v, i) => { if (v === '#') px(g, c, x + i, y + 1); }));
    const drip = x + (ch === 'T' || ch === 'Y' ? 2 : rows[0].length - 1);
    px(g, d, drip, 6, 1, ch === 'A' ? 2 : 1);
    x += rows[0].length + 1;
  }
});
// a long figure's shadow: a head and a body, soft at the edges
const SHADOW_TEX = canvasTexture(32, 64, (g) => {
  const blob = (x, y, r, a) => {
    const grad = g.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, `rgba(3,2,6,${a})`); grad.addColorStop(0.6, `rgba(3,2,6,${a * 0.7})`); grad.addColorStop(1, 'rgba(3,2,6,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 32, 64);
  };
  blob(16, 40, 16, 0.95); // body
  blob(16, 14, 9, 0.95); // head
});

export function addAnomalies(floors) {
  const f3 = floors[3].group, f2 = floors[2].group;
  // V5 R34 props: the brass lock on the 313 nightstand drawer, the fuse box on the 213 back wall
  f3.add(box(0.1, 0.08, 0.02, 0, { x: 2.2, y: 0.32, z: 0.56, mat: new THREE.MeshLambertMaterial({ color: 0xd2a64a, emissive: 0x3a2a08 }) }));
  f2.add(box(0.46, 0.56, 0.12, 0, { x: 6.0, y: 1.0, z: 0.06, mat: L(0x5a6066) }));
  f2.add(box(0.4, 0.5, 0.02, 0, { x: 6.0, y: 1.03, z: 0.13, mat: L(0x6e757c) }));
  for (let i = 0; i < 4; i++) f2.add(box(0.05, 0.1, 0.03, 0, { x: 5.88 + i * 0.08, y: 1.25, z: 0.15, mat: L(i === 2 ? 0xa8443c : 0x2a2d30) }));
  f2.add(box(0.12, 0.04, 0.02, 0, { x: 6.0, y: 1.42, z: 0.15, mat: new THREE.MeshBasicMaterial({ color: 0xffcc55 }) })); // warning label
  // 313 clock: the second hand turns about the middle of the face (which faces into the room, +x)
  const clockHand = new THREE.Group();
  clockHand.position.set(0.072, 1.95, 3.3);
  const hand = box(0.006, 0.13, 0.012, 0, { mat: new THREE.MeshBasicMaterial({ color: HALLOWEEN.blood }) });
  clockHand.add(hand);
  clockHand.rotation.x = -Math.PI / 2; // starts pointing at 3, like the old painted hand
  f3.add(clockHand);
  // 213 mirror: the reflection is a picture on the glass
  const mirrorMat = new THREE.MeshBasicMaterial({ map: MIRROR_TEX.you, transparent: true, opacity: 0 });
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.82), mirrorMat);
  mirror.rotation.y = Math.PI / 2;
  mirror.position.set(0.085, 1.75, MIRROR.z);
  f2.add(mirror);
  // 213 back wall: the writing
  const scrawlMat = new THREE.MeshBasicMaterial({ map: SCRAWL_TEX, transparent: true, opacity: 0, depthWrite: false });
  const scrawl = new THREE.Mesh(new THREE.PlaneGeometry(SCRAWL.w, SCRAWL.w * SCRAWL_H / SCRAWL_W), scrawlMat);
  scrawl.position.set(SCRAWL.x, SCRAWL.y, SCRAWL.z + 0.03);
  f2.add(scrawl);
  // the shadow that crosses the floor by itself (one mesh, moved between floors)
  const shadowMat = new THREE.MeshBasicMaterial({ map: SHADOW_TEX, transparent: true, opacity: 0, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.0), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 2;
  return { clockHand, mirror, mirrorMat, mirrorTex: MIRROR_TEX, scrawl, scrawlMat, shadow, shadowMat };
}
