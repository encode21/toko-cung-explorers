import {
  BoxGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  PlaneGeometry,
  RingGeometry,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { trailX, type ArenaMap } from "../../../relay/arena-world.mjs";

type Place = (
  shape: BufferGeometry,
  color: string,
  x: number,
  y: number,
  z: number,
  yaw?: number,
  lit?: boolean,
) => void;

// The path is part of the arena, so the camera can follow a player through the split gate.
export function buildCaldera(map: ArenaMap, stage: number, add: Place) {
  const { wall: w, depth: d } = map,
    { length, width } = map.trail!;
  const end = d + length,
    level = -3.6;
  const stone = ["#645360", "#66525d", "#704f58", "#534554"][stage]!;
  const basalt = "#453342",
    metal = "#342731",
    brass = "#d59546";
  const box = (
    x: number,
    y: number,
    z: number,
    b: number,
    h: number,
    t: number,
    c: string,
    a = 0,
    lit = false,
  ) => add(new BoxGeometry(b, h, t), c, x, y, z, a, lit);
  const grain = (i: number) => 0.5 + 0.5 * Math.sin(i * 13.73 + stage * 6.12);
  function rock(x: number, y: number, z: number, r: number, h: number, a: number, c = basalt) {
    const geometry = new DodecahedronGeometry(1, r > 2 && r < 7 ? 1 : 0);
    const vertices = geometry.getAttribute("position");
    // Displace coincident corners together so the chipped faces stay watertight.
    for (let i = 0; i < vertices.count; i++) {
      const u = vertices.getX(i),
        v = vertices.getY(i),
        w = vertices.getZ(i);
      const chip = 0.82 + 0.23 * grain(x + u * 1.65 + v * 0.24 - w * 0.9);
      vertices.setXYZ(
        i,
        r * (u * chip + v * 0.16 * Math.sin(a)),
        h * (v * chip + 0.16 * u * Math.sin(z) + 0.11 * w),
        r * w * chip * (0.71 + 0.26 * grain(z)),
      );
    }
    geometry.computeVertexNormals();
    add(geometry, c, x, y, z, a);
  }

  // A continuous, crooked causeway with a rough silhouette outside the collision boundary.
  const road = new PlaneGeometry(2 * width, length, 8, length).rotateX(-Math.PI / 2);
  const points = road.getAttribute("position");
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i) + d + length / 2;
    const edge = Math.abs(x) > width - 0.01;
    points.setXYZ(
      i,
      x + trailX(map, z) + (edge ? Math.sign(x) * (0.25 + 0.17 * Math.cos(z * 3)) : 0),
      edge ? -0.09 : -0.04 + 0.038 * Math.sin(i * 17.33),
      z,
    );
  }
  road.computeVertexNormals();
  add(road, "#43353d", 0, 0, 0);
  // Broad ledges of cooled lava, broken into smaller pieces towards the path.
  for (let i = 0; i <= length; i++) {
    const z = d + i,
      x = trailX(map, z);
    box(x, -1.96, z, width * 2 - 0.2, 3.62, 1.09, basalt);
    for (const s of [-1, 1]) {
      const side = x + s * (width + 0.38);
      const k = i + s * 73 + stage * 29;
      const ledge = 0.5 + 0.25 * Math.sin(k * 0.57) + 0.25 * Math.cos(k * 0.22);
      rock(side, -1.36, z, 1.38 + grain(k) * 0.54, 1.59 + ledge * 0.56, k);
      if (grain(k + 11) > 0.54) {
        const r = 0.65 + ledge * 1.95;
        rock(side + s * r * 0.74, -0.84, z + 0.37, r, 1.18 + ledge * 1.34, k, "#392c36");
      }
      const r = 0.09 + 0.39 * grain(k * 4.89);
      rock(side - s * (0.51 + grain(k + 4) * 0.78), -0.042, z, r, 0.68 * r, k, "#513a40");
    }
  }
  // Stone pavers around an open bronze grate. The red centre of the bridge is the only hot tile.
  for (let x = -w; x < w; x += 2)
    for (let z = -d; z < d; z += 2) {
      if (stage === 1 ? Math.abs(x + 1) === 5 : Math.max(Math.abs(x + 1), Math.abs(z + 1)) < 12)
        continue;
      box(x + 1, -0.22, z + 1, 1.995, 0.44, 1.995, (x * 3 + z * 7) % 6 === 0 ? "#695661" : stone);
    }
  if (stage === 1) {
    for (const s of [-1, 1]) {
      for (let z = -d; z < d; z += 0.5) box(s * 5, -0.08, z, 2, 0.16, 0.14, metal);
      for (const x of [4, 5, 6]) box(s * x, -0.064, 0, 0.075, 0.15, d * 2, brass);
    }
    for (let i = -3; i <= 3; i++) box(i * 0.54, 0.028, 0, 0.09, 0.012, 3.6, "#ffb833", 0.13, true);
  } else {
    // Stretch just the outer vertices of the annulus to meet the square paving.
    const outer = new RingGeometry(11.6, 12, 96).rotateX(-Math.PI / 2);
    const v = outer.getAttribute("position");
    for (let i = 97; i < v.count; i++) {
      const x = v.getX(i),
        z = v.getZ(i),
        k = 12 / Math.max(Math.abs(x), Math.abs(z));
      v.setXYZ(i, x * k, 0, z * k);
    }
    add(outer, stone, 0, 0, 0);
    const disc = (r: number, y: number, c: string) =>
      add(new CylinderGeometry(r, r, 0.36, 72), c, 0, y - 0.18, 0);
    disc(7.9, 0.003, brass);
    disc(7.74, 0.011, stone);
    disc(4.7, 0.02, brass);
    disc(4.6, 0.028, "#5d4551");
    disc(1.5, 0.04, brass);
    disc(1.28, 0.048, "#8f5033");
    for (let i = 0; i < 96; i++) {
      const a = (i * Math.PI) / 48,
        x = Math.sin(a),
        z = Math.cos(a);
      box(x * 9.75, -0.12, z * 9.75, i % 6 === 0 ? 0.42 : 0.14, 0.24, 3.95, metal, a);
      if (i % 6 === 0) {
        box(x * 9.75, 0.007, z * 9.75, 0.08, 0.02, 3.9, brass, a);
        const ray = new CylinderGeometry(0.01, 0.43, i % 12 ? 1.5 : 2.6, 4)
          .scale(1, 1, 0.035)
          .rotateX(Math.PI / 2);
        const r = i % 12 ? 2.21 : 2.79;
        add(ray, brass, x * r, 0.04, z * r, a);
      }
    }
    for (const r of [8.04, 8.9, 9.75, 10.6, 11.5]) {
      add(new RingGeometry(r - 0.077, r + 0.077, 96).rotateX(-Math.PI / 2), brass, 0, 0.014, 0);
    }
  }
  for (const s of [-1, 1]) {
    box(s * w, -0.2, 0, 0.22, 0.47, d * 2, brass);
    for (let i = -d; i < d; i += 2) rock(s * (w + 0.42), -1.82, i, 1.54, 1.87, i);
    for (const t of [-1, 1]) {
      const half = s > 0 ? width : 2.5;
      box((w + half) * 0.5 * t, -0.19, s * d, w - half, 0.43, 0.22, brass);
      for (let i = half + 1; i < w; i += 2) rock(i * t, -1.82, s * (d + 0.29), 1.6, 1.84, i);
      // Twin stepped gates, set outside the playable width.
      const h = s > 0 ? 6 : 8;
      const z = s * (d + 1.82);
      rock((half + 1.8) * t, -2.5, z, 3.65, 2.7, z);
      for (let i = 0; i < h; i++) {
        const b = 3.48 - i * 0.407,
          x = t * (half + b / 2 + 0.15);
        box(x, i + 0.45, z, b, 0.95, b, "#72372f");
        box(x, i + 0.91, z, b + 0.44, 0.2, b + 0.44, basalt);
        box(
          x,
          i + 0.75,
          z,
          b + 0.24,
          0.082,
          b + 0.24,
          i % 3 ? "#a67548" : "#fe9732",
          0,
          i % 3 === 0,
        );
      }
    }
  }

  // Lake, mineral crust and cascades, all below the combat surface.
  const lava = [
    // Fine enough for the swell in CraterLava.
    new PlaneGeometry(164, length + 132, 54, Math.round((length + 132) / 3))
      .rotateX(-Math.PI / 2)
      .translate(0, level, length / 2),
  ];
  // The hot tile on the bridge burns like the lake.
  if (stage === 1) lava.push(new PlaneGeometry(4, 4).rotateX(-Math.PI / 2).translate(0, 0.022, 0));
  for (let i = 0; i < length + 90; i++) {
    const a = i * 2.4,
      z = -38 + ((i * 37.71) % (end + 53));
    const span = z > d + 4 ? width + Math.abs(trailX(map, z)) + 2.6 : w;
    const x = (span + 3.4 + ((i * 17) % 21)) * (i % 2 ? 1 : -1);
    rock(x, level - 0.45, z, 1 + (i % 7) * 0.45, 1.3 + (i % 5) * 0.35, a);
    if (i % 4 === 0 && Math.abs(x) > 22) {
      rock(x, level - 1.1, z, 5.5, 5 + grain(i) * 5, i, "#3a2932");
      rock(x + 1, level - 0.5, z + 2.1, 4, 3.7, i * 0.47);
    }
  }
  for (let i = 0; i < 112; i++) {
    const a = (i * Math.PI) / 56,
      h = 15 + ((i * 19) % 18),
      r = 42 + ((i * 7) % 9);
    const x = Math.sin(a) * r,
      z = length * 0.5 + Math.cos(a) * (r + length / 2 + 10);
    rock(x, 4, z, 8.1, h, a, i % 3 ? "#503544" : "#372934");
    if (i % 4 === 0 && Math.abs(x) > 34) rock(x * 0.8, level, z, 6.5, 10 + (i % 11), i);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < (end + 42) / 24; i++) {
      const z = -33 + i * 24 + s * 5,
        x = s * (i % 2 ? 36 : 31),
        h = 9 + ((i * 7 + stage) % 12);
      box(x + s * 4, h / 2 + level, z, 8, h, 11, basalt);
      for (const j of [-1, 0, 1]) {
        const b = j === 0 ? 3.1 : 1.03;
        lava.push(
          new PlaneGeometry(b, h + 0.2)
            .rotateY((-s * Math.PI) / 2)
            .translate(x - s * 0.06, h / 2 + level, z + j * 2.45),
        );
      }
      for (const j of [-1, 1]) rock(x, 3, z + j * 6, 4.8, h, i);
    }
  }
  // Lit rock behind the far gate keeps it readable from the approach.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (6 + i * 8),
        z = -d - 17 + i * 1.4,
        h = 11 + ((i * 3 + stage * 2) % 8);
      box(x, level + h / 2, z - 2, 8, h, 4, basalt);
      lava.push(
        new PlaneGeometry(i === 1 ? 3.7 : 1.7, h + 0.12).translate(x, level + h / 2, z + 0.05),
      );
      rock(x - s * 3.85, 2, z, 3.75, h, i);
      rock(x + s * 2.1, level, z + 4, 3.9, h * 0.47, i);
    }
  }
  // An unbroken ceiling replaces the sky; the hanging rock varies with each chamber.
  box(0, 28, length / 2, 150, 3, length + 132, "#3d2932");
  for (let i = 0; i < length + 90; i++) {
    const x = Math.sin(i * 2.4) * 37,
      z = ((i * 41.14) % (end + 62)) - 43,
      h = 5 + ((i * 17) % 10);
    rock(x, 25, z, 10, h, i, "#402c3c");
  }
  return mergeGeometries(lava);
}
