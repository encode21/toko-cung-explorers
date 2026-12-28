import { contains, intersects, subtract, type Bounds, type Point } from "./outdoor-layout.ts";

const transpose = (b: Bounds) => ({ minX: b.minZ, maxX: b.maxZ, minZ: b.minX, maxZ: b.maxX });

/** Earlier strips own junctions. Keep the plan and its colliders intact, trim only drawn faces. */
export function visibleStrips<T extends { bounds: Bounds; axis?: "x" | "z" }>(
  strips: T[],
  covered: Bounds[],
) {
  const occupied = [...covered];
  return strips.flatMap((strip) => {
    // subtract cuts X first. Cut along the walk so an end notch never splits its kerb lengthwise.
    const vertical = strip.axis === "z";
    let pieces = [vertical ? transpose(strip.bounds) : strip.bounds];
    for (const area of occupied) {
      if (!intersects(strip.bounds, area, -1e-6)) continue;
      const cut = vertical ? transpose(area) : area;
      pieces = pieces.flatMap((piece) => subtract(piece, cut));
    }
    occupied.push(strip.bounds);
    return pieces.map((bounds) => ({ ...strip, bounds: vertical ? transpose(bounds) : bounds }));
  });
}

export type Edge = { a: Point; b: Point };
const key = (p: Point) => `${p.x.toFixed(4)},${p.z.toFixed(4)}`;
const inside = (b: Bounds, x: number, z: number) =>
  x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;
/** Exact planar union on rectangle boundary coordinates. Shared edges are removed, not overdrawn. */
export function surfaceContours(
  rectangles: readonly Bounds[],
  cuts: readonly Bounds[] = [],
  chamfer = 1.1,
  continuations: readonly Bounds[] = [],
): Point[][] {
  const all = [...rectangles, ...cuts];
  const xs = [...new Set(all.flatMap((b) => [b.minX, b.maxX]).map((v) => +v.toFixed(4)))].sort(
    (a, b) => a - b,
  );
  const zs = [...new Set(all.flatMap((b) => [b.minZ, b.maxZ]).map((v) => +v.toFixed(4)))].sort(
    (a, b) => a - b,
  );
  const occupied = new Set<string>();
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < zs.length - 1; j++) {
      const x = (xs[i]! + xs[i + 1]!) / 2,
        z = (zs[j]! + zs[j + 1]!) / 2;
      if (rectangles.some((b) => inside(b, x, z)) && !cuts.some((b) => inside(b, x, z)))
        occupied.add(`${i},${j}`);
    }
  const edges: Edge[] = [];
  for (const cell of occupied) {
    const [i, j] = cell.split(",").map(Number) as [number, number];
    const a = { x: xs[i]!, z: zs[j]! },
      b = { x: xs[i + 1]!, z: zs[j]! },
      c = { x: xs[i + 1]!, z: zs[j + 1]! },
      d = { x: xs[i]!, z: zs[j + 1]! };
    if (!occupied.has(`${i},${j - 1}`)) edges.push({ a, b });
    if (!occupied.has(`${i + 1},${j}`)) edges.push({ a: b, b: c });
    if (!occupied.has(`${i},${j + 1}`)) edges.push({ a: c, b: d });
    if (!occupied.has(`${i - 1},${j}`)) edges.push({ a: d, b: a });
  }
  const outgoing = new Map(edges.map((e) => [key(e.a), e]));
  const loops: Point[][] = [];
  while (outgoing.size) {
    const first = outgoing.values().next().value!;
    const points: Point[] = [];
    let edge: Edge | undefined = first;
    while (edge) {
      points.push(edge.a);
      outgoing.delete(key(edge.a));
      edge = outgoing.get(key(edge.b));
      if (key(first.a) === key(points.at(-1)!) && points.length > 1) break;
    }
    const corners = points.filter((p, i) => {
      const a = points[(i + points.length - 1) % points.length]!,
        b = points[(i + 1) % points.length]!;
      return Math.abs((p.x - a.x) * (b.z - p.z) - (p.z - a.z) * (b.x - p.x)) > 0.0001;
    });
    loops.push(
      corners.flatMap((p, i) => {
        // A road continuing into another district needs a straight seam, not a rounded end cap.
        if (continuations.some((area) => contains(area, p, -0.3))) return [p];
        const a = corners[(i + corners.length - 1) % corners.length]!,
          b = corners[(i + 1) % corners.length]!;
        const la = Math.hypot(a.x - p.x, a.z - p.z),
          lb = Math.hypot(b.x - p.x, b.z - p.z),
          r = Math.min(chamfer, la * 0.25, lb * 0.25);
        return [
          { x: p.x + ((a.x - p.x) * r) / la, z: p.z + ((a.z - p.z) * r) / la },
          { x: p.x + ((b.x - p.x) * r) / lb, z: p.z + ((b.z - p.z) * r) / lb },
        ];
      }),
    );
  }
  return loops;
}
export function onSurface(p: Point, contours: readonly Point[][]) {
  let hit = false;
  for (const loop of contours)
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
      const a = loop[i]!,
        b = loop[j]!;
      if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x)
        hit = !hit;
    }
  return hit;
}
export function contourEdges(contours: readonly Point[][]): Edge[] {
  return contours.flatMap((loop) => loop.map((a, i) => ({ a, b: loop[(i + 1) % loop.length]! })));
}
