import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape } from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import {
  CAR_BLUEPRINTS,
  isSportBody,
  sculptedNose,
  type BlueprintModel,
} from "../vehicles/blueprints.ts";

import { bajaGeometries } from "./baja-geometry.ts";

type Section =
  | "mirror"
  | "tread"
  | "trim"
  | "flank"
  | "flare"
  | "door0"
  | "door1"
  | "glass0"
  | "glass1"
  | "quarter"
  | "hood"
  | "nose"
  | "grille"
  | "lens"
  | "daylight"
  | "intake"
  | "tail"
  | "tailLens"
  | "tailLed"
  | "tailVent"
  | "boot"
  | "spoiler"
  | "roof"
  | "windshield"
  | "backlight";
export type BlueprintShape = `${BlueprintModel}-${Section}${"" | "-left"}`;
type Point = [number, number];

function clip(points: Point[], min: number, max: number) {
  for (const [edge, sign] of [
    [min, 1],
    [max, -1],
  ]) {
    const result: Point[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!,
        b = points[(i + 1) % points.length]!;
      const insideA = (a[0] - edge!) * sign! >= 0,
        insideB = (b[0] - edge!) * sign! >= 0;
      if (insideA) result.push(a);
      if (insideA !== insideB) {
        const t = (edge! - a[0]) / (b[0] - a[0]);
        result.push([edge!, a[1] + (b[1] - a[1]) * t]);
      }
    }
    points = result;
  }
  return points;
}

function extrudeSide(points: Point[], depth = 0.015) {
  const shape = new Shape();
  points.forEach(([z, y], i) => (i ? shape.lineTo(-z, y) : shape.moveTo(-z, y)));
  shape.closePath();
  const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

/** Rounded cross sections, in actual vehicle coordinates so silhouettes and wheel cutouts agree. */
function shell(sections: { z: number; width: number; y: number; height: number }[]) {
  const positions: number[] = [];
  const count = 28;
  for (const s of sections) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const x = Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.45;
      const y = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 0.7;
      positions.push((x * s.width) / 2, s.y + (y * s.height) / 2, s.z);
    }
  }
  return loft(positions, count);
}

function loft(positions: number[], count: number) {
  const indices: number[] = [];
  const rings = positions.length / (3 * count);
  for (let j = 0; j < rings - 1; j++)
    for (let i = 0; i < count; i++) {
      const a = j * count + i,
        b = j * count + ((i + 1) % count),
        c = b + count,
        d = a + count;
      indices.push(a, b, d, b, c, d);
    }
  for (let i = 1; i < count - 1; i++) {
    indices.push(0, i + 1, i);
    const end = (rings - 1) * count;
    indices.push(end, end + i, end + i + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function screen(width: number, bottom: Point, top: Point) {
  const positions: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 8 - 1,
      bow = (1 - u * u) * Math.sign(bottom[0] - top[0]);
    positions.push(
      (u * width) / 2,
      bottom[1],
      bottom[0] + bow * 0.08,
      u * (width / 2 - 0.12),
      top[1],
      top[0] + bow * 0.035,
    );
    const a = i * 2;
    if (i) indices.push(a - 2, a, a - 1, a - 1, a, a + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Sweep the nose across the car. The grille, ducts and lenses follow the same
// receding corners rather than sitting on top of a flat bumper.
function fascia(from: number, to: number, half: number, profile: (t: number) => Point[]) {
  const vertices: number[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24,
      x = from + (to - from) * t;
    const z = half + 0.044 - 0.065 * x * x - 0.128 * x ** 6;
    for (const [depth, y] of profile(t)) vertices.push(x, y, z + depth);
  }
  return loft(vertices, vertices.length / (25 * 3));
}

function inset(bottom: number, top: number, depth: number): Point[] {
  return [
    [-0.095, bottom],
    [-0.095, top],
    [depth - 0.012, top],
    [depth, top - 0.008],
    [depth, bottom + 0.008],
    [depth - 0.012, bottom],
  ];
}

export const blueprintGeometries = bajaGeometries() as Record<BlueprintShape, BufferGeometry>;
for (const model of Object.keys(CAR_BLUEPRINTS) as BlueprintModel[]) {
  if (model === "baja-ev") continue;
  const b = CAR_BLUEPRINTS[model],
    half = b.length / 2;
  const [rear, front] = b.cabin,
    [roofRear, roofFront] = b.roofEnds;
  const pickup = model === "pickup" || model === "double-cabin";
  const endTop = b.belt - (model === "sport" ? 0.3 : 0.16);
  const sculpted = sculptedNose(model);
  const sporty = isSportBody(model);
  // Sample each fender at the wheel arch as well as along the body. Doors share the
  // same profile at their cut lines, so the shoulder and rocker flow across the seams.
  const radius = b.radius + 0.065;
  const stations = Array.from({ length: 41 }, (_, i) => half * (i / 20 - 1));
  for (const axle of b.axles)
    for (let i = 0; i <= 24; i++) stations.push(axle + radius * Math.cos((i * Math.PI) / 24));
  stations.sort((a, c) => a - c);
  function sidePanel(start: number, end: number) {
    const positions: number[] = [];
    for (const z of [start, ...stations.filter((z) => z > start + 0.001 && z < end - 0.001), end]) {
      const distance = Math.min(Math.abs(z - b.axles[0]), Math.abs(z - b.axles[1]));
      const low =
        distance <= radius ? b.radius + Math.sqrt(Math.max(0, radius ** 2 - distance ** 2)) : 0.32;
      const nose = Math.max(0, (z - front) / (half - front));
      const tail = Math.max(0, (rear - z) / (half + rear));
      const rearDrop = pickup ? 0.2 * Math.min(1, tail * 8) : 0.075 * tail ** 2;
      const high = b.belt - (b.belt - endTop) * nose ** 1.55 - rearDrop;
      const corner = 0.122 * (Math.abs(z) / half) ** 10;
      const flare = 0.047 * Math.exp(-((distance / 0.64) ** 2));
      const section = (x: number, t: number) =>
        positions.push(
          x - corner,
          low + (high - low) * t,
          z - (sculpted ? 0.105 * nose ** 6 : 0) + (sporty ? 0.147 * tail ** 6 : 0),
        );
      section(-0.083, 0);
      section(0.005 + flare, 0);
      section(0.026 + flare, 0.045);
      section(0.036 + flare, 0.19);
      section(0.028 + flare, 0.32);
      section(0.044 + flare * 0.7, 0.72);
      section(0.057 + flare * 0.5, 0.82);
      section(0.049 + flare * 0.4, 0.87);
      section(-0.012, 0.986);
      section(-0.038, 1);
      section(-0.083, 1);
    }
    return loft(positions, 11);
  }
  const windows: Point[] = [
    [rear + 0.07, b.belt + 0.035],
    [front - 0.05, b.belt + 0.035],
    [roofFront, b.roof - 0.09],
    [roofRear, b.roof - 0.09],
  ];
  const fixedPanels: BufferGeometry[] = [],
    fixedWindows: BufferGeometry[] = [];
  let cursor = -half;
  for (const [index, [start, end]] of [...b.doors.entries()].sort((a, c) => a[1][0] - c[1][0])) {
    if (start > cursor) fixedPanels.push(sidePanel(cursor, start));
    const quarter = clip(windows, cursor, start - 0.035);
    if (quarter.length > 2) fixedWindows.push(extrudeSide(quarter));
    blueprintGeometries[`${model}-door${index}` as BlueprintShape] = sidePanel(
      start + 0.004,
      end - 0.004,
    );
    blueprintGeometries[`${model}-glass${index}` as BlueprintShape] = extrudeSide(
      clip(windows, start + 0.05, end - 0.05),
    );
    cursor = end;
  }
  fixedPanels.push(sidePanel(cursor, half));
  const quarter = clip(windows, cursor + 0.035, half);
  if (quarter.length > 2) fixedWindows.push(extrudeSide(quarter));
  blueprintGeometries[`${model}-flank`] = mergeGeometries(fixedPanels)!;
  blueprintGeometries[`${model}-quarter`] = fixedWindows.length
    ? mergeGeometries(fixedWindows)!
    : new BufferGeometry();
  for (const g of [...fixedPanels, ...fixedWindows]) g.dispose();
  blueprintGeometries[`${model}-hood`] = shell([
    { z: front - 0.05, width: b.width - 0.1, y: b.belt - 0.12, height: 0.24 },
    { z: front + (half - front) * 0.3, width: b.width - 0.06, y: b.belt - 0.14, height: 0.23 },
    { z: half - 0.12, width: b.width - 0.25, y: endTop - 0.08, height: 0.2 },
    { z: half - 0.025, width: b.width - 0.36, y: endTop - 0.12, height: 0.13 },
  ]);
  if (sculpted) {
    const hood = blueprintGeometries[`${model}-hood`];
    const a = hood.getAttribute("position");
    for (let i = 0; i < a.count; i++) {
      const x = Math.abs(a.getX(i)),
        u = Math.max(0, (a.getZ(i) - front) / (half - front));
      a.setZ(i, a.getZ(i) - 0.16 * x ** 4 * u);
      a.setY(i, a.getY(i) + 0.038 * Math.exp(-(((x - 0.7 + 0.19 * u) / 0.095) ** 2)));
    }
    hood.computeVertexNormals();
    const lamp = model === "sport" ? 0.68 : b.belt - 0.36;
    const edge = b.width / 2 - 0.073;
    blueprintGeometries[`${model}-nose`] = fascia(-edge, edge, half, (t) => {
      const corner = (2 * t - 1) ** 6,
        chin = 0.291 + 0.045 * corner;
      return [
        [-0.26, chin + 0.04],
        [-0.26, endTop - 0.1],
        [-0.14, endTop - 0.066],
        [-0.075, endTop - 0.069],
        [-0.03, lamp + 0.085],
        [-0.007, lamp + 0.045],
        [-0.004, lamp - 0.076],
        [0.008, 0.59],
        [0.017, 0.565],
        [-0.007, 0.43],
        [0.006, 0.385],
        [0.012, chin + 0.055],
        [-0.004, chin + 0.019],
        [-0.08, chin],
      ];
    });
    blueprintGeometries[`${model}-grille`] = fascia(-0.5, 0.5, half, (t) => {
      const corner = (2 * t - 1) ** 6;
      return inset(0.415 + 0.135 * corner, lamp + 0.017 - 0.036 * corner, 0.024);
    });
    // Build one right and one left optical unit with identical handed curvature.
    for (const side of [-1, 1]) {
      const unit = (profile: (u: number) => Point[]) =>
        fascia(side < 0 ? -0.932 : 0.43, side < 0 ? -0.43 : 0.932, half, (t) =>
          profile(side < 0 ? 1 - t : t),
        );
      const top = (u: number) => lamp + 0.042 + 0.076 * u - 0.028 * u ** 6;
      const suffix = side < 0 ? "-left" : "";
      blueprintGeometries[`${model}-lens${suffix}`] = unit((u) =>
        inset(lamp - 0.065 - 0.048 * Math.sin(u * Math.PI) + 0.107 * u ** 4, top(u), 0.013),
      );
      blueprintGeometries[`${model}-daylight${suffix}`] = unit((u) =>
        inset(top(u) - 0.038 - 0.044 * (1 - u) ** 12, top(u) - 0.014, 0.021),
      );
      blueprintGeometries[`${model}-intake${suffix}`] = fascia(
        side < 0 ? -0.87 : 0.56,
        side < 0 ? -0.56 : 0.87,
        half,
        (t) => {
          const u = side < 0 ? 1 - t : t;
          return inset(0.396 + 0.036 * u, 0.47 + 0.128 * u - 0.045 * u ** 8, 0.019);
        },
      );
    }
  }
  if (sporty) {
    const edge = b.width / 2 - 0.075;
    const lamp = b.belt - 0.26;
    // Mirror the transverse sweep of the nose, keeping the optics flush at the corners.
    const tail = (a: number, c: number, section: (t: number) => Point[]) =>
      fascia(a, c, half - 0.016, section).rotateY(Math.PI);
    blueprintGeometries[`${model}-tail`] = tail(-edge, edge, (t) => {
      const lift = 0.048 * (2 * t - 1) ** 4;
      return [
        [-0.26, 0.36],
        // Deck and rear fascia form one continuous skin above the tail lamps.
        [-(half + rear) - 0.21, b.belt - 0.16],
        [-(half + rear) - 0.21, b.belt - 0.004 - lift * 0.31],
        [-0.24, b.belt - 0.027 - lift * 0.33],
        [-0.072, b.belt - 0.054 - lift * 0.52],
        [-0.032, b.belt - 0.073 - lift * 0.46],
        [-0.008, lamp + 0.083],
        [0.002, lamp + 0.05],
        [-0.005, lamp - 0.075],
        [-0.023, 0.66],
        [0.008, 0.61],
        [0.014, 0.48 + lift],
        [-0.005, 0.397 + lift],
        [-0.045, 0.32 + lift],
        [-0.17, 0.306 + lift],
      ];
    });
    for (const side of [-1, 1]) {
      const suffix = side < 0 ? "-left" : "";
      const unit = (profile: (u: number) => Point[]) =>
        tail(side > 0 ? -0.943 : 0.418, side > 0 ? -0.418 : 0.943, (t) =>
          profile(side > 0 ? 1 - t : t),
        );
      const top = (u: number) => lamp + 0.025 + 0.104 * u - 0.054 * u ** 8;
      blueprintGeometries[`${model}-tailLens${suffix}`] = unit((u) =>
        inset(lamp - 0.096 + 0.046 * u + 0.067 * u ** 7, top(u), 0.022),
      );
      blueprintGeometries[`${model}-tailLed${suffix}`] = unit((u) =>
        inset(top(u) - 0.047 - 0.069 * (1 - u) ** 12 - 0.048 * u ** 12, top(u) - 0.015, 0.032),
      );
      blueprintGeometries[`${model}-tailVent${suffix}`] = unit((u) =>
        inset(0.477 + 0.065 * u, 0.504 + 0.139 * u - 0.04 * u ** 6, 0.022),
      );
    }
  }
  if (!sporty)
    blueprintGeometries[`${model}-boot`] = shell([
      { z: -half + 0.015, width: b.width - 0.31, y: b.belt - 0.164, height: 0.19 },
      { z: -half + 0.19, width: b.width - 0.21, y: b.belt - 0.128, height: 0.21 },
      { z: rear + 0.03, width: b.width - 0.1, y: b.belt - 0.1, height: 0.2 },
    ]);
  if (model === "sport") {
    // Thin cambered blade. Its ends sweep forward and down into the deck shoulders.
    const blade = shell(
      [-1, -0.92, -0.7, -0.4, 0, 0.4, 0.7, 0.92, 1].map((u) => ({
        z: u * (b.width / 2 - 0.14),
        width: 0.236 - 0.082 * u ** 4,
        y: b.belt + 0.068 - 0.062 * u ** 4,
        height: 0.059 - 0.023 * u ** 4,
      })),
    ).rotateY(Math.PI / 2);
    const a = blade.getAttribute("position");
    for (let i = 0; i < a.count; i++) {
      const z = a.getZ(i);
      a.setY(i, a.getY(i) - z * 0.13);
      a.setZ(i, -half + 0.165 + z + 0.095 * a.getX(i) ** 4);
    }
    blade.computeVertexNormals();
    blueprintGeometries["sport-spoiler"] = blade;
  }
  blueprintGeometries[`${model}-roof`] = shell([
    { z: roofRear - 0.06, width: b.width - 0.42, y: b.roof - 0.037, height: 0.066 },
    { z: roofRear + 0.16, width: b.width - 0.36, y: b.roof - 0.008, height: 0.104 },
    { z: (roofRear + roofFront) / 2, width: b.width - 0.35, y: b.roof + 0.016, height: 0.116 },
    { z: roofFront - 0.15, width: b.width - 0.37, y: b.roof - 0.009, height: 0.1 },
    { z: roofFront + 0.06, width: b.width - 0.44, y: b.roof - 0.03, height: 0.065 },
  ]);
  blueprintGeometries[`${model}-windshield`] = screen(
    b.width - 0.23,
    [front, b.belt],
    [roofFront + 0.015, b.roof - 0.045],
  );
  blueprintGeometries[`${model}-backlight`] = screen(
    b.width - 0.24,
    [rear, b.belt],
    [roofRear - 0.015, b.roof - 0.045],
  );
  for (const section of ["flank", "door0", "door1", "glass0", "glass1", "quarter"] as const) {
    let g = blueprintGeometries[`${model}-${section}`];
    if (!g?.attributes["position"]) continue;
    const a = g.attributes["position"]!;
    const window = section.startsWith("glass") || section === "quarter";
    if (window)
      for (let i = 0; i < a.count; i++) {
        const inset = 0.035 + Math.max(0, (a.getY(i) - b.belt) / (b.roof - b.belt)) * 0.12;
        a.setX(i, a.getX(i) - inset);
      }
    g.deleteAttribute("normal");
    g.deleteAttribute("uv");
    const smooth = mergeVertices(g);
    g.dispose();
    g = smooth;
    g.computeVertexNormals();
    blueprintGeometries[`${model}-${section}`] = g;
    const left = g.clone().scale(-1, 1, 1);
    // Mirroring the geometry (not a negative instance scale) keeps front faces and normals valid.
    const index = left.index!;
    for (let i = 0; i < index.count; i += 3) {
      const value = index.getX(i + 1);
      index.setX(i + 1, index.getX(i + 2));
      index.setX(i + 2, value);
    }
    left.computeVertexNormals();
    blueprintGeometries[`${model}-${section}-left`] = left;
  }
}
