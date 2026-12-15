import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { CAR_BLUEPRINTS } from "../vehicles/blueprints.ts";
import type { Vec3 } from "../world/layout";
import type { BlueprintShape } from "./blueprint-geometry";

// Folded panels meet at shared stations. A hard normal on each fold preserves the
// straight silhouette even under the moving reflections of the chase camera.
export function bajaGeometries() {
  const b = CAR_BLUEPRINTS["baja-ev"];
  const half = b.length / 2,
    ridge = b.roofEnds[0],
    shoulder = b.width / 2 - 0.055;
  const belt = (z: number) => b.belt - 0.032 * z;
  const end = (sign: number, x: number) =>
    sign * (half - (sign > 0 ? Math.max(0, Math.abs(x) - 0.62) * 0.22 : 0));
  const front = end(1, shoulder);
  const top = (z: number) => {
    const tip = z > ridge ? front : -half;
    return b.roof + ((belt(tip) - b.roof) * (z - ridge)) / (tip - ridge);
  };
  const coords = new Map<BlueprintShape, number[]>();
  // The sign of the dominant normal is explicit for mirrored panels and wheel wells.
  function face(name: BlueprintShape, axis: number, ...points: Vec3[]) {
    const vertices = coords.get(name) ?? [];
    coords.set(name, vertices);
    const a = points[0]!;
    for (let i = 2; i < points.length; i++) {
      const p = points[i - 1]!,
        q = points[i]!;
      const normal = new Vector3(...p)
        .sub(new Vector3(...a))
        .cross(new Vector3(...q).sub(new Vector3(...a)));
      if (normal.lengthSq() < 1e-14) continue;
      if (normal.getComponent(Math.abs(axis) - 1) * axis < 0) vertices.push(...a, ...q, ...p);
      else vertices.push(...a, ...p, ...q);
    }
  }
  const edge = (z: number, y = top(z)) => shoulder - (y - belt(z)) * 0.255;
  for (const side of [1, -1]) {
    const suffix = side < 0 ? "-left" : "";
    const sideAt = (z: number, y = belt(z), x = edge(z, y)): Vec3 => [side * x, y, z];
    const flank: BlueprintShape = `baja-ev-flank${suffix}`;
    const trim: BlueprintShape = `baja-ev-trim${suffix}`;
    const flare: BlueprintShape = `baja-ev-flare${suffix}`;
    const lower = (name: BlueprintShape, a: number, c: number) => {
      const crease = (z: number) => sideAt(z, 0.606, 1.078);
      face(name, side, sideAt(a), sideAt(c), crease(c), crease(a));
      face(name, side, crease(a), crease(c), sideAt(c, 0.39, 1.012), sideAt(a, 0.39, 1.012));
    };
    for (const axle of b.axles) {
      const outer = [
        [-0.68, 0.39],
        [-0.43, 1.074],
        [0.43, 1.074],
        [0.68, 0.39],
      ] as const;
      const inner = [
        [-0.594, 0.39],
        [-0.365, 0.99],
        [0.365, 0.99],
        [0.594, 0.39],
      ] as const;
      const arch = (i: number, inside: boolean, x: number) => {
        const [z, y] = (inside ? inner : outer)[i]!;
        return sideAt(axle + z, y, x);
      };
      for (let j = 0; j < 3; j++) {
        const a = axle + outer[j]![0],
          c = axle + outer[j + 1]![0];
        const root = (k: number) => arch(k, false, k === 0 || k === 3 ? 1.012 : 1.07);
        face(flank, side, sideAt(a), sideAt(c), root(j + 1), root(j));
        const outward = [-3, 2, 3][j]!;
        face(
          flare,
          outward,
          root(j),
          root(j + 1),
          arch(j + 1, false, 1.117),
          arch(j, false, 1.117),
        );
        face(
          flare,
          side,
          arch(j, false, 1.117),
          arch(j + 1, false, 1.117),
          arch(j + 1, true, 1.137),
          arch(j, true, 1.137),
        );
        face(
          trim,
          -outward,
          arch(j, true, 1.137),
          arch(j + 1, true, 1.137),
          arch(j + 1, true, 0.73),
          arch(j, true, 0.73),
        );
      }
      // Close the crease where the flat wheel surround meets the folded rocker.
      for (const z of [axle - 0.68, axle + 0.68])
        face(flank, z < axle ? 3 : -3, sideAt(z), sideAt(z, 0.606, 1.078), sideAt(z, 0.39, 1.012));
      if (axle < 0) lower(flank, -half, axle - 0.68);
      else lower(flank, axle + 0.68, front);
    }
    for (const z of [-half, front]) {
      const sign = Math.sign(z);
      const outside = (y: number) => sideAt(z + sign * 0.009, y, shoulder);
      face(
        trim,
        side,
        sideAt(z, 0.647, 1.077),
        outside(0.656),
        outside(0.388),
        sideAt(z, 0.39, 1.012),
      );
      face(
        trim,
        side,
        sideAt(z, 0.39, 1.012),
        outside(0.388),
        sideAt(z - sign * 0.09, 0.313, shoulder * 0.94),
      );
      face(flank, sign * 3, sideAt(z), sideAt(z, 0.645, shoulder), sideAt(z, 0.647, 1.077));
    }
    lower(trim, b.doors[1][1], b.doors[0][0]);
    // Both windows and the narrow metal belt move with their own door. The
    // triangular front quarter window and rear sail remain on the body.
    const windowBand = (a: number, c: number, panel: BlueprintShape, glass: BlueprintShape) => {
      const low = (z: number) => sideAt(z, belt(z) + 0.085);
      const high = (z: number) => sideAt(z, top(z) - 0.063);
      face(panel, side, sideAt(a), sideAt(c), low(c), low(a));
      face(glass, side, low(a), low(c), high(c), high(a));
      face(flank, side, high(a), high(c), sideAt(c, top(c)), sideAt(a, top(a)));
    };
    for (const [i, [a, c]] of b.doors.entries()) {
      const door = `baja-ev-door${i}${suffix}` as BlueprintShape;
      const glass = `baja-ev-glass${i}${suffix}` as BlueprintShape;
      lower(door, a, c);
      const lo = i === 0 ? a + 0.026 : a + 0.048;
      const hi = c - 0.028;
      for (const [start, stop] of [
        [a, lo],
        [hi, c],
      ] as const)
        windowBand(start, stop, door, trim);
      if (lo < ridge && hi > ridge) {
        windowBand(lo, ridge, door, glass);
        windowBand(ridge, hi, door, glass);
      } else windowBand(lo, hi, door, glass);
    }
    windowBand(b.doors[1][1], b.doors[0][0], trim, trim);
    windowBand(b.doors[0][1], 2.21, flank, `baja-ev-quarter${suffix}`);
    face(flank, side, sideAt(2.21), sideAt(front), sideAt(2.21, top(2.21)));
    face(flank, side, sideAt(-half), sideAt(-1.1), sideAt(-1.1, top(-1.1)));
    const mirror: BlueprintShape = `baja-ev-mirror${suffix}`;
    const base = sideAt(0.96, 1.343, 1.01),
      tip = sideAt(0.91, 1.382, 1.328);
    const peak = sideAt(0.928, 1.538, 1.198),
      nose = sideAt(1.1, 1.385, 1.15);
    face(mirror, -3, base, tip, peak);
    face(mirror, 2, base, peak, nose);
    face(mirror, side, peak, tip, nose);
    face(mirror, -2, base, tip, nose);
  }
  const line = (z: number, side: number, inset = 0): Vec3 => [side * (edge(z) - inset), top(z), z];
  for (const [a, c, section] of [
    [-half, -1.18, "boot"],
    [-1.18, ridge, "backlight"],
    [ridge, 2.02, "windshield"],
    [2.02, front, "hood"],
  ] as const) {
    const border = section === "hood" ? 0 : section === "boot" ? 0.102 : 0.046;
    face(
      `baja-ev-${section}`,
      2,
      line(a, -1, border),
      line(c, -1, border),
      line(c, 1, border),
      line(a, 1, border),
    );
    if (border)
      for (const side of [-1, 1])
        face(
          "baja-ev-roof",
          2,
          line(a, side),
          line(a, side, border),
          line(c, side, border),
          line(c, side),
        );
  }
  // Chamfered nose and one continuous lamp ribbon, including both corners.
  for (const sign of [1, -1]) {
    const tip = sign > 0 ? front : -half;
    const point = (x: number, y: number, offset = 0): Vec3 => [x, y, end(sign, x) + sign * offset];
    const xs = [-shoulder, -0.62, 0.62, shoulder];
    for (let i = 1; i < xs.length; i++) {
      const a = xs[i - 1]!,
        c = xs[i]!;
      const band = (name: BlueprintShape, y: number, h: number, offset = 0) =>
        face(
          name,
          sign * 3,
          point(a, y, offset),
          point(c, y, offset),
          point(c, h, offset),
          point(a, h, offset),
        );
      const y = belt(tip);
      if (sign > 0) face("baja-ev-hood", 2, [a, y, tip], [c, y, tip], point(c, y), point(a, y));
      band(sign > 0 ? "baja-ev-nose" : "baja-ev-tail", 0.645, y);
      band("baja-ev-grille", y - 0.084, y - 0.006, 0.003);
      band(sign > 0 ? "baja-ev-daylight" : "baja-ev-tailLed", y - 0.061, y - 0.021, 0.006);
      band("baja-ev-grille", 0.388, 0.656, 0.009);
      const lip = (x: number): Vec3 => [x * 0.94, 0.313, end(sign, x) - sign * 0.09];
      face(
        "baja-ev-grille",
        sign * 3,
        point(a, 0.388, 0.009),
        point(c, 0.388, 0.009),
        lip(c),
        lip(a),
      );
    }
  }
  for (let i = 0; i < 40; i++) {
    const angle = (i * Math.PI) / 20;
    const block = (x: number, t: number, r: number): Vec3 => [
      x,
      Math.cos(angle + t) * r,
      Math.sin(angle + t) * r,
    ];
    const axis =
      Math.abs(Math.cos(angle)) > 0.7
        ? Math.sign(Math.cos(angle)) * 2
        : Math.sign(Math.sin(angle)) * 3;
    for (const side of [-1, 1]) {
      const a = block(side * 0.096, 0.016, 0.429),
        c = block(side * 0.096, 0.124, 0.429);
      face("baja-ev-tread", axis, a, c, block(0, 0.16, b.radius), block(0, 0.04, b.radius));
      face(
        "baja-ev-tread",
        side,
        a,
        c,
        block(side * 0.105, 0.124, 0.391),
        block(side * 0.105, 0.016, 0.391),
      );
    }
  }
  return Object.fromEntries(
    [...coords].map(([name, vertices]) => {
      const g = new BufferGeometry();
      g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
      g.computeVertexNormals();
      return [name, g];
    }),
  );
}
