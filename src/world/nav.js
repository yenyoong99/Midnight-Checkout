// Collision, grid pathfinding and line of sight. Manual movement and pathfinding use the same solid rectangles.
import { BOUNDS, DOORS, FURNITURE } from './layout.js';

// Solid rectangles for a floor: furniture plus back-wall segments; a door gap is solid unless open.
export function solidsFor(floor, openDoors = []) {
  const rects = FURNITURE[floor].map((f) => ({ r: f.r, tall: Boolean(f.tall), id: f.id }));
  const doors = [...DOORS[floor]].sort((a, b) => a.x0 - b.x0);
  let x = -1;
  for (const d of doors) {
    rects.push({ r: [x, -2, d.x0, 0], tall: true, id: 'wall' });
    if (!openDoors.includes(d)) rects.push({ r: [d.x0, -2, d.x1, 0], tall: true, id: 'door' });
    x = d.x1;
  }
  rects.push({ r: [x, -2, 9, 0], tall: true, id: 'wall' });
  return rects;
}

export function rectDist([x0, z0, x1, z1], x, z) {
  const dx = Math.max(x0 - x, 0, x - x1);
  const dz = Math.max(z0 - z, 0, z - z1);
  return Math.hypot(dx, dz);
}

// Push a circle out of bounds, rectangles and other circles. Returns the corrected position.
export function resolve(x, z, radius, rects, circles = [], bounds = BOUNDS) {
  for (let iter = 0; iter < 3; iter++) {
    x = Math.min(bounds[2] - radius, Math.max(bounds[0] + radius, x));
    z = Math.min(bounds[3] - radius, Math.max(bounds[1] + radius, z));
    for (const { r: [x0, z0, x1, z1] } of rects) {
      const cx = Math.min(x1, Math.max(x0, x));
      const cz = Math.min(z1, Math.max(z0, z));
      const dx = x - cx, dz = z - cz;
      const d = Math.hypot(dx, dz);
      if (d >= radius) continue;
      if (d > 1e-6) { x = cx + (dx / d) * radius; z = cz + (dz / d) * radius; continue; }
      // centre inside the rectangle: leave by the nearest side
      const out = [[x - x0, -1, 0], [x1 - x, 1, 0], [z - z0, 0, -1], [z1 - z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
      if (out[1]) x = out[1] < 0 ? x0 - radius : x1 + radius;
      else z = out[2] < 0 ? z0 - radius : z1 + radius;
    }
    for (const c of circles) {
      const dx = x - c.x, dz = z - c.z;
      const d = Math.hypot(dx, dz), min = radius + c.r;
      if (d >= min) continue;
      if (d < 1e-6) { x += min; continue; }
      x = c.x + (dx / d) * min;
      z = c.z + (dz / d) * min;
    }
  }
  return [x, z];
}

// Segment vs axis-aligned rectangle (slab test).
export function segmentHitsRect(ax, az, bx, bz, [x0, z0, x1, z1]) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t0 <= t1;
}

// Line of sight between two points: only tall solids block it.
export const lineOfSight = (a, b, rects) => !rects.some((s) => s.tall && segmentHitsRect(a[0], a[1], b[0], b[1], s.r));

export function createGrid(rects, radius, { cell = 0.25, bounds = BOUNDS } = {}) {
  const [bx0, bz0, bx1, bz1] = bounds;
  const cols = Math.ceil((bx1 - bx0) / cell);
  const rows = Math.ceil((bz1 - bz0) / cell);
  const cx = (i) => bx0 + (i + 0.5) * cell;
  const cz = (j) => bz0 + (j + 0.5) * cell;
  const freeAt = (x, z) => x >= bx0 + radius && x <= bx1 - radius && z >= bz0 + radius && z <= bz1 - radius
    && rects.every((s) => rectDist(s.r, x, z) >= radius);
  const solid = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) solid[j * cols + i] = freeAt(cx(i), cz(j)) ? 0 : 1;

  const cellOf = (x, z) => [Math.min(cols - 1, Math.max(0, Math.floor((x - bx0) / cell))), Math.min(rows - 1, Math.max(0, Math.floor((z - bz0) / cell)))];
  const blockedBy = (avoid) => (i, j) => {
    if (solid[j * cols + i]) return true;
    const x = cx(i), z = cz(j);
    return avoid.some((c) => Math.hypot(x - c.x, z - c.z) < radius + c.r);
  };

  // Nearest free cell centre to (x, z); `ok(x, z)` can narrow which cells count (e.g. "within reach of an object").
  function nearest(x, z, avoid = [], ok = null) {
    if (!ok && freeAt(x, z) && !avoid.some((c) => Math.hypot(x - c.x, z - c.z) < radius + c.r)) return [x, z];
    const blocked = blockedBy(avoid);
    let best = null, bd = Infinity;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (blocked(i, j) || (ok && !ok(cx(i), cz(j)))) continue;
      const d = Math.hypot(cx(i) - x, cz(j) - z);
      if (d < bd) { bd = d; best = [cx(i), cz(j)]; }
    }
    return best;
  }

  // Straight segment stays walkable (sampled at a quarter cell).
  function clear(a, b, avoid = []) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (cell / 4)));
    for (let k = 0; k <= n; k++) {
      const x = a[0] + (b[0] - a[0]) * (k / n), z = a[1] + (b[1] - a[1]) * (k / n);
      if (!freeAt(x, z)) return false;
      if (k > 0 && k < n && avoid.some((c) => Math.hypot(x - c.x, z - c.z) < radius + c.r)) return false;
    }
    return true;
  }

  // A* (8-way, no corner cutting), then string-pulled. Returns waypoints after `from`, or null.
  function path(from, to, { avoid = [] } = {}) {
    const goal = nearest(to[0], to[1], avoid) || nearest(to[0], to[1]);
    if (!goal) return null;
    if (clear(from, goal, avoid)) return [goal];
    const blocked = blockedBy(avoid);
    const [si, sj] = cellOf(from[0], from[1]);
    const [gi, gj] = cellOf(goal[0], goal[1]);
    const N = cols * rows;
    const g = new Float32Array(N).fill(Infinity);
    const came = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const open = [];
    const h = (i, j) => { const dx = Math.abs(i - gi), dz = Math.abs(j - gj); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz); };
    const s = sj * cols + si, goalId = gj * cols + gi;
    g[s] = 0;
    open.push([h(si, sj), s]);
    while (open.length) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
      const [, cur] = open.splice(bi, 1)[0];
      if (closed[cur]) continue;
      if (cur === goalId) break;
      closed[cur] = 1;
      const ci = cur % cols, cj = (cur - ci) / cols;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
        const nid = nj * cols + ni;
        if (closed[nid] || (blocked(ni, nj) && nid !== goalId)) continue;
        if (di && dj && (blocked(ci + di, cj) || blocked(ci, cj + dj))) continue;
        const ng = g[cur] + (di && dj ? 1.4142 : 1);
        if (ng < g[nid]) { g[nid] = ng; came[nid] = cur; open.push([ng + h(ni, nj), nid]); }
      }
    }
    if (came[goalId] < 0 && goalId !== s) return null;
    const cells = [];
    for (let c = goalId; c !== s && c >= 0; c = came[c]) cells.push([cx(c % cols), cz(Math.floor(c / cols))]);
    cells.reverse();
    cells[cells.length - 1] = goal;
    // string pulling
    const out = [];
    let anchor = from, k = 0;
    while (k < cells.length) {
      let far = k;
      for (let m = cells.length - 1; m > k; m--) if (clear(anchor, cells[m], avoid)) { far = m; break; }
      out.push(cells[far]);
      anchor = cells[far];
      k = far + 1;
    }
    return out;
  }

  return { cols, rows, cell, radius, walkable: freeAt, nearest, path, clear, solid };
}
