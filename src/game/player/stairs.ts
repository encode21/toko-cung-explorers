// The collision ramp carries the capsule. The visible treads tell an ankle where
// to land. Endpoints are the lower and upper landings in world metres.
type Point = { x: number; y: number; z: number };
export type WalkSurface = Point & { nx: number; ny: number; nz: number };

export function makeFlight(bottom: Point, top: Point, width: number, count: number) {
  const x = top.x - bottom.x,
    z = top.z - bottom.z;
  const length = Math.hypot(x, z);
  return {
    x: bottom.x,
    y: bottom.y,
    z: bottom.z,
    dx: x / length,
    dz: z / length,
    half: width / 2,
    length,
    count,
    tread: length / count,
    rise: (top.y - bottom.y) / count,
  };
}
export type Flight = ReturnType<typeof makeFlight>;
const flights = new Set<Flight>();
export function registerFlight(flight: Flight) {
  flights.add(flight);
  return () => {
    flights.delete(flight);
  };
}
export function along(f: Flight, x: number, z: number) {
  return (x - f.x) * f.dx + (z - f.z) * f.dz;
}

export function stairAt(x: number, feetY: number, z: number) {
  let nearest: Flight | undefined,
    best = Infinity;
  for (const f of flights) {
    if (Math.abs(x - f.x) > f.length + f.half + 1 || Math.abs(z - f.z) > f.length + f.half + 1)
      continue;
    if (Math.abs((x - f.x) * f.dz - (z - f.z) * f.dx) > f.half) continue;
    const d = along(f, x, z);
    const edge = Math.max(0, -d, d - f.length);
    if (edge > 0.6) continue;
    // Do not pick up an overpass or the other flight of a switchback.
    const h = f.y + Math.max(0, Math.min(f.count, d / f.tread)) * f.rise;
    if (Math.abs(h - feetY) > 0.28 || edge >= best) continue;
    nearest = f;
    best = edge;
    if (!edge) break;
  }
  return nearest;
}

// Use one tread per step, with a faster cadence when running. Ease the limit in
// on the landing so full street speed never skips the first step.
export function stairSpeed(f: Flight, x: number, z: number, speed: number, running: boolean) {
  const d = along(f, x, z);
  const fade = Math.min(1, Math.max(0, -d, d - f.length) / 0.6);
  const limit = running ? Math.min(2.25, 4.65 * f.tread) : Math.min(1.65, 3.2 * f.tread);
  return Math.min(speed, limit + (speed - limit) * fade * fade);
}
