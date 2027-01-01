import { paths, routes, type Point, type Route } from "./model.ts";

// Ease sharp corners at the end of a straight lay-by before offsetting the
// inside rail. Keep the surveyed points for routing, stops and server checks.
const controls = new Map<Route, Point[]>();
for (const route of routes) {
  const line = paths[route];
  controls.set(
    route,
    line.map((b, i) => {
      const a = line[i - 1],
        c = line[i + 1];
      if (!a || !c) return b;
      const u = b[0] - a[0],
        v = b[2] - a[2],
        x = c[0] - b[0],
        z = c[2] - b[2];
      if (u * x + v * z > 0.91 * Math.hypot(u, v) * Math.hypot(x, z)) return b;
      return [b[0] + 0.23 * (x - u), b[1], b[2] + 0.23 * (z - v)];
    }),
  );
}

// Uniform cubic B-spline with mirrored endpoints. Adjacent streamed chunks
// share both the position and the tangent, including on a change of grade.
export function bend(route: Route, i: number, t: number) {
  const line = controls.get(route)!;
  const b = line[i]!,
    c = line[i + 1]!,
    a = line[i - 1],
    d = line[i + 2];
  const u = 1 - t;
  function axis(k: number) {
    const start = b[k]!,
      run = c[k]! - start;
    const prev = a ? start - a[k]! : run,
      next = d ? d[k]! - c[k]! : run;
    return {
      value: start + t * run + ((run - prev) * u * u * u + (next - run) * t * t * t) / 6,
      slope: run + ((prev - run) * u * u + (next - run) * t * t) / 2,
    };
  }
  const x = axis(0),
    y = axis(1),
    z = axis(2);
  const length = Math.hypot(x.slope, z.slope);
  return {
    x: x.value,
    y: y.value,
    z: z.value,
    nx: z.slope / length,
    nz: -x.slope / length,
    grade: y.slope / length,
  };
}

export function offset(p: ReturnType<typeof bend>, d: number): Point {
  return [p.x + d * p.nx, p.y, p.z + d * p.nz];
}
