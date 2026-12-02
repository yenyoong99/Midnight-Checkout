import * as THREE from 'three';
import { T } from './timing.js';
import { PLAYER, GHOST, blocksActor } from './rules.js';

const C = {
  bg: 0x151319, wall: 0x382e3b, paper: 0xe8d6b2, cold: 0xa8dbe8, stamp: 0xa8443c,
};

// Room: x 0..7 (side wall at x=0, left on screen), z 0..7 (back wall at z=0, right on screen).
const DOOR = { x0: 4.3, x1: 5.9, h: 2.2 };
const DOOR_CX = (DOOR.x0 + DOOR.x1) / 2;
const START = {
  player: new THREE.Vector3(DOOR_CX, 0, 3.4),
  ghost: new THREE.Vector3(4.72, 0, 4.4),
};
const YAW_DOOR = Math.PI;       // facing -z, toward the door
const YAW_CAMERA = Math.PI / 4; // facing the camera so eyes read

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

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSpillTexture() {
  return canvasTexture(64, (g, s) => {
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
  return canvasTexture(64, (g, s) => {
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
  let tagY;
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
    tagY = 2.05;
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
    tagY = 2.6;
  }
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(kind === PLAYER ? 1.0 : 1.35, kind === PLAYER ? 1.0 : 1.35),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.045;
  blob.renderOrder = 3;
  group.add(blob);
  return { kind, group, inner, mats, blob, tagY, hop: 0, walking: false };
}

function setOpacity(actor, o) {
  for (const m of actor.mats) { m.transparent = o < 1; m.opacity = o; }
  actor.blob.material.opacity = o;
}

export function createScene({ container, getScale }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' });
  } catch {
    return { ok: false, update() {}, resize() {} };
  }
  renderer.setClearColor(C.bg);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'A miniature room with a door, a bed, a rug and a table');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 80);
  const target = new THREE.Vector3(3.5, 0.8, 3.0);
  camera.position.copy(target).add(new THREE.Vector3(1, 0.95, 1).normalize().multiplyScalar(30));
  camera.lookAt(target);
  camera.updateMatrixWorld();

  // ---- lights
  scene.add(new THREE.AmbientLight(0x9a8bab, 1.3));
  const key = new THREE.DirectionalLight(0xd9c7e6, 1.0);
  key.position.set(-2, 8, 9);
  scene.add(key);
  const lampLight = new THREE.PointLight(0xffb868, 9, 9, 1.3);
  lampLight.position.set(3.1, 1.3, 4.4);
  scene.add(lampLight);
  const coldLight = new THREE.PointLight(C.cold, 0, 10, 1.2);
  coldLight.position.set(DOOR_CX, 1.5, 0.9);
  scene.add(coldLight);
  const LAMP_BASE = 9;
  const COLD_MAX = 16;

  // ---- table base, floor, walls
  const L = (c) => new THREE.MeshLambertMaterial({ color: c });
  scene.add(box(8.4, 0.3, 11.2, 0x201b24, { x: 3.5, y: -0.6, z: 2.5 }));
  for (let i = 0; i < 7; i++) {
    scene.add(box(7, 0.3, 1, 0, { x: 3.5, y: -0.3, z: i + 0.5, mat: L(i % 2 ? 0x45353f : 0x4b3b46) }));
  }
  const wallMat = L(C.wall);
  const capMat = L(0x4c3f50);
  const trimMat = L(0x241d27);
  const H = 3;
  // side wall x=0
  scene.add(box(0.25, H, 7, 0, { x: -0.125, z: 3.5, mat: wallMat }));
  scene.add(box(0.27, 0.07, 7.27, 0, { x: -0.125, y: H, z: 3.5 - 0.0, mat: capMat }));
  // back wall z=0, with a doorway
  const backSeg = (x0, x1, y0, y1) => {
    const cx = (x0 + x1) / 2;
    scene.add(box(x1 - x0, y1 - y0, 0.25, 0, { x: cx, y: y0, z: -0.125, mat: wallMat }));
    scene.add(box(x1 - x0, 0.07, 0.27, 0, { x: cx, y: y1, z: -0.125, mat: capMat }));
  };
  backSeg(-0.25, DOOR.x0, 0, H);
  backSeg(DOOR.x1, 7, 0, H);
  backSeg(DOOR.x0, DOOR.x1, DOOR.h, H);
  // baseboards
  scene.add(box(0.07, 0.2, 7, 0, { x: 0.035, z: 3.5, mat: trimMat }));
  scene.add(box(DOOR.x0, 0.2, 0.07, 0, { x: DOOR.x0 / 2, z: 0.035, mat: trimMat }));
  scene.add(box(7 - DOOR.x1, 0.2, 0.07, 0, { x: (DOOR.x1 + 7) / 2, z: 0.035, mat: trimMat }));
  // door frame
  scene.add(box(0.1, DOOR.h + 0.1, 0.32, 0, { x: DOOR.x0 - 0.05, z: -0.1, mat: trimMat }));
  scene.add(box(0.1, DOOR.h + 0.1, 0.32, 0, { x: DOOR.x1 + 0.05, z: -0.1, mat: trimMat }));
  scene.add(box(DOOR.x1 - DOOR.x0 + 0.2, 0.1, 0.32, 0, { x: DOOR_CX, y: DOOR.h, z: -0.1, mat: trimMat }));

  // window on the side wall (dim, so the door light stays the coldest thing)
  const winMat = new THREE.MeshBasicMaterial({ color: 0x34415f });
  const win = box(0.06, 1.1, 1.5, 0, { x: 0.03, y: 1.2, z: 4.9, mat: winMat });
  scene.add(win);
  scene.add(box(0.08, 1.1, 0.08, 0, { x: 0.05, y: 1.2, z: 4.9, mat: trimMat }));
  scene.add(box(0.08, 0.08, 1.5, 0, { x: 0.05, y: 1.71, z: 4.9, mat: trimMat }));
  scene.add(box(0.07, 0.2, 0.2, 0, { x: 0.05, y: 1.95, z: 5.35, mat: new THREE.MeshBasicMaterial({ color: 0x8e9bbb }) }));

  // ---- outside: porch + cold backdrop
  const porchMat = new THREE.MeshBasicMaterial({ color: C.cold, transparent: true, opacity: 0, depthWrite: false });
  const porch = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.0), porchMat);
  porch.rotation.x = -Math.PI / 2;
  porch.position.set(DOOR_CX - 0.9, 0.02, -1.5);
  porch.renderOrder = 1;
  scene.add(porch);

  // ---- door leaf (hinge on the left jamb, swings into the room, away from the ghost)
  const hinge = new THREE.Group();
  hinge.position.set(DOOR.x0, 0, -0.12);
  const leafMat = L(0x6a4a3c);
  const leaf = box(DOOR.x1 - DOOR.x0 - 0.04, DOOR.h - 0.02, 0.12, 0, { x: (DOOR.x1 - DOOR.x0) / 2, mat: leafMat });
  hinge.add(leaf);
  const panelMat = L(0x573b30);
  for (const py of [0.2, 1.2]) {
    hinge.add(box(0.5, 0.8, 0.14, 0, { x: 0.45, y: py, mat: panelMat }));
    hinge.add(box(0.5, 0.8, 0.14, 0, { x: 1.1, y: py, mat: panelMat }));
  }
  hinge.add(box(0.1, 0.1, 0.2, 0, { x: 1.45, y: 1.0, mat: new THREE.MeshLambertMaterial({ color: 0xd2a64a, emissive: 0x3a2a08 }) }));
  scene.add(hinge);

  // ---- furniture
  const rugA = box(3.4, 0.02, 2.4, 0, { x: 3.1, z: 4.4, mat: L(0x5e3340) });
  const rugB = box(2.9, 0.025, 1.9, 0, { x: 3.1, z: 4.4, mat: L(0x7a4a4c) });
  scene.add(rugA, rugB);
  // bed against the side wall, head in the corner
  scene.add(box(1.7, 0.35, 2.5, 0, { x: 0.95, y: 0, z: 1.4, mat: L(0x5b4038) }));
  scene.add(box(1.6, 0.25, 2.3, 0, { x: 0.95, y: 0.35, z: 1.45, mat: L(0xb9a38a) }));
  scene.add(box(1.62, 0.12, 1.5, 0, { x: 0.95, y: 0.6, z: 1.95, mat: L(0x4f5d7a) }));
  scene.add(box(1.2, 0.14, 0.5, 0, { x: 0.95, y: 0.6, z: 0.5, mat: L(0xe4d9c6) }));
  scene.add(box(1.7, 0.8, 0.12, 0, { x: 0.95, y: 0, z: 0.2, mat: L(0x4a332d) }));
  // low table + lamp
  const tableMat = L(0x6b4a3a);
  scene.add(box(1.1, 0.1, 0.8, 0, { x: 3.1, y: 0.4, z: 4.4, mat: tableMat }));
  for (const [dx, dz] of [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]]) {
    scene.add(box(0.1, 0.4, 0.1, 0, { x: 3.1 + dx, z: 4.4 + dz, mat: tableMat }));
  }
  scene.add(box(0.2, 0.12, 0.2, 0, { x: 3.1, y: 0.5, z: 4.4, mat: L(0x2a2024) }));
  scene.add(box(0.34, 0.3, 0.34, 0, { x: 3.1, y: 0.62, z: 4.4, mat: new THREE.MeshBasicMaterial({ color: 0xffd08a }) }));

  // ---- light spill on the floor
  const spillTex = makeSpillTexture();
  const spillGeo = new THREE.BufferGeometry();
  const sz = 4.8;
  const verts = [
    DOOR.x0, 0, 0.0, DOOR.x1, 0, 0.0,
    DOOR.x1 + 1.3, 0, sz, DOOR.x0 - 1.3, 0, sz,
  ];
  spillGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  spillGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  spillGeo.setIndex([0, 2, 1, 0, 3, 2]);
  const spillMat = new THREE.MeshBasicMaterial({ map: spillTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const spill = new THREE.Mesh(spillGeo, spillMat);
  spill.position.y = 0.035;
  spill.renderOrder = 2;
  scene.add(spill);

  // ---- barrier (shows only when the TENANT is stopped)
  const barrierMat = new THREE.MeshBasicMaterial({ color: C.stamp, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const barrier = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.x1 - DOOR.x0, DOOR.h), barrierMat);
  barrier.position.set(DOOR_CX, DOOR.h / 2, 0.02);
  barrier.renderOrder = 4;
  scene.add(barrier);

  // ---- actors and lease tag
  const blobTex = makeBlobTexture();
  const actors = { [PLAYER]: makeActor(PLAYER, blobTex), [GHOST]: makeActor(GHOST, blobTex) };
  scene.add(actors[PLAYER].group, actors[GHOST].group);
  const tag = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.38, 0.05),
    new THREE.MeshBasicMaterial({ color: C.paper, transparent: true }),
  );
  tag.visible = false;
  scene.add(tag);
  const tagState = { owner: null, from: null, to: null, p: 1 };

  // ---- animation list
  let anims = [];
  const tween = ({ dur, delay = 0, ease = lin, update, done }) => {
    const s = getScale();
    anims.push({ t: -delay * s, dur: Math.max(1, dur * s), ease, update, done });
  };

  // ---- state application
  function resetAll() {
    anims = [];
    hinge.rotation.y = 0;
    coldLight.intensity = 0;
    lampLight.intensity = LAMP_BASE;
    spillMat.opacity = 0;
    porchMat.opacity = 0;
    barrierMat.opacity = 0;
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      a.group.position.copy(START[k]);
      a.group.rotation.y = k === PLAYER ? YAW_DOOR : YAW_CAMERA;
      a.group.scale.setScalar(1);
      a.inner.position.y = 0;
      a.inner.scale.set(1, 1, 1);
      a.walking = false;
      setOpacity(a, 1);
    }
    actors[GHOST].group.visible = false;
    tag.visible = false;
    tagState.owner = null;
    tagState.p = 1;
  }

  function openDoor() {
    tween({ dur: T.doorSwing, ease: easeInOut, update: (p) => { hinge.rotation.y = -Math.PI / 2 * p; } });
    const ramp = T.doorSwing + 500;
    tween({
      dur: ramp, ease: easeInOut,
      update: (p) => {
        coldLight.intensity = COLD_MAX * p;
        spillMat.opacity = 0.85 * p;
        porchMat.opacity = 0.75 * p;
      },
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
    // player turns toward the camera with a small hop
    const y0 = p.group.rotation.y;
    tween({
      dur: 300, ease: easeOut,
      update: (t) => { p.group.rotation.y = angleLerp(y0, YAW_CAMERA, t); p.inner.position.y = Math.sin(t * Math.PI) * 0.18; },
    });
    // lamp dips and recovers over ~0.9 s (no flash)
    tween({ dur: 900, update: (t) => { lampLight.intensity = LAMP_BASE * (1 - 0.35 * Math.sin(t * Math.PI)); } });
  }

  function swapSigs(ctx) {
    const from = ctx.tenant === GHOST ? PLAYER : GHOST;
    const to = ctx.tenant;
    tagState.from = from; tagState.to = to; tagState.owner = null; tagState.p = 0;
    tween({
      dur: T.swap * 0.7, ease: easeInOut,
      update: (t) => { tagState.p = t; },
      done: () => { tagState.p = 1; tagState.owner = to; },
    });
    // both face the door and take separate lanes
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

  function escaping(ctx) {
    // Whoever holds TENANT walks to the door. blocksActor() decides what happens when they arrive.
    for (const k of [PLAYER, GHOST]) {
      if (blocksActor(ctx, k)) walkTo(actors[k], 0.62, T.ghostWalk, easeInOut);
    }
  }

  function bumped(ctx) {
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      if (blocksActor(ctx, k)) {
        // bounce back, barrier pulses for 600 ms
        tween({ dur: T.bounce, ease: easeOut, update: (t) => { barrierMat.opacity = 0.5 * Math.sin(t * Math.PI); a.inner.scale.set(1 + 0.12 * Math.sin(t * Math.PI), 1 - 0.1 * Math.sin(t * Math.PI), 1); } });
        walkTo(a, 2.0, T.bounce, easeOut);
      } else {
        // free to leave: walk through the door, fade on the porch
        const z0 = a.group.position.z;
        const z1 = -1.9;
        a.walking = true;
        tween({
          delay: T.playerDelay, dur: T.playerWalk, ease: lin,
          update: (t) => {
            a.group.position.z = lerp(z0, z1, t);
            a.inner.position.y = Math.abs(Math.sin(t * 5.2 * 2.6)) * 0.08;
            const f = (a.group.position.z - -0.4) / -1.4;
            setOpacity(a, 1 - Math.min(1, Math.max(0, f)));
          },
          done: () => { a.walking = false; a.group.visible = false; },
        });
      }
    }
  }

  function update({ state, ctx }) {
    if (state === 'locked') { resetAll(); return; }
    if (state === 'unlocking') openDoor();
    if (state === 'writing') { tagState.owner = ctx.tenant; tag.visible = true; }
    if (state === 'ghost') ghostAppears();
    if (state === 'swapping') swapSigs(ctx);
    if (state === 'escaping') escaping(ctx);
    if (state === 'bumped') bumped(ctx);
  }

  // ---- sizing
  function fitCamera(aspect) {
    const pts = [
      [0, 3.1, 0], [7, 3.1, 0], [0, 3.1, 7], [7, 0, 7], [0, 0, 7], [7, 0, 0],
      [DOOR.x0 - 1.8, 0, -2.6], [DOOR.x1, 0, -2.6], [DOOR_CX, 3.0, 4.4], [-0.4, -0.7, 8], [7.4, -0.7, 8], [-0.4, -0.7, -1], [7.4, -0.7, -1],
    ];
    const inv = camera.matrixWorldInverse;
    const v = new THREE.Vector3();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y, z] of pts) {
      v.set(x, y, z).applyMatrix4(inv);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x);
      y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    const pad = 0.35;
    x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
    let w = x1 - x0;
    let h = y1 - y0;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    if (w / h < aspect) w = h * aspect; else h = w / aspect;
    camera.left = cx - w / 2; camera.right = cx + w / 2;
    camera.top = cy + h / 2; camera.bottom = cy - h / 2;
    camera.updateProjectionMatrix();
  }

  function resize() {
    const r = container.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    const pix = Math.max(2, Math.ceil(h / 250));
    renderer.setPixelRatio(1);
    renderer.setSize(Math.max(1, Math.floor(w / pix)), Math.max(1, Math.floor(h / pix)), false);
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    fitCamera(w / h);
  }
  new ResizeObserver(resize).observe(container);
  resize();
  resetAll();

  // ---- loop
  const tmp = new THREE.Vector3();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    const list = anims.slice();
    for (const a of list) {
      a.t += dt;
      if (a.t < 0) continue;
      const p = Math.min(1, a.t / a.dur);
      a.update(a.ease(p));
      if (p >= 1) {
        anims = anims.filter((x) => x !== a);
        a.done?.();
      }
    }
    const still = getScale() >= 0.1;
    const tsec = now / 1000;
    for (const k of [PLAYER, GHOST]) {
      const a = actors[k];
      if (!a.walking && still && k === GHOST && a.group.visible) a.inner.position.y = Math.sin(tsec * 2.2) * 0.05 + 0.05;
    }
    // lease tag follows its owner or arcs between the two
    if (tagState.owner || tagState.p < 1) {
      tag.visible = true;
      const head = (k, out) => out.set(actors[k].group.position.x, actors[k].tagY + actors[k].inner.position.y, actors[k].group.position.z);
      if (tagState.p < 1 && tagState.from) {
        const a = head(tagState.from, tmp).clone();
        const b = head(tagState.to, tmp).clone();
        tag.position.lerpVectors(a, b, easeInOut(tagState.p));
        tag.position.y += Math.sin(tagState.p * Math.PI) * 0.7;
      } else {
        head(tagState.owner, tag.position);
        if (still) tag.position.y += Math.sin(tsec * 3) * 0.05;
      }
      tag.rotation.y = still ? 0.6 + Math.sin(tsec * 1.5) * 0.35 : 0.6;
      tag.material.opacity = actors[tagState.owner || tagState.to || PLAYER].group.visible ? 1 : 0;
    } else {
      tag.visible = false;
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return { ok: true, update, resize, debug: { camera, actors, renderer } };
}
