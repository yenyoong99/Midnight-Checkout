// Models for the extra ghosts (R13.2) and the flashlight beam (R15.1). Boxes and pixel textures only.
import * as THREE from 'three';
import { box, L, canvasTexture, nearest, px, makeActor, makeBlobTexture } from './scene-build.js';
import { PLAYER } from './rules.js';

function fadeable(group) {
  const mats = [];
  group.traverse((o) => { if (o.material && !mats.includes(o.material)) mats.push(o.material); });
  let last = -1;
  return (o) => {
    if (o === last) return;
    last = o;
    for (const m of mats) { m.transparent = true; m.opacity = o * (m.userData.base ?? 1); m.depthWrite = o > 0.9; }
  };
}

// Floater: a classic Halloween sheet with a ragged hem and two holes for eyes
export function makeFloater() {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);
  const sheet = new THREE.MeshLambertMaterial({ color: 0xe9e6f0, emissive: 0x6d6a80, emissiveIntensity: 0.8 });
  inner.add(box(0.5, 0.42, 0.5, 0, { y: 0.55, mat: sheet }));
  inner.add(box(0.66, 0.4, 0.62, 0, { y: 0.2, mat: sheet }));
  for (const [x, z, h] of [[-0.27, 0.25, 0.22], [0.0, 0.29, 0.16], [0.27, 0.25, 0.24], [-0.28, -0.25, 0.18], [0.28, -0.24, 0.2], [0, -0.29, 0.14]]) {
    inner.add(box(0.14, h, 0.1, 0, { x, y: 0.2 - h, z, mat: sheet }));
  }
  const holes = new THREE.MeshBasicMaterial({ color: 0x050407 });
  inner.add(box(0.09, 0.12, 0.02, 0, { x: -0.1, y: 0.68, z: 0.255, mat: holes }), box(0.09, 0.12, 0.02, 0, { x: 0.1, y: 0.68, z: 0.255, mat: holes }));
  inner.add(box(0.12, 0.06, 0.02, 0, { y: 0.52, z: 0.255, mat: holes }));
  return { group, inner, setOpacity: fadeable(group) };
}

// Watcher: a tall, thin figure in black with a pale face and no eyes
export function makeWatcher() {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);
  const robe = new THREE.MeshLambertMaterial({ color: 0x0f0c12, emissive: 0x1a1022, emissiveIntensity: 1 });
  const skin = new THREE.MeshLambertMaterial({ color: 0xcfc8c0, emissive: 0x3a3436 });
  inner.add(box(0.46, 1.7, 0.3, 0, { mat: robe }));
  inner.add(box(0.52, 0.12, 0.34, 0, { y: 1.6, mat: robe }));
  for (const s of [-1, 1]) inner.add(box(0.1, 1.25, 0.12, 0, { x: s * 0.31, y: 0.35, mat: robe }), box(0.08, 0.14, 0.1, 0, { x: s * 0.31, y: 0.22, mat: skin }));
  inner.add(box(0.26, 0.34, 0.24, 0, { y: 1.72, mat: skin }));
  const sockets = new THREE.MeshBasicMaterial({ color: 0x050407 });
  inner.add(box(0.06, 0.07, 0.02, 0, { x: -0.06, y: 1.88, z: 0.121, mat: sockets }), box(0.06, 0.07, 0.02, 0, { x: 0.06, y: 1.88, z: 0.121, mat: sockets }));
  return { group, inner, setOpacity: fadeable(group) };
}

// V5 4F: a masked dancer from the 1987 ball, in a long gown, a white mask and a witch's hat
export function makeDancer() {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);
  const gown = new THREE.MeshLambertMaterial({ color: 0x3a1430, emissive: 0x1a0612, emissiveIntensity: 1 });
  const mask = new THREE.MeshLambertMaterial({ color: 0xf0e8d8, emissive: 0x3a3436 });
  inner.add(box(0.6, 1.0, 0.5, 0, { mat: gown }), box(0.4, 0.6, 0.3, 0, { y: 1.0, mat: gown }));
  for (const s of [-1, 1]) inner.add(box(0.1, 0.55, 0.12, 0, { x: s * 0.27, y: 1.0, mat: gown }), box(0.1, 0.1, 0.1, 0, { x: s * 0.27, y: 0.92, mat: new THREE.MeshLambertMaterial({ color: 0xe8e2d6 }) }));
  inner.add(box(0.28, 0.32, 0.26, 0, { y: 1.6, mat: mask }));
  inner.add(box(0.5, 0.05, 0.5, 0, { y: 1.92, mat: L(0x140f18) }), box(0.2, 0.32, 0.2, 0, { y: 1.96, mat: L(0x140f18) }));
  const eyes = new THREE.MeshBasicMaterial({ color: 0x050407 });
  inner.add(box(0.07, 0.05, 0.02, 0, { x: -0.07, y: 1.74, z: 0.131, mat: eyes }), box(0.07, 0.05, 0.02, 0, { x: 0.07, y: 1.74, z: 0.131, mat: eyes }));
  return { group, inner, setOpacity: fadeable(group) };
}

// Mimic: your own model, without a shadow; its eyes glow white in the flashlight
export function makeMimic() {
  const a = makeActor(PLAYER, makeBlobTexture());
  a.blob.visible = false;
  a.eyeMat.emissive.set(0xffffff);
  return { group: a.group, inner: a.inner, eyeMat: a.eyeMat, setOpacity: fadeable(a.group) };
}

const CONE = canvasTexture(32, 64, (g, w, h) => {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = y / (h - 1), u = Math.abs(x / (w - 1) - 0.5) * 2;
    const a = Math.max(0, 1 - u / Math.max(0.08, v)) * (1 - v) ** 0.7;
    const k = (y * w + x) * 4;
    img.data[k] = 255; img.data[k + 1] = 236; img.data[k + 2] = 200; img.data[k + 3] = Math.round(a * 160);
  }
  g.putImageData(img, 0, 0);
});
export function makeBeam(scene) {
  const light = new THREE.SpotLight(0xfff0d0, 0, 7, 0.5, 0.5, 1.2);
  scene.add(light, light.target);
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5), new THREE.MeshBasicMaterial({ map: CONE, transparent: true, opacity: 0, depthWrite: false }));
  decal.rotation.x = -Math.PI / 2;
  decal.renderOrder = 4;
  scene.add(decal);
  return { light, decal };
}

export const makeNote = () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), new THREE.MeshBasicMaterial({ map: nearest(canvasTexture(8, 6, (g) => {
    px(g, '#e8d6b2', 0, 0, 8, 6); px(g, '#1f3d52', 1, 1, 5, 1); px(g, '#1f3d52', 1, 3, 6, 1); px(g, '#c9b48d', 0, 5, 8, 1);
  })) }));
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = 0.3;
  return m;
};
