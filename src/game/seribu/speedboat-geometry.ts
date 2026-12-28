import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Quaternion,
  TorusGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeParts } from "../assets/merge-parts";
import type { AssetPart } from "../assets/parts";

type Point = [number, number, number];
type Part = AssetPart & { geometry: BufferGeometry };
const ivory = "#f8f7ed",
  navy = "#122b43",
  chrome = "#bbcbd0",
  teak = "#bc8454";
const stripe = "#ffffff";

// Stations from transom to stem: longitudinal position, half beam, sheer, keel.
const stations = [
  [-3.75, 1.23, 0.9, -0.42],
  [-3.42, 1.32, 0.91, -0.48],
  [-1.7, 1.41, 0.93, -0.55],
  [0.2, 1.45, 0.98, -0.52],
  [1.5, 1.39, 1.07, -0.39],
  [2.45, 1.24, 1.18, -0.17],
  [3.26, 0.99, 1.28, 0.05],
  [3.9, 0.66, 1.36, 0.36],
  [4.36, 0.28, 1.41, 0.82],
  [4.6, 0, 1.44, 1.25],
] as const;

function buildSpeedboat() {
  const body: Part[] = [],
    paint: Part[] = [],
    glass: Part[] = [];
  function add(parts: Part[], color: string, geometry: BufferGeometry, p: Point = [0, 0, 0]) {
    parts.push({ p, s: [1, 1, 1], color, geometry });
  }
  function box(parts: Part[], color: string, p: Point, size: Point, radius = 0, tilt = 0) {
    const geometry = radius ? new RoundedBoxGeometry(...size, 1, radius) : new BoxGeometry(...size);
    add(parts, color, geometry.rotateX(tilt), p);
  }
  function tube(a: Point, b: Point, radius = 0.027, color = chrome) {
    const start = new Vector3(...a);
    const vector = new Vector3(...b).sub(start);
    const center = start.addScaledVector(vector, 0.5);
    const rod = new CylinderGeometry(radius, radius, vector.length(), 8);
    rod.applyQuaternion(
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vector.normalize()),
    );
    add(body, color, rod, center.toArray());
  }

  // Run a continuous strip around the V hull, across the gunwales and into the cockpit.
  // Each strip has its own normals so the hard chine stays crisp as the bow narrows.
  for (const side of [-1, 1]) {
    const sections = stations.map(([z, w, y, k]) => {
      const floor = Math.max(0.44, k + (y - k) * 0.42);
      const point = (x: number, t: number): Point => [side * x * w, k + (y - k) * t, z];
      return [
        point(0, 0),
        point(0.83, 0.28),
        point(0.9, 0.47),
        point(0.975, 0.72),
        point(0.99, 0.87),
        point(1, 0.9),
        point(1, 0.96),
        point(0.99, 1),
        point(0.86, 1),
        [side * 0.86 * w, floor, z] as Point,
        [0, floor, z] as Point,
      ];
    });
    [navy, ivory, stripe, ivory, chrome, navy, ivory, ivory, ivory, teak].forEach((color, i) => {
      const vertices: number[] = [];
      for (const [j, a] of sections.slice(0, -1).entries()) {
        const b = sections[j + 1]!;
        const quad = [a[i]!, a[i + 1]!, b[i + 1]!, b[i]!];
        if (side < 0) quad.reverse();
        vertices.push(...quad[0]!, ...quad[1]!, ...quad[2]!, ...quad[0]!, ...quad[2]!, ...quad[3]!);
      }
      const face = new BufferGeometry();
      face.setAttribute("position", new Float32BufferAttribute(vertices, 3));
      add(color === stripe ? paint : body, color, face);
    });
    // Stainless bow pulpit follows the swept deck edge.
    let last: Point | undefined;
    for (const [z, w, y] of stations.slice(4)) {
      const top: Point = [side * w * 0.925, y + 0.29, z];
      if (last) tube(last, top);
      if (w > 0) tube([top[0], y - 0.02, z], top, 0.021);
      last = top;
    }
    // Twin outboards, water intakes and cowl stripes.
    const x = side * 0.46;
    box(body, navy, [x, 0.06, -3.97], [0.46, 0.75, 0.59], 0.09);
    box(body, "#253949", [x, 0.61, -4.07], [0.71, 0.83, 1.03], 0.18, -0.13);
    box(paint, stripe, [x, 0.63, -4.07], [0.72, 0.085, 1.04], 0.04, -0.13);
    box(body, navy, [x, 0.78, -4.56], [0.44, 0.07, 0.064], 0.02, -0.13);
    box(body, chrome, [x, -0.35, -4.09], [0.36, 0.64, 0.51], 0.08);
    // Hardtop posts, side windows and navigation lights.
    tube([side * 0.78, 0.47, -1.42], [side * 0.78, 2.65, -1.08], 0.048);
    tube([side * 0.78, 0.47, 0.96], [side * 0.78, 2.65, 0.46], 0.048);
    tube([side * 0.78, 1.1, -1.32], [side * 0.78, 1.1, 0.82], 0.032);
    box(glass, "#4492a6", [side * 0.745, 1.88, 0.39], [0.035, 0.95, 0.55], 0, -0.225);
    box(
      body,
      side < 0 ? "#38cf92" : "#ff4b4b",
      [side * 1.07, 2.7, 0.48],
      [0.09, 0.09, 0.28],
      0.035,
    );
    // Buckets and aft bench upholstery.
    box(body, navy, [x, 0.64, -0.56], [0.61, 0.38, 0.52], 0.06);
    box(body, "#eddac1", [x, 0.87, -0.51], [0.72, 0.19, 0.67], 0.08);
    box(body, ivory, [x, 1.14, -0.85], [0.72, 0.72, 0.18], 0.08, -0.13);
    box(paint, stripe, [x, 1.32, -0.86], [0.73, 0.085, 0.19], 0.04, -0.13);
    for (const z of [-2.8, 0.6]) {
      box(body, chrome, [side * 1.25, z < 0 ? 0.966 : 1.05, z], [0.08, 0.08, 0.36], 0.025);
    }
  }
  box(body, ivory, [0, 0.4, -3.66], [2.39, 0.97, 0.22], 0.06);
  box(body, ivory, [0, 0.65, -3.14], [2.14, 0.4, 0.7], 0.07);
  box(body, "#eddac1", [0, 0.91, -3.14], [2.14, 0.16, 0.7], 0.06);
  box(body, ivory, [0, 1.06, -3.48], [2.14, 0.46, 0.18], 0.07);
  for (let i = -7; i <= 7; i++) box(body, "#855938", [i * 0.15, 0.443, -0.79], [0.012, 0.008, 5.3]);
  // Console, wheel and raked windscreen.
  box(body, ivory, [0, 0.91, 0.75], [1.52, 0.96, 0.75], 0.1);
  box(body, navy, [0, 1.35, 0.69], [1.57, 0.2, 0.84], 0.05);
  add(body, navy, new TorusGeometry(0.21, 0.026, 7, 24).rotateX(0.48), [-0.46, 1.3, -0.2]);
  tube([-0.46, 1.3, -0.2], [-0.46, 1.12, 0.45], 0.06);
  tube([-0.66, 1.3, -0.2], [-0.26, 1.3, -0.2], 0.02);
  box(glass, "#4492a6", [0, 1.94, 0.695], [1.47, 1.03, 0.04], 0, -0.225);
  box(body, navy, [0, 2.57, -0.39], [2.13, 0.125, 3.06], 0.06);
  box(paint, stripe, [0, 2.665, -0.39], [2.18, 0.105, 3.11], 0.05);
  box(body, ivory, [0, 2.75, -0.39], [2.15, 0.12, 3.08], 0.06);
  box(body, ivory, [0, 2.91, -0.83], [0.74, 0.24, 0.46], 0.12);
  tube([0, 2.79, -1.45], [0, 3.53, -1.66], 0.019, navy);
  box(body, ivory, [0, 0.67, 2.38], [1.8, 0.47, 1.12], 0.11);
  box(body, "#eddac1", [0, 0.97, 2.38], [1.8, 0.17, 1.12], 0.08);
  box(body, ivory, [0, 1.03, 3.32], [1.15, 0.2, 0.67], 0.08);

  const bake = (parts: Part[]) => mergeParts(parts, (part) => (part as Part).geometry);
  return { body: bake(body), paint: bake(paint), glass: bake(glass) };
}

let shared: ReturnType<typeof buildSpeedboat> | undefined;
export function speedboatGeometry() {
  return (shared ??= buildSpeedboat());
}
