import type { AssetPart } from "../assets/parts";
import type { HomeLoft } from "./model";

const OAK = "#c49467";
const WALNUT = "#78553e";
const STEEL = "#36525a";
const LINEN = "#f0e1ca";
export const STEPS = 26;

/** Match the stair support, then hand the last 15 mm to contacts at the
 * landing. Otherwise a running capsule launches upwards when the slope ends. */
export function stairVelocity(loft: HomeLoft, feetY: number, zSpeed: number, dt: number) {
  const tangent = (-zSpeed * loft.y) / (loft.bottomZ - loft.frontZ);
  const remaining = Math.max(0, loft.y - feetY - 0.015);
  return Math.min(tangent, remaining / Math.max(dt, 1 / 60));
}

/** One continuous support for the capsule, with the same rise/run as the visible steps. */
export function loftLayout(w: number, d: number, loft: HomeLoft) {
  const { y, frontZ, stairsX, stairsWidth, bottomZ } = loft;
  const depth = d / 2 + frontZ;
  const run = bottomZ - frontZ;
  const midZ = (bottomZ + frontZ) / 2;
  const length = Math.hypot(run, y);
  const angle = Math.atan2(y, run);
  const sides = [stairsX - stairsWidth / 2, stairsX + stairsWidth / 2] as const;
  const ramp = new Float32Array(sides.flatMap((x) => [x, 0, bottomZ, x, 0, frontZ, x, y, frontZ]));
  const rails = [
    { x0: -w / 2, x1: sides[0] },
    { x0: sides[1], x1: w / 2 },
  ].map(({ x0, x1 }) => ({ x: (x0 + x1) / 2, width: x1 - x0 }));
  type Vec3 = AssetPart["p"];
  const colliders: { args: Vec3; position: Vec3; rotation?: Vec3 }[] = [
    { args: [w / 2, 0.155, depth / 2], position: [0, y - 0.155, frontZ - depth / 2] },
  ];
  const parts: AssetPart[] = [];
  function add(
    p: AssetPart["p"],
    s: AssetPart["s"],
    color: string,
    finish: AssetPart["finish"] = "wood",
    rx = 0,
  ) {
    parts.push({ p, s, color, finish, shape: "box", rx });
  }

  // Fascia and stringers. The stair core is closed, keeping the underside out of play.
  add([0, y - 0.16, frontZ - depth / 2], [w, 0.3, depth], LINEN, "paint");
  add([0, y - 0.15, frontZ], [w, 0.3, 0.09], WALNUT);
  add([0, y - 0.07, frontZ + 0.05], [w, 0.09, 0.04], OAK);
  const stairStart = parts.length;
  for (let i = 0; i < STEPS; i++) {
    const top = (y * (i + 1)) / STEPS;
    const z = bottomZ - (run * (i + 0.5)) / STEPS;
    add(
      [stairsX, (top - 0.047) / 2, z],
      [stairsWidth - 0.02, top - 0.047, run / STEPS],
      LINEN,
      "paint",
    );
    add([stairsX, top - 0.025, z + 0.012], [stairsWidth, 0.05, run / STEPS + 0.024], OAK);
  }
  for (const x of sides) {
    colliders.push({
      args: [0.05, 0.46, length / 2],
      position: [x, y / 2 + 0.5, midZ],
      rotation: [angle, 0, 0],
    });
    add([x, y / 2 + 0.015, midZ], [0.095, 0.19, length], WALNUT, "wood", angle);
    add([x, y / 2 + 1, midZ], [0.11, 0.085, length], OAK, "wood", angle);
    for (const dy of [0.29, 0.54, 0.81]) {
      add([x, y / 2 + dy, midZ], [0.027, 0.024, length], STEEL, "metal", angle);
    }
    for (let i = 0; i <= 8; i++) {
      add([x, (y * i) / 8 + 0.51, bottomZ - (run * i) / 8], [0.065, 1, 0.065], STEEL, "metal");
    }
  }
  const stairs = parts.splice(stairStart);
  for (const { x, width } of rails) {
    colliders.push({ args: [width / 2, 0.52, 0.05], position: [x, y + 0.52, frontZ] });
    add([x, y + 1, frontZ], [width, 0.085, 0.11], OAK);
    add([x, y + 0.09, frontZ], [width, 0.1, 0.085], STEEL, "metal");
    const panels = Math.ceil(width / 1.45);
    for (let i = 0; i < panels; i++) {
      const px = x - width / 2 + (width * i) / panels;
      add([px, y + 0.48, frontZ], [0.065, 0.96, 0.065], STEEL, "metal");
      add(
        [px + width / panels / 2, y + 0.55, frontZ],
        [width / panels - 0.05, 0.81, 0.025],
        "#a8d2d1",
        "window",
      );
    }
  }
  return { parts, stairs, ramp, colliders };
}
