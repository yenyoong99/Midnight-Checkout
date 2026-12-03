// Hotel Midnight layout shared by the scene (drawing) and the world (collision, paths, triggers). No Three.js here.
export const ROOM = 7;
export const WALL_H = 3;
export const FH = 3.6;
export const floorY = (f) => (f - 3) * FH;

// Doors in the back wall (z = 0)
export const D3 = { x0: 4.3, x1: 5.9, h: 2.2 }; // Room 313
export const D3_CX = (D3.x0 + D3.x1) / 2;
export const HOLE = { x: 5.5, z: 1.8, s: 1.25 }; // 313 floor hole, 213 landing spot
export const D2 = { x0: 1.0, x1: 2.6, h: 2.2 }; // Room 213
export const DS = { x0: 0.5, x1: 1.7, h: 2.2 }; // Lobby stair door
export const DB4 = { x0: 3.0, x1: 4.6, h: 2.4 }; // V5 4F Ballroom: double door to the stairs
export const DF = { x0: 4.3, x1: 6.1, h: 2.4 }; // Lobby front door
export const LADDER0 = { x0: 0.6, x1: 1.4, h: 2.6 }; // V5.4b B1 Archive: the ladder up to the lobby hatch (no doorway)
export const HATCH1 = [0.35, 1.3, 1.15, 2.05]; // the hatch in the lobby floor, beside the stair door
export const DOORS = { 4: [DB4], 3: [D3], 2: [D2], 1: [DS, DF], 0: [] };

// Solid furniture footprints [x0, z0, x1, z1]. `tall` blocks the ghost's line of sight.
export const FURNITURE = {
  // V5.4b B1 Archive: the boiler, filing cabinets along the side wall, the records desk, crates; the ladder is on the back wall
  0: [
    { id: 'boiler', r: [4.8, 0.15, 6.7, 1.7], tall: true },
    { id: 'cabinets', r: [0.1, 2.6, 0.75, 6.5], tall: true },
    { id: 'records', r: [2.9, 5.7, 4.7, 6.5] },
    { id: 'crates', r: [5.7, 5.3, 6.7, 6.7], tall: true },
  ],
  // V5 4F Ballroom: bandstand in the far corner, gramophone table, punch table, a frozen couple; the dance floor stays clear
  4: [
    { id: 'bandstand', r: [0.1, 5.0, 1.7, 6.9], tall: true },
    { id: 'gramophone', r: [0.25, 0.3, 0.95, 0.95] },
    { id: 'punch', r: [5.5, 0.25, 6.7, 0.85] },
    { id: 'couple', r: [5.9, 5.7, 6.6, 6.4], tall: true },
  ],
  3: [
    { id: 'bed', r: [0.1, 0.1, 1.8, 2.65] },
    { id: 'nightstand', r: [1.95, 0.1, 2.45, 0.55] },
    { id: 'wardrobe', r: [2.6, 0.0, 3.7, 0.6], tall: true },
    { id: 'table', r: [2.55, 4.0, 3.65, 4.8] },
  ],
  2: [
    { id: 'tub', r: [0.15, 4.0, 1.45, 6.4] },
    { id: 'chair', r: [4.66, 5.66, 5.34, 6.36] },
    { id: 'lamp', r: [5.95, 5.35, 6.45, 5.85] },
  ],
  1: [
    { id: 'desk', r: [1.27, 2.3, 2.23, 5.7] },
    { id: 'plant', r: [6.15, 6.05, 6.65, 6.55] },
    // Halloween: jack-o'-lanterns either side of the front door, against the wall, clear of every path
    { id: 'pumpkinL', r: [3.75, 0.1, 4.15, 0.5] },
    { id: 'pumpkinR', r: [6.25, 0.1, 6.65, 0.5] },
  ],
};

// Halloween decorations [x, y, z] (R26). Everything sits on furniture, on walls, or in the two lobby
// corners listed above, so no decoration changes where you can walk.
export const DECOR = {
  pumpkin313: [3.42, 0.5, 4.18], // on the low table, next to the lamp
  garland313: { x0: 0.3, x1: 1.7, y: 2.35 }, // paper bats above the bed (back wall)
  pumpkin213: [5.0, 0.53, 5.98], // on the chair that faces the wall
  candles213: [1.2, 0.72, 4.25], // on the rim of the tub
  web213: [0.02, 2.45, 0.45], // cobweb, side wall by the door corner
  pumpkins1: [[3.95, 0, 0.3], [6.45, 0, 0.3]],
  candy1: [1.75, 1.06, 5.25], // basket on the front desk
  bunting1: { z0: 2.5, z1: 5.5, y: 2.3 }, // pennants above the desk (side wall)
};

// Walkable area: side wall at x = 0, back wall at z = 0, open front edges kept off the rim.
// z may go slightly below 0 only inside an open doorway.
export const BOUNDS = [0, -0.45, 6.85, 6.85];

// V5 R35 4F dance floor: 4 x 4 tiles (rows A-D away from the door, columns 1-4 from the side wall).
// The last dance is five tiles in a row of neighbours, so walking straight from one to the next never crosses another.
export const DANCE = { x0: 1.9, z0: 1.8, size: 0.8, n: 4, steps: [13, 9, 10, 6, 2] };
export const tileAt = (x, z) => {
  const c = Math.floor((x - DANCE.x0) / DANCE.size), r = Math.floor((z - DANCE.z0) / DANCE.size);
  return c >= 0 && c < DANCE.n && r >= 0 && r < DANCE.n ? r * DANCE.n + c : -1;
};
export const tileName = (i) => `${'ABCD'[Math.floor(i / DANCE.n)]}${(i % DANCE.n) + 1}`;
export const tileCentre = (i) => [DANCE.x0 + ((i % DANCE.n) + 0.5) * DANCE.size, DANCE.z0 + (Math.floor(i / DANCE.n) + 0.5) * DANCE.size];

// Named points
export const SPOTS = {
  start4: [3.8, 1.2],
  start0: [1.0, 0.8],
  boiler0: [5.75, 2.25],
  ghost0: [3.6, 2.6],
  hatch1: [0.75, 2.3],
  out4: [3.8, -1.6],
  start3: [D3_CX, 3.4],
  ghostOutside3: [D3_CX, -1.4],
  doorFront3: [D3_CX, 0.55],
  ghostDoor3: [D3.x0 + 0.45, 0.55],
  ghostBack3: [4.6, 2.75],
  hole: [HOLE.x, HOLE.z],
  land2: [HOLE.x, HOLE.z],
  guard2: [1.8, 1.15],
  doorFront2: [1.8, 0.5],
  exit2: [1.8, -0.2],
  out2: [1.8, -1.5],
  wander2: [[5.0, 3.2], [4.3, 4.9], [3.3, 2.6]],
  ghostDash2: [2.2, 1.0],
  stair1: [1.1, -0.4],
  stairIn1: [1.1, 1.0],
  deskFront1: [2.95, 4.0],
  frontDoor1: [5.2, 0.6],
  out1: [5.2, -1.7],
  outroGhost3: [4.6, 2.8],
  // R27.4/27.5: the black cat sits here on each floor, and leads you to its spot
  catSit: { 0: [5.0, 2.6], 4: [6.3, 3.2], 3: [3.95, 5.75], 2: [3.4, 4.7], 1: [3.1, 5.9] },
  catSpot: { 0: [5.0, 2.6], 4: [2.1, 6.35], 3: [2.08, 1.95], 2: [4.68, 0.42], 1: [2.1, 0.88] }, // lobby: under the portrait, clear of the chandelier
};

// Trigger zones [x0, z0, x1, z1]
export const ZONES = {
  door3: [D3.x0, -1, D3.x1, 0.95],
  exit2: [D2.x0, -1, D2.x1, 0.22],
};
export const GUARD_RADIUS = 1.7; // 213: walking this close to the guarding ghost counts as walking to the door

// R15.2 hiding places: where you crouch, per floor (you come back out where you went in)
export const HIDES = {
  wardrobe: { floor: 3, object: 'wardrobe', at: [3.15, 0.3], label: 'Hide inside' },
  tub: { floor: 2, object: 'tub', at: [0.8, 5.2], label: 'Hide in the black water' },
  desk: { floor: 1, object: 'desk', at: [1.75, 4.0], label: 'Hide under the desk' },
};
export const FALSE_NOTE = [4.35, 5.85]; // where the Mimic leaves its note

export const inRect = ([x0, z0, x1, z1], x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
