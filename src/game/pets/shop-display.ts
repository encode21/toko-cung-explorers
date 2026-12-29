import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FurnitureMesh, bakeFurniture } from "../home/furniture-mesh";
import { petModels } from "../home/pet-models";
import { Pieces } from "./pieces";
import { indoorPlanter } from "./pet-plants";
import { retailDisplays } from "./layout";

const cream = "#fff6e7",
  oak = "#b67b52",
  cocoa = "#673d31",
  gold = "#ecab4c",
  teal = "#118e8b";
const [food, furniture] = retailDisplays;
const samples = [
  ["petguamint", -1.28, 1.04, -0.93, 1.03],
  ["petbunga", 0.03, 1.04, -0.9, 1.03],
  ["petbakmerah", 1.35, 1.04, -0.94, 1.13],
  ["petkrem", -1.17, 0.53, 0.12, 1.16],
  ["petpagarlucu1", 0.1, 0.53, 0.13, 1.03],
  ["petbakbesar", 1.35, 0.53, 0.15, 1.2],
] as const;
const fabric = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

// Use the models from Atur rumah so the goods on the steps match the items in the catalog.
export function sampleModels() {
  const parts = samples.map(([id, dx, y, z, size]) => {
    const { body, glass } = bakeFurniture(new FurnitureMesh(), petModels[id]!);
    glass?.dispose();
    body.computeBoundingBox();
    const bounds = body.boundingBox!;
    const scale = Math.min(
      size / (bounds.max.x - bounds.min.x),
      0.88 / (bounds.max.z - bounds.min.z),
    );
    return body.scale(scale, scale, scale).translate(furniture.x + dx, y, z);
  });
  const mesh = new Mesh(mergeGeometries(parts), fabric);
  parts.forEach((part) => part.dispose());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function boutique() {
  const b = new Pieces();
  // A paneled alcove and a walnut rack stocked with sealed bags, treat tins and bottles.
  b.box("#f7e7cf", [0, 2.56, -2.13], [10.23, 5.14, 0.22], 0.09);
  for (let j = -4; j <= 4; j++) {
    b.box("#dbc2a7", [j * 1.12, 2.64, -1.99], [0.926, 4.68, 0.076], 0.03);
    b.box(cream, [j * 1.12, 2.64, -1.94], [0.798, 4.54, 0.069], 0.03);
  }
  for (const i of [-1, 1]) indoorPlanter(b, i * 4.997, 0.352, 0.976, i * 1.83);
  const f = food.x;
  for (const i of [-1, 1]) {
    b.box(oak, [f + i * 1.69, 1.82, -0.83], [0.118, 3.62, 1.27], 0.048);
    b.box(cocoa, [f + i * 1.65, 1.82, -0.15], [0.106, 3.62, 0.08]);
  }
  b.box("#ffe5bd", [f, 1.75, -1.46], [3.36, 3.39, 0.086]);
  for (let level = 0; level < 4; level++) {
    const y = 0.29 + 0.84 * level;
    b.box(oak, [f, y - 0.079, -0.76], [3.54, 0.158, 1.44], 0.045);
    b.box(gold, [f, y - 0.056, -0.029], [3.47, 0.032, 0.02]);
    if (level === 1 || level === 2) continue; // Cung Bites pouches use one textured mesh.
    for (let n = -2; n <= 2; n++) {
      const x = f + n * 0.632;
      const color = [teal, "#dc6350", "#f2af36", "#4e8ac5", "#719749"][(n + level + 2) % 5]!;
      for (const i of [-1, 1]) {
        const xx = x + 0.143 * i;
        const jar = level === 0;
        b.tube(jar ? color : cream, [xx, y + 0.235, -0.48], 0.128, 0.131, 0.458, [0, 0, 0], 12);
        b.tube(jar ? cream : color, [xx, y + 0.247, -0.48], 0.134, 0.134, 0.192, [0, 0, 0], 12);
        b.tube(
          jar ? "#c8c5bc" : color,
          [xx, y + 0.506, -0.48],
          jar ? 0.14 : 0.085,
          jar ? 0.14 : 0.085,
          0.105,
          [0, 0, 0],
          12,
        );
      }
    }
  }
  b.box("#935539", [f, 3.89, -0.86], [3.85, 0.74, 0.17], 0.083);
  b.box(teal, [f, 3.92, -0.75], [3.76, 0.666, 0.077], 0.036);
  b.box("#785749", [f, 0.089, 0.38], [2.7, 0.009, 1.218]);
  b.box(cream, [f, 0.377, 0.423], [2.54, 0.755, 0.88], 0.103);
  b.box(oak, [f, 0.79, 0.423], [2.62, 0.115, 0.956], 0.052);
  for (let j = 0; j <= 1; j++) {
    const x = f + 0.114 + 0.736 * j;
    b.tube(j ? teal : gold, [x, 0.958, 0.44], 0.259, 0.302, 0.228);
    b.ring(cream, [x, 1.075, 0.44], 0.247, 0.036);
    b.tube(cocoa, [x, 1.071, 0.44], 0.231, 0.204, 0.04);
    for (let i = 0; i < 9; i++)
      b.ball(
        i % 2 ? "#b97340" : "#935439",
        [
          x + Math.sin(i * 2.4) * 0.063 * Math.sqrt(i),
          1.12 - 0.003 * i,
          0.44 + Math.cos(i * 2.4) * 0.063 * Math.sqrt(i),
        ],
        [0.058, 0.051, 0.058],
      );
  }
  const x = furniture.x;
  b.box("#785749", [x, 0.089, -0.446], [4.32, 0.009, 2.59]);
  b.box(oak, [x, 0.09, -0.446], [4.164, 0.18, 2.34], 0.047);
  b.box(cream, [x, 0.34, -0.446], [4.224, 0.38, 2.351], 0.056);
  b.box(cream, [x, 0.779, -0.97], [4.22, 0.52, 1.256], 0.054);
  for (const [, dx, y, z] of samples) {
    b.ball("#e1cebc", [x + dx, y + 0.001, z], [0.554, 0.006, 0.423]);
    b.box(cocoa, [x + dx, y - 0.14, z + 0.606], [0.42, 0.16, 0.044], 0.018);
    b.box("#ffe3a3", [x + dx, y - 0.14, z + 0.635], [0.287, 0.058, 0.014]);
  }
  for (const side of [-1, 1]) b.box(oak, [x + 1.29 * side, 3.1, -1.89], [0.185, 0.245, 0.294]);
  b.box(oak, [x, 3.1, -1.76], [4.06, 0.84, 0.199], 0.081);
  b.box("#cf714f", [x, 3.136, -1.626], [3.92, 0.773, 0.096], 0.042);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const px = (side < 0 ? -1.7 : 1.55) + 0.25 * (j % 2 ? 1 : -1);
      const z = 2.46 - j * 0.378;
      const print = (dx: number, dz: number, size: number) => {
        b.tube(cream, [px + dx, 0.107, z + dz], size, size, 0.007, [0, 0, 0], 9);
      };
      print(0, 0, 0.106);
      for (const i of [-1, 1]) {
        print(i * 0.121, -0.059, 0.037);
        print(i * 0.05, -0.137, 0.042);
      }
    }
  }
  return b.mesh();
}

// Front and back walls meet at the crimped seams, with the sides folding
// in towards the base. Ten shelf packs and one sample share a texture and draw call.
export function foodPacks() {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  // Height, width and depth at each horizontal fold, relative to the bag height.
  const folds = [
    [0, 0.74, 0.24],
    [0.04, 0.74, 0.32],
    [0.12, 0.72, 0.37],
    [0.35, 0.69, 0.38],
    [0.7, 0.68, 0.29],
    [0.855, 0.694, 0.163],
    [0.91, 0.736, 0.033],
    [0.937, 0.74, 0.048],
    [0.963, 0.74, 0.019],
    [1, 0.75, 0.016],
  ] as const;
  const pack = (x: number, y: number, z: number, h: number, yaw: number) => {
    const add = (u: number, v: number, dx: number, dz: number, front: boolean) => {
      positions.push(
        x + h * (dx * Math.cos(yaw) + dz * Math.sin(yaw)),
        y + h * v,
        z + h * (dz * Math.cos(yaw) - dx * Math.sin(yaw)),
      );
      uv.push(front ? u : 0.02, front ? v : 0.99);
    };
    const columns = [0, 0.062, 0.16, 0.35, 0.5, 0.65, 0.84, 0.938, 1],
      width = columns.length;
    const start = positions.length / 3;
    const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d);
    for (const front of [true, false]) {
      folds.forEach(([v, w, depth], j) => {
        columns.forEach((u, i) => {
          const t = u * 2 - 1;
          const bulge = 1 - 0.37 * t ** 4;
          const dz = ((front ? 1 : -1) * depth * bulge) / 2;
          const idx = positions.length / 3;
          add(u, v, t * w * 0.5, dz, front);
          if (i && j) {
            if (front) quad(idx - width - 1, idx - width, idx, idx - 1);
            else quad(idx - width, idx - width - 1, idx - 1, idx);
          }
        });
      });
    }
    const back = start + width * folds.length;
    for (let j = 1; j < folds.length; j++) {
      const a = start + j * width,
        b = back + j * width;
      quad(a, a - width, b - width, b);
      quad(a + width - 1, b + width - 1, b - 1, a - 1);
    }
    for (let i = 1; i < width; i++) {
      const a = back - width + i,
        b = back + width * (folds.length - 1) + i;
      quad(a - 1, a, b, b - 1);
      quad(start + i, start + i - 1, back + i - 1, back + i);
    }
  };
  for (const level of [1, 2]) {
    for (let i = -2; i <= 2; i++)
      pack(food.x + i * 0.626, 0.29 + level * 0.84, -0.343, 0.659, -i * 0.038);
  }
  pack(food.x - 0.696, 0.85, 0.428, 1.143, 0.15);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
