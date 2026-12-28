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
import { mergeParts } from "../assets/merge-parts.ts";
import type { AssetPart } from "../assets/parts";

type Point = [number, number, number];
type Part = AssetPart & { geometry: BufferGeometry };
const white = "#faf9f3",
  porcelain = "#e5edf1",
  deck = "#e2e3dd",
  steel = "#8799a7",
  chrome = "#bdced4",
  vinyl = "#fffdf4",
  ink = "#172335",
  accent = "#ffffff"; // Tint this batch per berth, including in TravelFilm.

// Local +Z faces forward. Stations describe the transom, beam, raised bow and keel.
// The same profile supplies the walking surface and the inside faces of the gunwales.
const stations = [
  // Z, half beam, sheer, keel
  [-3.66, 1.4, 0.79, -0.44],
  [-3.36, 1.55, 0.85, -0.49],
  [-2.72, 1.69, 1.05, -0.55],
  [-1.7, 1.76, 1.06, -0.58],
  [-0.75, 1.79, 1.07, -0.59],
  [0.27, 1.8, 1.1, -0.54],
  [1.15, 1.78, 1.13, -0.44],
  [1.93, 1.73, 1.18, -0.32],
  [2.28, 1.68, 1.21, -0.25],
  [2.28, 1.68, 1.21, -0.25],
  [2.94, 1.52, 1.26, -0.1],
  [3.56, 1.29, 1.31, 0.09],
  [4.04, 0.94, 1.36, 0.27],
  [4.35, 0.5, 1.4, 0.51],
  [4.52, 0, 1.42, 0.74],
] as const;
const deckY = 0.48;
function profile(side: number) {
  return stations.map(([z, w, y, k], j) => {
    const floor = j > 8 ? 1.09 : deckY;
    // Sweep the keel back from the stem instead of ending in a vertical wall.
    const rake = Math.max(0, z - 2.28) * 0.33;
    const point = (width: number, t: number): Point => [
      side * w * width,
      k + (y - k) * t,
      z - rake * (1 - t),
    ];
    const inwale = side * Math.max(0, w - 0.21);
    const floorZ = z - (rake * (y - floor)) / (y - k);
    return [
      point(0, 0),
      point(0.8, 0.29),
      point(0.88, 0.39),
      point(0.971, 0.825),
      point(0.976, 0.847),
      point(0.984, 0.883),
      point(0.987, 0.896),
      point(0.993, 0.927),
      point(1, 0.939),
      point(1, 0.977),
      point(0.987, 1),
      [inwale, y, z] as Point,
      [inwale, floor, floorZ] as Point,
      [0, floor, floorZ] as Point,
    ];
  });
}

// Each longitudinal strip has smooth normals between stations, hard chines between strips.
const finishes = [
  porcelain,
  white,
  accent,
  white,
  accent,
  white,
  accent,
  steel,
  porcelain,
  white,
  white,
  white,
  deck,
];
function hull(
  add: (color: string, geometry: BufferGeometry) => void,
  tube: (a: Point, b: Point, r: number, color?: string) => void,
) {
  const vertices: number[] = [],
    indices: number[] = [];
  // Weld the bow, keel and raised deck seam. Narrow decorative bands are not colliders.
  const points = new Map<string, number>();
  function vertex(p: Point) {
    const key = p.join(",");
    let index = points.get(key);
    if (index === undefined) {
      index = vertices.length / 3;
      vertices.push(...p);
      points.set(key, index);
    }
    return index;
  }
  function quad(p: Point, q: Point, r: Point, s: Point) {
    const a = vertex(p),
      b = vertex(q),
      c = vertex(r),
      d = vertex(s);
    if (a !== b && b !== c && c !== a) indices.push(a, b, c);
    if (a !== c && c !== d && d !== a) indices.push(a, c, d);
  }
  const left = profile(-1),
    right = profile(1);
  const shell = [0, 2, 10, 11, 12, 13];
  for (const side of [-1, 1]) {
    const sections = side > 0 ? right : left;
    for (let j = 1; j < sections.length; j++) {
      const a = sections[side > 0 ? j - 1 : j]!,
        b = sections[side > 0 ? j : j - 1]!;
      for (let k = 1; k < shell.length; k++) {
        const i = shell[k - 1]!,
          n = shell[k]!;
        quad(a[i]!, a[n]!, b[n]!, b[i]!);
      }
    }
    for (const [i, color] of finishes.entries()) {
      const strip: number[] = [],
        faces: number[] = [];
      for (const [j, a] of sections.entries()) {
        strip.push(...a[i]!, ...a[i + 1]!);
        if (j === 0) continue;
        const t = 2 * (j - 1);
        if (side > 0) faces.push(t, t + 1, t + 3, t, t + 3, t + 2);
        else faces.push(t, t + 3, t + 1, t, t + 2, t + 3);
      }
      const g = new BufferGeometry();
      g.setAttribute("position", new Float32BufferAttribute(strip, 3));
      g.setIndex(faces);
      g.computeVertexNormals();
      add(color, g);
    }
    // Bow pulpit rises from the gunwale; leave an open boarding gate behind the helm.
    let last: { foot: Point; top: Point } | undefined;
    for (const i of [4, 5, 6, 7, 9, 10, 11, 12, 13, 14]) {
      const [z, w, y] = stations[i]!;
      const top: Point = [side * Math.max(0, w - 0.12), y + 0.43, z - 0.11];
      const foot: Point = [top[0], y, z - 0.05];
      if (last) {
        tube(last.top, top, 0.038);
        quad(last.foot, last.top, top, foot);
      }
      if ([4, 6, 9, 11, 13].includes(i)) {
        tube(foot, top, 0.031);
        tube([foot[0], y - 0.012, foot[2]], [foot[0], y + 0.03, foot[2]], 0.066, chrome);
      }
      last = { foot, top };
    }
  }
  // Across the transom join matching colour bands, including the twin pinstripes.
  const l = left[0]!,
    r = right[0]!;
  quad(l[0]!, l[2]!, r[2]!, r[0]!);
  quad(l[2]!, l[10]!, r[10]!, r[2]!);
  for (let i = 0; i < 10; i++) {
    const a = l[i]!,
      b = l[i + 1]!,
      c = r[i + 1]!,
      d = r[i]!;
    const g = new BufferGeometry();
    const ends = [...a, ...b, ...c, ...a, ...c, ...d];
    g.setAttribute("position", new Float32BufferAttribute(ends, 3));
    add(finishes[i]!, g);
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

function buildSpeedboat() {
  const body: Part[] = [],
    paint: Part[] = [],
    glass: Part[] = [];
  const blocks: { p: Point; args: Point }[] = [];
  function add(color: string, geometry: BufferGeometry, p: Point = [0, 0, 0]) {
    const parts = color === accent ? paint : body;
    parts.push({ p, s: [1, 1, 1], color, geometry });
  }
  function box(color: string, p: Point, size: Point, radius = 0, tilt = 0) {
    const geometry = radius ? new RoundedBoxGeometry(...size, 1, radius) : new BoxGeometry(...size);
    add(color, geometry.rotateX(tilt), p);
  }
  function block(p: Point, [w, h, d]: Point) {
    blocks.push({ p, args: [w / 2, h / 2, d / 2] });
  }
  function tube(a: Point, b: Point, radius = 0.03, color = steel) {
    const start = new Vector3(...a);
    const vector = new Vector3(...b).sub(start);
    const center = start.addScaledVector(vector, 0.5);
    const rod = new CylinderGeometry(radius, radius, vector.length(), 8);
    rod.applyQuaternion(
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vector.normalize()),
    );
    add(color, rod, center.toArray());
  }
  const shell = hull(add, tube);

  for (const side of [-1, 1]) {
    // Flush rod sockets, grab handles and rear step cleats.
    for (const [i, j] of [
      [2, 0],
      [3, 0.17],
      [5, 0],
    ] as const) {
      const [z, w, y] = stations[i]!;
      const x = side * (w - 0.102);
      tube([x, y - 0.014, z + j], [x, y + 0.025, z + j], 0.076, steel);
      tube([x, y + 0.025, z + j], [x, y + 0.029, z + j], 0.052, ink);
    }
    tube([side * 1.46, 0.88, -3.34], [side * 1.46, 0.943, -3.15], 0.032, chrome);
    // Rounded white T-top, slim posts and swept braces around the instrument console.
    const x = side * 0.61;
    tube([x, 0.49, -0.6], [x, 2.57, -0.62], 0.038, white);
    tube([x, 0.49, 0.88], [x, 2.57, 0.52], 0.038, white);
    tube([x, 1.5, 0.71], [x, 2.14, 0.1], 0.029, porcelain);
    tube([x, 2.14, 0.1], [x, 2.57, -0.05], 0.029, porcelain);
    tube([x, 1.22, -0.61], [x, 1.22, 0.73], 0.025, chrome);
    box(side < 0 ? "#36c99f" : "#ed455a", [side * 0.948, 2.593, 0.76], [0.064, 0.068, 0.23], 0.03);
    // Raised forward cushion has a centre seam and room for feet on the hatch.
    box(vinyl, [side * 0.49, 1.125, 2.855], [0.96, 0.094, 1.005], 0.047);
    box(chrome, [side * 0.49, 1.176, 2.45], [0.115, 0.012, 0.042]);
  }
  box(porcelain, [0, 2.535, 0.02], [1.89, 0.09, 2.05], 0.045);
  box(white, [0, 2.619, 0.02], [1.95, 0.14, 2.13], 0.069);
  block([0, 2.59, 0.02], [1.94, 0.2, 2.11]);
  block([0, 1.125, 2.855], [1.94, 0.094, 1.005]);

  // Aft sun bench, white vinyl and service hatch on the open non-slip deck.
  box(white, [0, 0.665, -3.211], [2.54, 0.37, 0.84], 0.058);
  box(porcelain, [0, 0.83, -3.217], [2.51, 0.05, 0.843], 0.024);
  for (const side of [-1, 1])
    box(vinyl, [side * 0.623, 0.882, -3.206], [1.234, 0.112, 0.815], 0.05);
  box(white, [0, 0.73, -2.827], [2.54, 0.5, 0.106], 0.046);
  block([0, 0.71, -3.206], [2.53, 0.46, 0.87]);
  box("#b2bec2", [0, 0.485, -1.845], [1.21, 0.012, 1.04]);
  box(porcelain, [0, 0.491, -1.845], [1.175, 0.012, 1.006]);
  box(steel, [0, 0.498, -2.26], [0.165, 0.01, 0.055]);
  for (const s of [-1, 1]) box(steel, [s * 0.42, 0.499, -1.36], [0.129, 0.012, 0.055]);

  // A single outboard, with split cowling, intake, shaft and small boarding steps.
  const graphite = "#333e4b";
  box(steel, [0, 0.175, -3.738], [0.64, 0.48, 0.33], 0.058);
  box(graphite, [0, -0.035, -4.025], [0.465, 0.97, 0.56], 0.08, -0.12);
  box(ink, [0, 0.434, -4.045], [0.823, 0.31, 0.918], 0.14, -0.058);
  box("#475361", [0, 0.762, -4.087], [0.894, 0.553, 0.99], 0.14, -0.082);
  box(ink, [0, 1.01, -4.13], [0.751, 0.098, 0.797], 0.048);
  box(ink, [0, 0.779, -4.561], [0.486, 0.078, 0.064], 0.03);
  box(chrome, [0, 0.631, -4.583], [0.212, 0.045, 0.021]);
  block([0, 0.19, -4.074], [0.85, 1.73, 0.993]);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      box(ink, [s * 0.446, 0.812 - j * 0.058, -4.215], [0.016, 0.03, 0.312], 0, 0.102);
    box(white, [s * 0.948, 0.439, -3.779], [0.753, 0.128, 0.33], 0.058);
    for (let i = 0; i < 3; i++)
      box(steel, [s * 0.948, 0.507, -3.864 + i * 0.08], [0.565, 0.016, 0.033]);
    block([s * 0.948, 0.442, -3.779], [0.753, 0.128, 0.33]);
  }

  // Leaning post and helm line up with the two crew positions used during the crossing.
  box(white, [0, 0.651, -0.48], [1.126, 0.346, 0.53], 0.05);
  box(vinyl, [0, 0.829, -0.465], [1.25, 0.123, 0.645], 0.058);
  box(white, [0, 1.047, -0.765], [1.228, 0.503, 0.129], 0.06, -0.1);
  box(accent, [0, 1.174, -0.84], [1.066, 0.04, 0.019], 0, -0.1);
  block([0, 0.714, -0.465], [1.24, 0.405, 0.631]);
  block([0, 1.048, -0.765], [1.22, 0.487, 0.129]);
  box(white, [0, 0.901, 0.623], [1.14, 0.882, 0.688], 0.065);
  box(accent, [0, 1.31, 0.639], [1.191, 0.079, 0.865], 0.031);
  box(white, [0, 1.389, 0.637], [1.2, 0.122, 0.882], 0.05);
  box(white, [0, 1.47, 0.475], [1.165, 0.209, 0.713], 0.042, -0.36);
  box(ink, [0, 1.553, 0.436], [1.097, 0.038, 0.563], 0.017, -0.36);
  block([0, 1.025, 0.519], [1.278, 1.096, 1.11]);
  glass.push({
    p: [0, 1.774, 0.805],
    s: [1, 1, 1],
    color: "#85cfe0",
    geometry: new BoxGeometry(1.14, 0.513, 0.031).rotateX(-0.31),
  });
  tube([-0.565, 2.014, 0.727], [0.565, 2.014, 0.727], 0.018, chrome);
  // Recessed chart display, two dials, rocker switches and a three-spoke wheel.
  box("#37618a", [0.176, 1.581, 0.452], [0.375, 0.029, 0.31], 0.011, -0.36);
  box("#60caeb", [0.176, 1.599, 0.452], [0.317, 0.012, 0.246], 0, -0.36);
  for (const x of [-0.39, -0.165]) {
    tube([x, 1.56, 0.46], [x, 1.609, 0.443], 0.09, chrome);
    tube([x, 1.609, 0.443], [x, 1.616, 0.441], 0.073, graphite);
    tube([x, 1.62, 0.44], [x + 0.04, 1.64, 0.49], 0.009, white);
  }
  for (let i = 0; i < 4; i++)
    box(
      i === 0 ? "#f0756a" : porcelain,
      [0.449, 1.53 + 0.03 * i, 0.309 + 0.08 * i],
      [0.068, 0.029, 0.043],
      0,
      -0.36,
    );
  const center: Point = [-0.32, 1.345, 0.049];
  tube(center, [-0.32, 1.218, 0.382], 0.05, steel);
  add(ink, new TorusGeometry(0.187, 0.024, 7, 24).rotateX(0.7), center);
  for (let j = 0; j < 3; j++) {
    const a = (2 * Math.PI * j) / 3;
    tube(
      center,
      [
        center[0] + 0.184 * Math.sin(a),
        center[1] + 0.141 * Math.cos(a),
        center[2] + 0.119 * Math.cos(a),
      ],
      0.015,
      chrome,
    );
  }
  tube([-0.32, 1.326, 0.081], [-0.32, 1.372, 0.018], 0.048, ink);
  tube([0.271, 1.322, 0.213], [0.271, 1.439, 0.069], 0.025, steel);
  tube([0.213, 1.439, 0.069], [0.329, 1.439, 0.069], 0.036, ink);
  const bake = (parts: Part[]) => mergeParts(parts, (part) => (part as Part).geometry);
  return { body: bake(body), paint: bake(paint), glass: bake(glass), shell, blocks };
}

let shared: ReturnType<typeof buildSpeedboat> | undefined;
export function speedboatGeometry() {
  return (shared ??= buildSpeedboat());
}
