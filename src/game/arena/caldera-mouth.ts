import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { heightAt } from "./caldera-path.ts";

// The passage runs west under Batok (local -Z). Its walls meet at a fault above
// the opening. Only the narrow passage is level, the flanks rise with the mountain.
export function calderaMouth() {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const field = new ImprovedNoise();
  const noise = (x: number, y: number, z: number) => field.noise(x, y, z);
  const rock = new Color("#b4c6e9");
  const tint = new Color();
  function point(x: number, y: number, z: number, light: number) {
    // Skylight falls away inside the cleft and where columns meet the ground.
    const sky = Math.min(1, Math.max(0, (z + 3 + 0.16 * Math.abs(x)) * 0.23, (y - 5) * 0.14));
    const shade = Math.min(1, 0.25 + Math.max(0, y) * 0.43);
    tint.copy(rock).multiplyScalar(light * shade * (0.025 + 0.975 * sky * sky));
    colors.push(tint.r, tint.g, tint.b);
    vertices.push(x, y, z);
  }

  // Irregular shoulders and a nearly level ceiling, receding into a left turn.
  const profile = [
    [-3.45, -1],
    [-3.21, 0.5],
    [-3.39, 2],
    [-3.26, 4.24],
    [-2.61, 4.98],
    [-1.64, 5.29],
    [-0.5, 5.08],
    [0.51, 5.41],
    [1.87, 5.23],
    [2.69, 4.89],
    [3.17, 4.29],
    [3.06, 2.56],
    [3.4, 0.93],
    [3.68, -1],
  ] as const;
  for (const [z, scale, offset, light] of [
    [-14, 0.04, -2.4, 0],
    [-10, 0.81, -1.5, 0.002],
    [-7, 0.93, -0.54, 0.009],
    [-4, 1, 0, 0.038],
    [-1, 1.06, 0, 0.15],
    [1, 1.09, 0, 0.36],
    [2, 1.28, 0.05, 0.73],
  ] as const) {
    profile.forEach(([x, y], i) => {
      const n = vertices.length / 3,
        prev = n - profile.length;
      const w = scale * (1 + 0.06 * noise(x, y, z));
      point(x * w + offset, y * w + (z === -14 ? -1 : 0), z + 0.48 * noise(y, z, x), light);
      if (i && prev > 0) indices.push(prev - 1, prev, n, prev - 1, n, n - 1);
    });
  }

  // One indexed mesh for the fractured rock face and its collider. Rounded
  // corners share vertices so the same erosion field continues across edges.
  function block(steps: number) {
    const box = new BoxGeometry(2, 2, 2, steps, steps, steps);
    return mergeVertices(box.deleteAttribute("uv").deleteAttribute("normal"));
  }
  const cliff = block(6),
    slab = block(4),
    scree = block(2);
  const p = new Vector3(),
    core = new Vector3();
  function basalt(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt: number,
    tone = 1,
  ) {
    const base = vertices.length / 3;
    const shape = w < 1 ? scree : h > 5 ? cliff : slab;
    const pos = shape.getAttribute("position");
    const split = noise(x * 0.33, y * 0.42, z + 0.52);
    const bevel = w < 1 ? 0.64 : 0.34 + 0.19 * split;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      core.copy(p).clampScalar(bevel - 1, 1 - bevel);
      p.sub(core).setLength(bevel).add(core);
      const u = p.x,
        v = p.y,
        t = p.z;
      const chip = noise(x + u * 1.6, y + v * 1.9, z + t);
      const r = 1 + 0.183 * chip + 0.142 * noise(t + x, y + u, v + z);
      const a = x + u * w * r + tilt * v * h;
      const b = y + v * h * (0.5 + 0.5 * r) + u * w * (0.1 * split - 0.045);
      const c = z + t * d * r + 0.39 * split * u * w + 0.14 * v * h;
      const ao =
        (0.73 + 0.23 * v + 0.12 * t + 0.14 * chip) *
        (0.87 + 0.14 * noise(a * 0.4, b * 0.55, c * 0.5));
      point(a, b, c, ao * tone);
    }
    for (const i of shape.index!.array) indices.push(base + i);
  }

  // Staggered columns either side of the fissure. The rear wall is recessed
  // so daylight reaches the upper ledges, but not the throat below them.
  basalt(-4.1, 12.4, -14, 9.4, 9, 6, 0.2, 0.61);
  basalt(3.2, 11.9, -16.8, 11.3, 9.7, 7, -0.24, 0.72);
  basalt(-1.3, 10, -5, 7, 4.7, 4, -0.12, 0.75);
  basalt(-0.53, 6.92, -0.43, 5.04, 1.63, 3.07, -0.23, 1.28);
  basalt(0.65, 7.68, 0.61, 2.84, 1.44, 2.7, -0.36, 1.14);
  basalt(2.86, 6.41, 1.49, 1.31, 1.26, 1.57, 0.48, 1.56);
  basalt(0.91, 8.41, -1.67, 4.12, 1.64, 4.05, 0.31, 1.12);
  basalt(-2.81, 7.42, 0.73, 1.62, 1.88, 2.57, 0.34, 1.3);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = side * (9.4 + i * 6.4);
      const rise = 1 + noise(x * 0.12, 7.2, 2.3) * 0.68;
      const height = (10.9 - i * 1.21) * rise;
      const z = 0.9 + noise(x, 3.4, 0.5) * 4 - i * 1.51;
      const tilt = noise(x, 6.4, 0.8) * 0.42;
      basalt(x, height - 2, z - 5.7, 5.35, height + 3, 6, tilt, side < 0 ? 0.89 : 1.39);
      const ledge = (4.9 + 3.3 * noise(x, 0.5, z)) * (1 - i * 0.073);
      basalt(x + side * 0.9, ledge - 3.65, z - 1, 4.8, ledge + 1.7, 3.9, tilt * 0.8);
      basalt(
        x - side * 2,
        ledge * 0.43 - 1,
        z + 1.4,
        1.91,
        ledge * 0.72 + 2.65,
        2.23,
        -0.13 * side,
        0.92,
      );
      if (i < 3) {
        for (let j = 0; j < 4; j++) {
          const w = 1.43 + noise(i + 0.2, j + 0.1, side) * 0.84;
          basalt(
            x + side * (j * 1.7 - 2.4),
            ledge * 0.46 - 1,
            z + 2.89 + Math.sin(j * 7.6),
            w,
            ledge * 0.67 + w * 1.91,
            1.34,
            Math.cos(j * 7) * 0.3,
            1 + side * 0.32,
          );
        }
      }
    }
    basalt(side * 5.56, 3.78, -0.88, 1.95, 5, 3.06, side * 0.085, 0.85);
    basalt(side * 6.7, 1.81, 4.3, 1.51, 2.87, 1.45, 0.39 * side, 1.06);
    basalt(side * 8.5, 0.23, 5.42, 2.97, 1.17, 1.92, -0.42 * side, 1.23);
    basalt(side * 11.6, 0.28, 5.8, 3.57, 1.64, 1.6, -0.43 * side, 1.12);
    basalt(side * 15, -0.96, 3.7, 4.9, 3.62, 2.8, -0.25 * side, 0.95);
    basalt(side * 18.7, 0.85, 2.26, 4.1, 4.57, 3.43, -0.36 * side, 1.06);
    basalt(side * 24, 1.9, 0.12, 4.34, 3.87, 3.41, -0.32 * side, 0.98);
    basalt(side * 5.19, 0.26, 5.17, 1.43, 0.68, 1.37, 0.15 * side, 1.21);
    basalt(side * 4.29, 2.65, 1.62, 0.86, 3.55, 0.95, side * 0.05, 1.26);
    basalt(side * 5.28, 1.04, 2.36, 1.36, 1.42, 1.49, -side * 0.19, 0.78);
    for (let i = 0; i < 36; i++) {
      const x = 3.35 + ((i * 7.84) % 19);
      const z = 4.5 + 5 * noise(i, 0.5, side) + i * 0.118;
      const r = 0.13 + Math.pow(0.5 + 0.5 * Math.sin(i * 13.8 + side), 3) * 0.89;
      const y = heightAt(side * x, z);
      basalt(side * x, y - 0.28 * r, z, r, r * 0.77, r * 0.94, side * 0.23, 1.37);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
