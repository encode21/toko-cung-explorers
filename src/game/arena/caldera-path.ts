import { Color, Float32BufferAttribute, MathUtils, PlaneGeometry } from "three";
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";
import { terrain } from "../bromo/model.ts";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { gates } from "./gates.ts";

const [east, ground, south] = gates[1].position;
export const heightAt = (x: number, z: number) => terrain(east + z, south - x) - ground;

// A worn track bordered by grass in the shelter of the cleft. Sample the same
// triangles as the walkable surface instead of laying a flat decal over the slope.
export function calderaPath() {
  const floor = new PlaneGeometry(40, 46, 80, 92).rotateX(-Math.PI / 2).translate(0, 0, 8);
  const positions = floor.getAttribute("position");
  const grass: OutdoorPart[] = [],
    shrubs: OutdoorPart[] = [],
    colors: number[] = [];
  const field = new ImprovedNoise();
  const smooth = MathUtils.smoothstep;
  const dirt = new Color("#dcaf7a"),
    green = new Color("#778538"),
    tint = new Color();
  let seed = 1993;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const verge = (x: number, z: number) => {
    const edge = Math.abs(x + 1.5 * Math.sin(z * 0.38) - 0.6);
    const tufts = field.noise(x * 0.35, z * 0.34, 5) + 0.4 * field.noise(x * 1.64, z * 1.64, 0.7);
    return smooth(edge + tufts * 2, 1.1, 3) * smooth(z, -2, 4);
  };
  const fade = (x: number, z: number) =>
    1 - smooth(Math.hypot(x, z * 0.67) + field.noise(x * 0.3, z * 0.3, 0.8) * 3, 11, 19);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      z = positions.getZ(i);
    const y = heightAt(x, z);
    positions.setY(i, y + 0.019);
    const light = smooth(
      z + 0.33 * x - Math.abs(x) * 0.61 + field.noise(x * 0.3, z * 0.4, 2),
      -3,
      9,
    );
    tint
      .copy(dirt)
      .lerp(green, verge(x, z))
      .multiplyScalar((0.00012 + light * light) * (0.95 + 0.46 * field.noise(x, z, 0.2)));
    colors.push(tint.r, tint.g, tint.b, fade(x, z) * (1 - smooth(y, 1.5, 3.5)));
  }
  floor.setAttribute("color", new Float32BufferAttribute(colors, 4));
  floor.computeVertexNormals();
  for (let i = 0; i < 4900; i++) {
    const x = (rand() - 0.5) * 34,
      z = rand() * 27 + 1;
    const amount = verge(x, z) * fade(x, z);
    if (amount < rand() || heightAt(x, z) > 1.65 || (Math.abs(x) > 7 && z < 5)) continue;
    const size = (0.16 + 0.34 * rand()) * Math.sqrt(amount);
    const color = tint
      .set("#b7c65b")
      .multiplyScalar((0.5 + rand() * 0.98) * (0.2 + 0.8 * smooth(z, 2, 9)));
    grass.push({
      p: [x, heightAt(x, z) - 0.049, z],
      s: [size * 1.09, size, size * 1.09],
      ry: rand() * 6,
      color: "#" + color.getHexString(),
    });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 45; i++) {
      const x = side * (4.01 + rand() * 12),
        z = 4.7 + rand() * 4.3;
      const r = 0.27 + rand() ** 2 * 1.2;
      shrubs.push({
        p: [x, heightAt(x, z) + r * 0.17, z],
        s: [r * 1.2, r * 0.74, r],
        ry: i,
        color: i % 3 ? "#819347" : "#afb859",
      });
    }
  }
  // Low shrubs trail over the shaded lip, growing in the joints of the lava.
  for (const [x, y, z, w] of [
    [-2.21, 9.23, 2.72, 2.4],
    [0.43, 9.04, 2.51, 2.3],
    [2.7, 8.54, 1.94, 2.2],
    [-3.7, 6.98, 2.98, 1.26],
    [3.8, 5.63, 2.44, 1.29],
    [-4.91, 2.21, 3.19, 1.32],
    [4.5, 2.26, 3.38, 0.95],
  ] as const) {
    for (let j = 0; j < 10; j++) {
      const r = w * (0.35 + 0.37 * rand());
      shrubs.push({
        p: [x + w * (rand() - 0.5), y + r * (rand() - 0.62), z + 0.45 * rand()],
        s: [r, r * 0.83, r],
        ry: j,
        color: j % 2 ? "#8c9d42" : "#627a3a",
      });
    }
  }
  for (const x of [-2.83, -0.81, 1.75, 2.16]) {
    const length = 3 + Math.floor(rand() * 5);
    for (let i = 0; i < length; i++) {
      const r = 0.69 - i * 0.063;
      shrubs.push({
        p: [x + 0.13 * Math.sin(i), 9.08 - i * 0.28, 3.45],
        s: [r * 0.9, r * 1.4, r],
        ry: i,
        color: "#79933c",
      });
    }
  }
  return { floor, grass, shrubs };
}
