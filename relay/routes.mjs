import { STAIR, clamp, ground, roofOf } from "./arena-world.mjs";

// Walking routes for bots on the maps without a jet. One flood fill from the goal serves every bot
// that heads there. The maps are constants, so the grids are too.
const grids = new WeakMap();
function gridOf(map) {
  let g = grids.get(map);
  if (g) return g;
  const nx = map.wall * 2,
    nz = map.depth * 2;
  const flat = nx * nz,
    raised = map.boxes.some((b) => b.from);
  // Bridges add a second floor on top of the first, NaN where there is none.
  const h = new Float32Array(flat * (raised ? 2 : 1)).fill(NaN),
    roof = new Float32Array(h.length).fill(Infinity);
  for (let i = 0; i < flat; i++) {
    const at = { x: (i % nx) - map.wall + 0.5, y: 0, z: Math.floor(i / nx) - map.depth + 0.5 };
    h[i] = ground(at, map);
    if (!raised) continue;
    roof[i] = roofOf(at, map);
    if (roof[i] < Infinity) h[flat + i] = ground({ x: at.x, z: at.z }, map);
  }
  grids.set(map, (g = { nx, nz, flat, h, roof, fields: new Map() }));
  return g;
}
const cell = (g, map, { x, y, z }) => {
  const c =
    clamp(Math.floor(x + map.wall), 0, g.nx - 1) +
    clamp(Math.floor(z + map.depth), 0, g.nz - 1) * g.nx;
  return y > g.h[g.flat + c] - 1 ? g.flat + c : c;
};
/** One step from cell a to cell b: up a stair at most, down any height, never through a bridge. */
const passes = (g, a, b) => g.h[b] - g.h[a] <= STAIR && g.h[a] < g.roof[b];
/** Steps left to the goal from every cell, -1 where there is no way. */
function flood(g, goal) {
  let far = g.fields.get(goal);
  if (far) return far;
  far = new Int16Array(g.h.length).fill(-1);
  far[goal] = 0;
  const queue = [goal];
  for (const c of queue)
    for (const n of around(g, c))
      if (far[n] < 0 && passes(g, n, c)) {
        far[n] = far[c] + 1;
        queue.push(n);
      }
  // Moving targets keep asking for new goals.
  if (g.fields.size >= 64) g.fields.delete(g.fields.keys().next().value);
  g.fields.set(goal, far);
  return far;
}
/** `s` flips the order for the team across the field, so equal routes stay a mirror image. */
function around(g, c, s = 1) {
  c %= g.flat;
  const x = (c % g.nx) + s,
    back = (c % g.nx) - s,
    out = [];
  if (back >= 0 && back < g.nx) out.push(c - s);
  if (x >= 0 && x < g.nx) out.push(c + s);
  for (const n of [c - s * g.nx, c + s * g.nx]) if (n >= 0 && n < g.flat) out.push(n);
  return g.h.length > g.flat ? out.flatMap((n) => [n, n + g.flat]) : out;
}
/** The point to walk to next, or null without a route. It looks a few metres ahead to cut corners. */
export function nextStep(map, p, goal) {
  const side = p.team ? -1 : 1;
  const g = gridOf(map);
  const far = flood(g, cell(g, map, goal));
  const at = (c) => ({
    x: ((c % g.flat) % g.nx) - map.wall + 0.5,
    z: Math.floor((c % g.flat) / g.nx) - map.depth + 0.5,
  });
  let c = cell(g, map, p);
  // Pressed against a wall, the body stands in a cell whose centre is inside that wall.
  const open = (n) => far[n] >= 0 && g.h[n] - p.y <= STAIR && p.y < g.roof[n];
  if (!open(c)) c = around(g, c, side).find(open);
  if (c === undefined) return null;
  let best = at(c);
  for (let i = 0; i < 7 && far[c] > 0; i++) {
    c = around(g, c, side).find((n) => far[n] === far[c] - 1 && passes(g, c, n));
    const to = at(c);
    if (i > 0 && !clear(map, p, to)) break;
    best = to;
  }
  return best;
}
/** Whether the whole body can walk straight there. */
function clear(map, p, to) {
  const n = Math.ceil(Math.hypot(to.x - p.x, to.z - p.z) / 0.4);
  let y = p.y;
  for (let i = 1; i <= n; i++) {
    const h = ground({ x: p.x + ((to.x - p.x) * i) / n, y, z: p.z + ((to.z - p.z) * i) / n }, map);
    if (Math.abs(h - y) > STAIR) return false;
    y = h;
  }
  return true;
}
