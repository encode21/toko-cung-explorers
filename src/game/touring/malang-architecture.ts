import { malangX, malangZ } from "./model.ts";
import * as T from "three";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { mosque } from "./regions";

export const malangShops = [
  "Toko Bunga",
  "Oleh-oleh",
  "Apotek",
  "Batik Malang",
  "Toko Buku",
  "Roti Bakar",
  "Warung",
  "Bengkel",
];
// Two breaks in the north arcade frame the trees and hills from the fountain.
export const malangNorth = [-75, -54, -21, 0, 21, 54, 75].map((offset) => ({
  x: malangX + offset,
  z: malangZ - 68,
  tower: offset === 0 || Math.abs(offset) === 54,
}));

export const awnings = [
  "#ad455c",
  "#935531",
  "#287867",
  "#924332",
  "#355377",
  "#bd6325",
  "#35756b",
  "#384b60",
];
export const wood = "#814728",
  teak = "#b16c3b",
  cream = "#ffeac0",
  gold = "#e3af58",
  iron = "#302f32";
export const sides = [-1, 1];

// Positions are in the same world frame as the GLB instances, with heights above the plaza.
function parts() {
  const items: OutdoorPart[] = [];
  const add = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    rx = 0,
    rz = 0,
  ) => items.push({ p: [x, 370 + y, z], s: [w, h, d], color, rx, rz });
  return { items, add };
}

export function buildings() {
  const masonry = parts(),
    columns = parts(),
    lamps = parts(),
    pools = parts(),
    shade = parts(),
    hoses = parts(),
    canopy = parts();
  const box = masonry.add,
    round = columns.add;
  const x = malangX;
  const shadow = (x: number, z: number, w: number, d: number) =>
    shade.add(x, 0.004, z, w, d, 1, "#fff", -Math.PI / 2);

  // Kedai. A timber pavilion with open bays, batten screens and two staffed counters.
  shadow(x, malangZ + 24, 21, 15.5);
  box(x, 2, malangZ + 30, 18, 4, 0.3, "#e7b77e");
  box(x, 0.45, malangZ + 29.82, 18, 0.9, 0.1, wood);
  box(x, 4, malangZ + 24, 19.4, 0.2, 14.7, "#623824");
  box(x, 5.87, malangZ + 24, 10.89, 0.51, 6.19, wood);
  box(x, 6.05, malangZ + 24, 12.2, 0.13, 7.44, teak);
  lamps.add(x, 5.89, malangZ + 24, 10.9, 0.26, 6.2, "#fac57a");
  for (let i = -7; i <= 7; i++) box(x + 0.74 * i, 5.89, malangZ + 24, 0.1, 0.46, 6.23, wood);
  for (const side of sides) {
    const u = x + 8 * side;
    box(u, 0.49, malangZ + 27, 0.16, 0.98, 5.9, "#8d4a28");
    for (const h of [1, 3.45]) box(u, h, malangZ + 27, 0.26, 0.14, 5.96, teak);
    for (let i = 0; i <= 22; i++) box(u, 2.23, malangZ + 24.1 + i * 0.26, 0.17, 2.44, 0.083, wood);
    for (const z of [malangZ + 18, malangZ + 29]) {
      box(u, 2, z, 0.4, 4, 0.4, wood);
      box(u, 0.34, z, 0.58, 0.68, 0.58, "#65564c");
      for (const h of [0.71, 3.52, 3.81]) box(u, h, z, 0.52, 0.11, 0.52, gold);
      box(u - 0.7 * side, 3.39, z, 1.86, 0.16, 0.23, teak, 0, -side * 0.68);
    }
    box(x, 4.12, malangZ + 24 + 7.32 * side, 19.53, 0.12, 0.22, teak);
    box(x + 9.62 * side, 4.12, malangZ + 24, 0.22, 0.12, 14.7, teak);
    const a = x + side * 3;
    shadow(a, malangZ + 23, 2.6, 3);
    shadow(a, malangZ + 26, 4.1, 1.6);
    box(a, 2.06, malangZ + 29.72, 4.46, 1.73, 0.22, wood);
    box(a, 2.06, malangZ + 29.59, 4.28, 1.55, 0.06, "#285046");
    for (let j = 0; j < 4; j++) {
      box(a, 1.56 + j * 0.31, malangZ + 29.54, 3.62, 0.08, 0.06, teak);
      for (let k = 0; k < 7; k++)
        round(
          a + (k - 3) * 0.52,
          1.71 + j * 0.31,
          malangZ + 29.52,
          0.15,
          0.22,
          0.15,
          [cream, "#b3412d", gold, "#72989b"][(j + k) % 4]!,
        );
    }
    // Counter, picnic table, paired benches, cups and saucers.
    box(a, 0.52, malangZ + 26, 3, 1.04, 0.8, "#73412a");
    for (let j = -7; j <= 7; j++) box(a + j * 0.19, 0.52, malangZ + 25.58, 0.16, 0.83, 0.06, teak);
    box(a, 1.08, malangZ + 26, 3.23, 0.12, 1, cream);
    box(a, 0.69, malangZ + 23, 1.7, 0.1, 1, teak);
    for (const s of sides) {
      box(a + s * 0.63, 0.33, malangZ + 23, 0.14, 0.66, 0.84, wood);
      box(a, 0.41, malangZ + 23 + s * 0.9, 1.7, 0.1, 0.4, teak);
      for (const d of sides)
        box(a + d * 0.65, 0.18, malangZ + 23 + s * 0.9, 0.12, 0.36, 0.36, wood);
      for (const z of [malangZ + 23, malangZ + 26]) {
        const y = z === malangZ + 23 ? 0.74 : 1.14;
        round(a + s * 0.52, y + 0.024, z, 0.29, 0.048, 0.29, cream);
        round(a + s * 0.52, y + 0.11, z, 0.17, 0.14, 0.17, "#fff5da");
        round(a + s * 0.52, y + 0.183, z, 0.14, 0.008, 0.14, "#582b19");
      }
      box(a + s * 1.38, 3.39, malangZ + 26, 0.05, 1.03, 0.05, wood);
    }
    box(a, 2.51, malangZ + 26, 3.16, 0.77, 0.13, wood);
    box(a, 0.13, malangZ + 27, 2.95, 0.26, 0.98, teak);
    for (const z of [malangZ + 18, malangZ + 23, malangZ + 28]) {
      const b = x + side * (z === malangZ + 18 ? 5.9 : 3);
      round(b, 3.57, z, 0.045, 0.8, 0.045, iron);
      round(b, 3.24, z, 0.63, 0.14, 0.63, wood);
      lamps.add(b, 3, z, 0.35, 0.38, 0.35, "#ffd68a");
      round(b, 2.79, z, 0.41, 0.08, 0.41, gold);
      pools.add(b, 0.014, z, 8, 1, 8, "#ffd4a1");
    }
  }

  // Rounded canopy, fascia, lit soffit and a pump display and hose on both approaches.
  const red = "#cf3930",
    white = "#f6f3df";
  shadow(malangX - 58, malangZ - 30, 26.4, 18.8);
  canopy.add(malangX - 58, 4.83, malangZ - 30, 1, 0.39, 1, white);
  canopy.add(malangX - 58, 5.27, malangZ - 30, 1.004, 0.53, 1.004, red);
  canopy.add(malangX - 58, 5.58, malangZ - 30, 1, 0.13, 1, white);
  for (let i = -7; i <= 7; i++)
    box(malangX - 58, 4.632, malangZ - 30 + i, 21.8, 0.026, 0.029, "#adacab");
  for (const s of sides) {
    lamps.add(malangX - 58, 4.83, malangZ - 30 + s * 8.5, 19.5, 0.1, 0.028, white);
    lamps.add(malangX - 58 + s * 11.5, 4.83, malangZ - 30, 0.028, 0.1, 13.5, white);
    for (const z of [malangZ - 35, malangZ - 25]) {
      for (let i = 0; i < 3; i++)
        box(
          malangX - 58 + s * 11.55,
          5.27,
          z + 0.36 * i,
          0.025,
          0.49,
          0.23,
          i ? white : gold,
          -0.44,
        );
    }
    const a = malangX - 58 + s * 6;
    shadow(a, malangZ - 30, 3.4, 2.6);
    box(a, 2.36, malangZ - 30, 0.5, 4.72, 0.5, white);
    box(a, 4.47, malangZ - 30, 1.09, 0.38, 1.09, "#a9adab");
    box(a, 0.12, malangZ - 30, 1.88, 0.24, 1.34, "#716c65");
    box(a, 0.71, malangZ - 30, 1.6, 1, 1.08, red);
    box(a, 1.55, malangZ - 30, 1.7, 0.87, 1.14, white);
    box(a, 2.03, malangZ - 30, 1.82, 0.15, 1.21, red);
    for (const side of sides) {
      const z = malangZ - 30 + side * 0.58;
      box(a, 1.57, z, 1.29, 0.56, 0.05, iron);
      lamps.add(a, 1.65, z + side * 0.04, 0.74, 0.21, 0.025, "#b3e1c7");
      for (const dx of [-0.22, 0, 0.22])
        box(a + dx, 1.39, z + side * 0.04, 0.14, 0.09, 0.05, dx === 0 ? gold : red);
      box(a, 3.94, malangZ - 30 + side * 0.87, 0.2, 0.24, 2.18, iron, -side * 0.61);
      box(a, 4.62, malangZ - 30 + side * 3, 2.45, 0.09, 0.81, iron);
      lamps.add(a, 4.54, malangZ - 30 + side * 3, 2.29, 0.09, 0.65, white);
      pools.add(a, 0.014, malangZ - 30 + side * 3, 12, 1, 10, "#fff6de");
      const u = a + side * 0.9;
      hoses.items.push({
        p: [u, 370, malangZ - 30],
        s: [1, 1, 1],
        ry: side > 0 ? 0 : Math.PI,
        color: iron,
      });
      box(u, 1.25, malangZ - 30 + side * 0.32, 0.14, 0.32, 0.16, s === 1 ? "#31876f" : gold);
      box(u, 1.45, malangZ - 30 + side * 0.32, 0.1, 0.27, 0.09, iron, 0, side * 0.78);
      box(u, 1.64, malangZ - 30, 0.16, 0.1, 0.11, iron);
    }
  }
  const hose = new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(0, 1.64, 0),
      new T.Vector3(0.26, 1.42, -0.09),
      new T.Vector3(0.22, 0.4, 0.06),
      new T.Vector3(0.16, 0.26, 0.32),
      new T.Vector3(0.06, 0.44, 0.43),
      new T.Vector3(0, 1.18, 0.32),
    ]),
    20,
    0.037,
    5,
  );
  return { masonry, columns, lamps, pools, canopy, shade, hoses, hose };
}

// Map by distance along each slope so the clay courses stay straight across the hips.
export function tiledRoof() {
  const positions: number[] = [],
    uv: number[] = [];
  const ridges = parts();
  function tier(w: number, d: number, h: number, rise: number, inset: number) {
    const run = Math.hypot(rise, inset);
    for (const s of sides) {
      const plane = (front: boolean, span: number, depth: number) => {
        // The long faces are trapezoids. The short faces converge into the top ridge.
        const corners = [
          [-1, 0],
          [1, 0],
          [1, 1],
          [-1, 0],
          [1, 1],
          [-1, 1],
        ] as const;
        for (const [dir, top] of span === inset ? corners.slice(0, 3) : corners) {
          const u = dir * (span - inset * top),
            v = depth - inset * top;
          positions.push(s * (front ? u : v), h + rise * top, s * (front ? v : -u));
          uv.push((u + span) / 1.08, (top * run) / 1.24);
        }
      };
      plane(true, w, d);
      plane(false, d, w);
      for (const t of sides) {
        const delta = new T.Vector3(-s * inset, rise, -t * inset);
        const rot = new T.Euler().setFromQuaternion(
          new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.clone().normalize()),
        );
        ridges.items.push({
          p: [
            malangX + s * (w - inset / 2),
            370 + h + rise / 2,
            malangZ + 24 + t * (d - inset / 2),
          ],
          s: [0.19, delta.length() + 0.18, 0.19],
          color: "#db8750",
          rx: rot.x,
          ry: rot.y,
          rz: rot.z,
        });
      }
    }
  }
  tier(9.7, 7.35, 4.1, 1.57, 4.26);
  tier(6.1, 3.72, 6.06, 2.67, 3.72);
  ridges.add(malangX, 8.72, malangZ + 24, 0.27, 5.57, 0.27, "#c86b3a", 0, Math.PI / 2);
  for (const side of sides)
    ridges.add(malangX + side * 2.77, 8.86, malangZ + 24, 0.22, 0.58, 0.22, gold, 0, -side * 0.7);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();

  const size = 64,
    data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const u = i % size,
      v = Math.floor(i / size);
    const roll = Math.cos((u * Math.PI) / 8),
      lap = v % 16;
    const shade =
      196 +
      23 * roll +
      (lap < 2 ? -54 : lap === 2 ? 23 : 0) +
      12 * Math.sin(Math.floor(u / 16) * 13 + Math.floor(v / 16) * 36);
    data.set([shade, shade, shade, 255], 4 * i);
  }
  const tiles = new T.DataTexture(data, size, size);
  tiles.wrapS = tiles.wrapT = T.RepeatWrapping;
  tiles.generateMipmaps = true;
  tiles.magFilter = T.LinearFilter;
  tiles.minFilter = T.LinearMipmapLinearFilter;
  tiles.needsUpdate = true;
  return { geometry, tiles, ridges };
}

export function market() {
  const awning = parts(),
    glass = parts(),
    towers = parts(),
    glow = parts(),
    pools = parts();
  // Match the window reveals, bays and minaret rings of art/world/touring_regions.py.
  function frontage(x: number, z: number, i: number, facing: number) {
    const color = awnings[i]!;
    const front = (distance: number) => z + distance * facing;
    for (let k = -2; k <= 2; k++) {
      const u = x + k * 3.7;
      if ((i + k) % 3 !== 0)
        glass.add(u, 5.8, front(6.79), 2.4, 1.85, 0.03, (i - k) % 2 ? "#edbe8b" : "#ae826d");
      glass.add(u, 1.79, front(6.78), 3.06, 2.34, 0.03, (k + i) % 2 ? "#d59858" : "#f8d497");
      if (facing < 0 ? i % 2 === 0 || k !== 0 : Math.abs(k) < 2) {
        // Individual striped valances along the front edge of the covered arcade.
        for (let j = -3; j <= 3; j++) {
          const cloth = j % 2 ? color : cream;
          awning.add(u + j * 0.5, 3.03, front(8.64), 0.5, 0.074, 1.46, cloth, facing * 0.31);
          awning.add(u + j * 0.5, 2.71, front(9.315), 0.5, 0.23, 0.07, cloth);
        }
      }
      if (k % 2 === 0) pools.add(u, 0.014, front(8.4), 9, 1, 8, "#e9b385");
    }
    for (const side of sides) {
      awning.add(x + side * 5.55, 3.95, front(7.5), 0.2, 0.9, 1.47, "#8d5c3c");
      awning.add(x + side * 5.55, 4.17, front(7.99), 0.12, 0.1, 0.59, iron);
      glow.add(x + side * 5.55, 3.9, front(8.22), 0.29, 0.42, 0.27, cream);
    }
    if (facing < 0) awning.add(x, 3.93, front(7.67), 7.62, 1.01, 1.1, color);
    // Recessed double doors within the existing, non-enterable shop shell.
    awning.add(x, 1.43, front(6.94), 2.13, 2.88, 0.21, "#553226");
    for (const side of sides) {
      glass.add(x + side * 0.48, 1.69, front(7.06), 0.79, 1.73, 0.04, "#f1ba79");
      awning.add(x + side * 0.48, 0.44, front(7.06), 0.79, 0.57, 0.04, wood);
      awning.add(x + side * 0.12, 1.22, front(7.14), 0.056, 0.42, 0.14, gold);
    }
    if (i % 3 !== 1) {
      // Alternate single and paired wrought-iron Juliet balconies.
      for (const offset of i % 3 ? [0] : [-3.7, 3.7]) {
        const u = x + offset;
        awning.add(u, 4.78, front(7.05), 3, 0.17, 1.06, cream);
        awning.add(u, 5.65, front(7.5), 2.86, 0.08, 0.1, iron);
        for (const side of sides)
          awning.add(u + side * 1.39, 5.65, front(7.02), 0.09, 0.08, 0.96, iron);
        for (let j = -4; j <= 4; j++)
          awning.add(u + j * 0.347, 5.24, front(7.5), 0.045, 0.82, 0.05, iron);
      }
    }
  }
  malangShops.forEach((_, i) => frontage(malangX - 70 + i * 20, malangZ + 42, i, -1));
  malangNorth.forEach(({ x, z }, i) => frontage(x, z, (i + 3) % awnings.length, 1));
  // Return the cornices and window bays around the exposed ends of each row.
  for (const s of sides) {
    for (const [offset, z] of [
      [70, malangZ + 42],
      [75, malangZ - 68],
      [21, malangZ - 68],
      [-54, malangZ - 68],
    ] as const) {
      const x = malangX + s * (offset + 9.47);
      for (const h of [3.55, 7.32]) awning.add(x, h, z, 0.44, 0.19, 13.28, cream);
      for (const dz of [-4, 0, 4]) {
        awning.add(x, 5.77, z + dz, 0.18, 2.1, 2.73, cream);
        glass.add(x + s * 0.11, 5.77, z + dz, 0.06, 1.86, 2.48, "#c39872");
        awning.add(x + s * 0.15, 5.77, z + dz, 0.08, 1.86, 0.085, iron);
        awning.add(x + s * 0.15, 6.23, z + dz, 0.08, 0.08, 2.48, iron);
        awning.add(x + s * 0.1, 4.78, z + dz, 0.44, 0.16, 2.83, "#59847a");
      }
    }
  }
  const x = malangX + mosque[0]!,
    z = malangZ - 20 + mosque[1]!;
  for (const side of sides) {
    const v = z + 15 * side;
    // Borders of the paved approach and warm pools below the portico.
    awning.add(x + 22, 0, z + 14.3 * side, 15.9, 0.034, 0.42, "#396257");
    awning.add(x + 22, 0, z + 13.9 * side, 15.9, 0.034, 0.12, gold);
    for (const h of [7.05, 14.05, 20.75]) towers.add(x + 11, h, v, 5.42, 0.13, 5.42, "#ffca7b");
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      towers.add(
        x + 11 + 2 * Math.cos(a),
        22.89,
        v + 2 * Math.sin(a),
        0.955,
        2.21,
        0.955,
        "#f7bb65",
      );
    }
  }
  for (let k = -3; k <= 3; k++) {
    if (k % 2 === 0) pools.add(x + 15, 0.012, z + k * 4, 11, 1, 10, "#ffc68b");
    glass.add(x + 12.58, 4.02, z + k * 4, 0.07, 3.93, 3.01, "#b77f42");
    for (const side of sides)
      awning.add(x + 12.64, 4.02, z + k * 4 + side * 0.51, 0.12, 4, 0.072, iron);
    awning.add(x + 12.64, 5, z + k * 4, 0.12, 0.08, 3.1, iron);
    awning.add(x + 14.3, 6.66, z + k * 4, 0.05, 1.96, 0.05, iron);
    glow.add(x + 14.3, 5.51, z + k * 4, 0.48, 0.71, 0.48, cream);
  }
  return { awning, glass, towers, glow, pools };
}
