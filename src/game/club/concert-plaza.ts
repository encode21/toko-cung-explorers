import type { AssetPart } from "@/game/assets/parts";
import type { OutdoorPart } from "@/game/world/OutdoorBatch";
import { CONCERT_BENCHES, CONCERT_CENTER as C } from "./venue-layout";

// The entrance and the entire centre stay clear for spectators and the dance actions.
export const plaza: AssetPart[] = [];
export const bulbs: AssetPart[] = [];
export const pools: OutdoorPart[] = [];
export const planters: Array<{ x: number; z: number }> = [];
const iron = "#1b3843",
  bronze = "#e6a354";
for (const { x, z, yaw } of CONCERT_BENCHES) {
  const sn = Math.sin(yaw),
    cs = Math.cos(yaw);
  function slat(
    dx: number,
    y: number,
    dz: number,
    s: AssetPart["s"],
    color: string,
    extra: Partial<AssetPart> = {},
  ) {
    plaza.push({
      p: [x - C + cs * dx + sn * dz, y, z + cs * dz - sn * dx],
      s,
      color,
      shape: "box",
      finish: "wood",
      ry: yaw,
      ...extra,
    });
  }
  const metal = { finish: "metal" } as const;
  slat(0, 0.35, 0, [2.23, 0.146, 0.68], iron, metal);
  for (let i = 0; i < 5; i++) {
    const timber = i % 2 ? "#d99c62" : "#bd8050";
    slat(0, 0.49, 0.29 - i * 0.144, [2.32, 0.12, 0.132], timber);
    if (i < 4) slat(0, 0.64 + i * 0.156, -0.36 - i * 0.024, [2.3, 0.143, 0.09], timber);
  }
  for (const side of [-1, 1]) {
    const edge = 1.082 * side;
    slat(edge, 0.277, 0, [0.098, 0.41, 0.64], iron, metal);
    slat(edge, 0.77, -0.45, [0.1, 0.82, 0.123], iron, metal);
    slat(edge, 0.62, 0.222, [0.106, 0.29, 0.086], iron, metal);
    slat(edge, 0.75, -0.08, [0.15, 0.083, 0.79], bronze, { ...metal, shape: "bevel" });
    slat(edge, 0.22, 0.325, [0.08, 0.049, 0.02], bronze, metal);
  }
}

for (const side of [-1, 1]) {
  // Each post grows from a planted base rather than introducing a thin hidden obstacle.
  const x = side * 11.85;
  const posts = [-5.55, 2.48, 10.6];
  for (const z of posts) {
    planters.push({ x, z });
    plaza.push(
      {
        p: [x, 0.348, z],
        s: [1.42, 0.57, 1.37],
        color: "#d2bca1",
        finish: "concrete",
        shape: "bevel",
      },
      { p: [x, 0.64, z], s: [1.44, 0.085, 1.39], color: "#f3dcb7", shape: "box" },
      { p: [x, 0.69, z], s: [1.26, 0.03, 1.21], color: "#534630", shape: "box" },
      { p: [x, 2.66, z], s: [0.125, 4.09, 0.125], color: iron, finish: "metal", shape: "cylinder" },
      { p: [x, 4.66, z], s: [0.202, 0.131, 0.202], color: bronze, shape: "cylinder" },
    );
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        h = i % 3 === 0 ? 0.77 : 0.55;
      const shade = ["#368268", "#699d55", "#1d695b", "#94b757"][i % 4]!;
      plaza.push({
        p: [x + Math.sin(a) * 0.45, 0.72 + h * 0.28, z + Math.cos(a) * 0.45],
        s: [0.24, h, 0.28],
        shape: "cone",
        color: shade,
        rz: Math.sin(a) * -0.64,
        rx: Math.cos(a) * 0.64,
      });
    }
    pools.push({ p: [C + x, 0.104, z], s: [5, 1, 5], color: "#ffda9c" });
  }
  for (let i = 1; i < posts.length; i++) {
    const a = posts[i - 1]!,
      b = posts[i]!,
      segments = 9;
    const sag = (t: number) => 4.55 - 2.8 * t * (1 - t);
    for (let j = 0; j < segments; j++) {
      const t = j / segments,
        y = sag(t),
        dy = sag(t + 1 / segments) - y;
      const dz = (b - a) / segments,
        z = a + j * dz;
      plaza.push({
        p: [x, y + dy / 2, z + dz / 2],
        s: [0.032, 0.032, Math.hypot(dy, dz) + 0.015],
        rx: -Math.atan2(dy, dz),
        shape: "box",
        color: iron,
      });
      if (!j) continue;
      plaza.push({ p: [x, y - 0.087, z], s: [0.076, 0.18, 0.076], color: iron, shape: "cylinder" });
      bulbs.push({
        p: [x, y - 0.24, z],
        s: [0.174, 0.219, 0.174],
        color: "#ffdf96",
        shape: "sphere",
      });
    }
  }
  pools.push({ p: [C + side * 9.45, 0.105, 0.85], s: [6, 1, 4.75], color: "#ffdeab" });
}
