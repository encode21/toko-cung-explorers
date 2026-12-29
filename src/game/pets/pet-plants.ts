import { BufferGeometry, Float32BufferAttribute } from "three";
import { blade } from "./pet-foliage";
import { Pieces } from "./pieces";

type XYZ = [number, number, number];
const greens = ["#115840", "#248058", "#57963d", "#38844a", "#76b336"];

function foliage(
  b: Pieces,
  x: number,
  y: number,
  z: number,
  size: number,
  seed: number,
  count = 11,
) {
  for (let j = 0; j < count; j++) {
    const a = seed + j * 2.4,
      up = j / count;
    const run = size * (0.92 - 0.66 * up + 0.087 * Math.sin(7 * a));
    const height = size * (0.24 + up * 1.52);
    blade(
      b,
      greens[j % greens.length]!,
      [x, y, z],
      a,
      run,
      height,
      0.39 * size,
      (0.17 + 0.052 * Math.cos(a)) * size,
    );
  }
}
export function indoorPlanter(b: Pieces, x: number, z: number, s: number, seed: number) {
  const base = 0.09;
  b.tube("#875438", [x, base + 0.02, z], 0.48 * s, 0.51 * s, 0.04);
  b.tube("#b56d48", [x, base + 0.406 * s, z], 0.516 * s, 0.344 * s, 0.811 * s);
  b.ring("#ffcf96", [x, base + 0.743 * s, z], 0.497 * s, 0.044 * s);
  b.tube("#503b2f", [x, base + 0.815 * s, z], 0.456 * s, 0.452 * s, 0.024);
  foliage(b, x, base + 0.82 * s, z, s * 0.91, seed);
}

function palm(b: Pieces, x: number, z: number, height: number, lean: number) {
  for (let j = 0; j < 12; j++) {
    const t = (j + 0.5) / 12,
      dx = lean * t * t;
    b.tube(
      j % 2 ? "#90633b" : "#815330",
      [x + dx, height * t, z],
      0.234 - 0.109 * t,
      0.248 - 0.107 * t,
      height / 12 + 0.044,
      [0, 0, -Math.atan((2 * lean * t) / height)],
      9,
    );
  }
  const top: XYZ = [x + lean, height, z];
  for (let j = 0; j < 13; j++) {
    const a = j * 2.4 + x;
    const lower = j < 7;
    blade(
      b,
      lower ? ["#116346", "#187550", "#25835a"][j % 3]! : ["#48984a", "#338755"][j % 2]!,
      top,
      a,
      lower ? 1.91 : 1.45,
      lower ? -1.35 : 0.11,
      lower ? 0.79 : 0.57,
      lower ? 0.42 : 0.35,
      { palm: true },
    );
  }
  for (let j = 0; j < 3; j++)
    b.ball(
      "#795232",
      [x + lean + Math.cos(j * 2.1) * 0.19, height - 0.19, z + Math.sin(j * 2.1) * 0.19],
      [0.184, 0.25, 0.184],
    );
}

// Bake overlapping leaves by tint, instead of allocating a mesh per leaf.
function leafWall(b: Pieces) {
  const shades = ["#235d38", "#3a7532", "#38813c", "#58903b", "#659d3b", "#76a646"];
  const layers = shades.map((): number[] => []);
  const levels = [-1, -0.38, 0.38, 1];
  for (let j = 0; j < 620; j++) {
    const x = ((j % 25) - 12) * 0.217 + 0.077 * Math.sin(j * 3.91);
    const y = 0.945 + Math.floor(j / 25) * 0.208 + 0.071 * Math.cos(j * 13.1);
    const a = j * 2.39996;
    const w = 0.143 + 0.034 * Math.sin(7 * a),
      h = 0.262 + 0.061 * Math.cos(3 * a);
    const z = -2.154 + 0.06 * Math.sin(2.18 * j);
    const positions =
      layers[(j + Math.floor(j / 25) + Math.floor(Math.sin(13.1 * j) * 3) + 3) % layers.length]!;
    const point = (u: number, v: number, d: number) =>
      positions.push(
        x + w * u * Math.cos(a) - h * v * Math.sin(a),
        y + h * v * Math.cos(a) + w * u * Math.sin(a),
        z + d,
      );
    for (const side of [-1, 1]) {
      for (let row = 0; row < levels.length - 1; row++) {
        const start = levels[row]! * side,
          end = levels[row + 1]! * side;
        const u0 = side * (1 - start * start),
          u1 = side * (1 - end * end);
        point(0, start, 0.051);
        point(u0, start, 0);
        point(u1, end, 0);
        point(0, start, 0.051);
        point(u1, end, 0);
        point(0, end, 0.051);
      }
    }
  }
  layers.forEach((positions, i) => {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    b.geometry(geo, shades[i]!);
  });
}
export function safariGarden() {
  const b = new Pieces();
  // Planted wall, set behind the habitat sign.
  b.box("#734728", [0, 3.43, -2.46], [5.99, 5.75, 0.286], 0.071);
  b.box("#356f37", [0, 3.43, -2.286], [5.72, 5.47, 0.092]);
  b.box("#76432c", [0, 0.352, -2.46], [5.99, 0.569, 0.358], 0.048);
  b.box("#a46940", [0, 0.582, -2.37], [6.08, 0.118, 0.434], 0.033);
  for (const side of [-1, 1]) b.box("#734728", [side * 1.72, 4.22, -1.97], [0.126, 0.224, 0.514]);
  leafWall(b);
  for (const i of [-1, 1]) {
    const x = i * 4.64;
    palm(b, x, -0.993, i < 0 ? 5.03 : 4.42, -0.268 * i);
    foliage(b, x, -0.02, 0.17, i === 1 ? 1.79 : 1.59, i);
    foliage(b, i * 3.39, 0.06, -1.31, i === 1 ? 1.22 : 1.49, -i * 0.63);
    foliage(b, i * 3.76, 0.085, 0.76, 0.849, i * 0.78);
    foliage(b, i * 4.69, 0.079, 1.61, 0.574, i * 0.63);
    for (let j = 0; j < 3; j++) {
      const bx = i * (3.41 + j * 0.24),
        h = 0.58 + 0.27 * Math.sin(4 * j);
      b.tube("#39773a", [bx, h / 2 + 0.08, 1.42], 0.012, 0.017, h);
      for (let k = 0; k < 5; k++) {
        const a = (k * 2 * Math.PI) / 5;
        b.ball(
          "#fff1d8",
          [bx + 0.092 * Math.cos(a), h + 0.084 + 0.091 * Math.sin(a), 1.42],
          [0.073, 0.069, 0.045],
        );
      }
      b.ball("#ffc942", [bx, h + 0.083, 1.465], [0.064, 0.058, 0.045]);
    }
  }
  // Shallow pool and an arched wooden footbridge behind the two animals.
  b.ball("#55d7d4", [0, 0.085, -0.732], [3.45, 0.064, 1.31]);
  for (let j = 0; j < 30; j++) {
    const a = (j * Math.PI) / 15;
    b.ball(
      j % 2 ? "#aa9579" : "#dfc8a5",
      [3.51 * Math.cos(a), 0.136, -0.732 + 1.29 * Math.sin(a)],
      [0.295, 0.127 + 0.05 * Math.sin(j), 0.19],
    );
  }
  for (let j = -5; j <= 5; j++) {
    const t = j / 5;
    b.box(
      j % 2 ? "#b87c43" : "#a46940",
      [0, 0.195 + 0.31 * (1 - t * t), -0.666 + t * 1.531],
      [1.488, 0.134, 0.301],
      0.025,
      [0.38 * t, 0, 0],
    );
  }
  for (const i of [-1, 1]) {
    for (let j = -2; j <= 2; j++)
      b.tube("#71402c", [i * 0.687, 0.55 - 0.065 * j * j, -0.666 + j * 0.726], 0.053, 0.056, 0.825);
    for (let j = -5; j < 5; j++) {
      const t = (j + 0.5) / 5;
      b.box(
        "#76432c",
        [i * 0.687, 0.71 + 0.303 * (1 - t * t), -0.666 + t * 1.48],
        [0.1, 0.104, 0.333],
        0.025,
        [0.388 * t, 0, 0],
      );
    }
  }
  return b.mesh();
}
