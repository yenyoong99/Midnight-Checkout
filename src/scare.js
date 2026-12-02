import { T } from './timing.js';

// Full-screen pixel ghost face, shown once per run while the machine is in `scare`.
// Never white, opacity ramps >= 300 ms, no shake or lunge with reduced motion.

const TONES = ['#1d1b25', '#353341', '#55536a', '#7d7b90', '#a3a1b4', '#bdbccb'];
const VOID = '#050407';
const BAYER = [[0, 2], [3, 1]];

function drawFace(g, w, h, frame) {
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2 - 1;
  const m = Math.min(w, h);
  // skin: elliptical shading with 2x2 ordered dither for a pixel look
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / (m * 0.58);
      const dy = (y - cy) / (m * 0.62);
      const d = Math.hypot(dx, dy);
      const v = (1 - d) * 7 + BAYER[y % 2][x % 2] * 0.25;
      const i = Math.max(0, Math.min(TONES.length - 1, Math.floor(v)));
      g.fillStyle = TONES[i];
      g.fillRect(x, y, 1, 1);
    }
  }
  const u = m / 40;
  const R = (x, y, ww, hh, c) => { g.fillStyle = c; g.fillRect(Math.round(cx + x * u), Math.round(cy + y * u), Math.max(1, Math.round(ww * u)), Math.max(1, Math.round(hh * u))); };

  // brow shadow and eye voids
  for (const s of [-1, 1]) {
    const ex = s * 8 - 3.5;
    R(ex - 1, -10, 9, 1, TONES[2]);
    R(ex, -9, 7, 11, VOID);
    R(ex, -9, 1, 1, TONES[3]); R(ex + 6, -9, 1, 1, TONES[3]); // ragged corners
    if (frame < 2) R(ex + 3, -3, 1, 1, '#cfdbe6'); // pupils vanish at full scream
    // drips
    R(ex + 1, 2, 1, 4 + (s > 0 ? 2 : 0), VOID);
    R(ex + 4, 2, 1, 7, VOID);
    R(ex + 6, 2, 1, 3, VOID);
  }
  // nose slits
  R(-2, 4, 1, 2, TONES[1]); R(1, 4, 1, 2, TONES[1]);
  // mouth: slit -> open -> torn wide
  if (frame === 0) R(-5, 9, 10, 1, VOID);
  if (frame === 1) { R(-5, 8, 10, 4, VOID); R(-4, 12, 8, 1, VOID); }
  if (frame === 2) {
    R(-6, 7, 12, 10, VOID);
    R(-5, 17, 10, 2, VOID);
    R(-7, 9, 1, 6, VOID); R(6, 9, 1, 6, VOID);
    R(-3, 10, 6, 5, '#140b10');
    // cracks from the mouth corners
    R(-9, 6, 2, 1, TONES[1]); R(-11, 5, 2, 1, TONES[1]); R(7, 6, 2, 1, TONES[1]); R(9, 4, 2, 1, TONES[1]);
  }
}

export function createScare({ root, canvas, getScale }) {
  const g = canvas.getContext('2d');
  let raf = 0;
  let start = 0;
  let frame = -1;
  let size = { w: 0, h: 0 };

  function fit() {
    const r = root.getBoundingClientRect();
    const W = Math.max(1, r.width), H = Math.max(1, r.height);
    const base = 40;
    const w = W >= H ? Math.round(base * W / H) : base;
    const h = W >= H ? base : Math.round(base * H / W);
    if (w !== size.w || h !== size.h) { canvas.width = w; canvas.height = h; size = { w, h }; frame = -1; }
  }
  const paint = (f) => { if (f !== frame) { frame = f; drawFace(g, size.w, size.h, f); } };

  function hide() {
    cancelAnimationFrame(raf);
    raf = 0;
    root.classList.remove('on');
    root.style.opacity = '0';
    canvas.style.transform = '';
  }

  function play() {
    hide();
    fit();
    const reduced = getScale() < 0.1;
    const dark = reduced ? 0 : T.scareDark;
    const fin = T.scareIn;
    const hold = reduced ? 700 : T.scareHold;
    const fout = reduced ? 300 : T.scareOut;
    paint(reduced ? 2 : 0);
    root.classList.add('on');
    start = performance.now();
    const tick = (now) => {
      const t = now - start;
      let o = 0, s = 1, jx = 0, jy = 0;
      if (t < dark) {
        o = 0;
      } else if (t < dark + fin) {
        const p = (t - dark) / fin;
        o = p;
        if (!reduced) { s = 0.55 + 0.57 * (1 - (1 - p) ** 3); paint(p < 0.5 ? 0 : 1); }
      } else if (t < dark + fin + hold) {
        o = 1;
        if (!reduced) {
          s = 1.12 + 0.03 * ((t - dark - fin) / hold);
          paint(2);
          const k = Math.floor(t / 40);
          jx = ((k * 7) % 5 - 2) * 0.35;
          jy = ((k * 11) % 5 - 2) * 0.35;
        }
      } else if (t < dark + fin + hold + fout) {
        const p = (t - dark - fin - hold) / fout;
        o = 1 - p;
        if (!reduced) s = 1.15 + 0.15 * p;
      } else {
        hide();
        return;
      }
      root.style.opacity = o.toFixed(3);
      canvas.style.transform = `translate(${jx}%, ${jy}%) scale(${s.toFixed(3)})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  return {
    update({ state }) {
      if (state === 'scare') play();
      else if (raf || root.classList.contains('on')) hide();
    },
  };
}
