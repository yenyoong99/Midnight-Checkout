// Tunable numbers for movement, camera and rendering. Units: metres-ish room units (rooms are 7 x 7 tiles), ms, px.
export const CONFIG = {
  tile: 1, // story grid cell: "one grid cell behind the Player"
  nav: { cell: 0.25 },
  player: { radius: 0.28, walk: 2.6, sneak: 1.2, accel: 16, decel: 22, scripted: 2.4 },
  ghost: { radius: 0.42, glide: 2.2, drift: 1.5 },
  cat: { radius: 0.18, trot: 1.6 },
  flash: { capacity: 75, range: 5, half: 0.42 }, // seconds of light per battery; beam length and half-angle
  noise: { step: 2.4, sneakStep: 0.6, stride: 0.6, click: 1.0 }, // how far footsteps and clicks carry
  interact: { range: 0.8 },
  camera: {
    zoom: 1.22, // follow zoom during play (1 = whole room); reduced motion always uses 1
    scareZoom: 1.4,
    tau: 160, // easing time constant
    margin: 26, // px kept between must-see objects and the free-area edge
  },
  render: { pixel: 'auto' }, // CSS px per render pixel, or 'auto'
  // V5 difficulty (Hunt mode): three candles, a checkout deadline in real ms, a short grace after each hit
  hunt: { lives: 3, deadline: 12 * 60 * 1000, grace: 2500, warnAt: 2 * 60 * 1000 },
  fallback: 6000, // ms before a walk-driven story step advances without the world (tests, stuck paths)
};
