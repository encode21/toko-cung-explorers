import type { Vec3 } from "../world/layout";

// The former Trunojoyo mall lot has room behind the street frontage for the gallery.
export const MALL = { x: -302.5, z: -159.9, w: 35, d: 42, h: 11.6 };
export const LEVEL = 5.4;
export const mallPoint = (x: number, y: number, z: number): Vec3 => [MALL.x + x, y, MALL.z + z];
export const MALL_STOP = {
  id: "venue-mall",
  label: "Cung Mall",
  detail:
    "Jl. Trunojoyo, Blok M · Dua lantai toko pakaian, salon, aksesori, perhiasan dan kafe. Masuk gratis.",
  position: mallPoint(0, 0, 25),
  marker: [MALL.x, MALL.z],
  icon: "plaza",
} as const;
export function inMall(x: number, y: number, z: number) {
  return (
    Math.abs(x - MALL.x) < MALL.w / 2 &&
    Math.abs(z - MALL.z) < MALL.d / 2 &&
    y >= -0.25 &&
    y < MALL.h
  );
}

export const ESCALATORS = [
  { x: -5, side: -1, up: true },
  { x: 5, side: -1, up: false },
  { x: 5, side: 1, up: true },
  { x: -5, side: 1, up: false },
];
export const BELT_SPEED = 1.7;
export const LOWER = 7,
  UPPER = 16,
  SLOPE = LEVEL / (UPPER - LOWER);
export function escalatorAt(x: number, y: number, z: number) {
  const u = x - MALL.x,
    v = z - MALL.z;
  if (Math.abs(Math.abs(u) - 5) > 1.14) return;
  const run = Math.abs(v) - LOWER;
  if (
    run < -0.35 ||
    run > UPPER - LOWER + 0.35 ||
    Math.abs(y - Math.max(0, Math.min(LEVEL, run * SLOPE))) > 0.32
  )
    return;
  return ESCALATORS.find((e) => e.side * v > 0 && e.x * u > 0);
}
export type Display = { id: string; x: number; y: number; z: number; yaw: number; stand: number };
export const displays: Display[] = [];
function row(ids: string[], x: number, y: number, z: number, yaw: number, stand = 0.2, gap = 1.68) {
  ids.forEach((id, i) => {
    const t = (i - (ids.length - 1) / 2) * gap;
    displays.push({ id, x: x + t * Math.cos(yaw), y, z: z - t * Math.sin(yaw), yaw, stand });
  });
}
const left = Math.PI / 2,
  right = -left;
// Sports, everyday clothes and the collection around the pool.
row(
  ["racer", "baseball", "tennis", "sprint", "skater", "varsity", "storm", "hoodie"],
  -16.35,
  0,
  0,
  left,
);
row(["speed", "high-tops", "sneakers", "boots"], -12.4, 0, -4, left, 0.82, 1.32);
row(["urban-pack", "baseball-cap", "headphones"], -12.4, 0, 4, left, 0.82, 1.5);
row(
  ["academy", "argyle", "heart-tee", "tshirt", "overshirt", "skirt-leggings", "cargo", "jeans"],
  16.35,
  0,
  0,
  right,
);
row(["slip-on", "mary-jane", "petal-shoes"], 12.45, 0, -4, right, 0.82, 1.5);
row(["sling-bag", "mini-pack", "straw-hat"], 12.45, 0, 4, right, 0.82, 1.5);
for (const [i, id] of ["sailor", "idol", "kimono", "royal", "paladin"].entries()) {
  const angle = (i - 2) * 0.46;
  displays.push({
    id,
    x: 3.2 * Math.sin(angle),
    y: 0,
    z: 3.2 * Math.cos(angle),
    yaw: angle,
    stand: 0.14,
  });
}
// Pink salon on the west gallery. The east gallery has two separate boutiques.
row(
  [
    "short",
    "spiky",
    "bob",
    "buns",
    "waves",
    "ponytail",
    "twintails",
    "braids",
    "sidepart",
    "hijab",
    "buzz",
    "curtains",
    "pixie",
    "curls",
    "hime",
    "topknot",
    "sidetail",
  ].map((id) => "hair:" + id),
  -16.25,
  LEVEL,
  0,
  left,
  0.98,
  1.28,
);
row(["flower-crown", "hair-bow", "star-clip"], -12.65, LEVEL, 3.8, left, 0.82, 1.35);
row(["flower-clip", "cherry-pin", "luna-pin"], -12.65, LEVEL, -3.8, left, 0.82, 1.35);
row(["explorer-jacket", "mariner", "priest", "knight", "ranger", "rogue"], 16.3, LEVEL, -7, right);
row(["explorer-cap", "beanie", "beret"], 12.4, LEVEL, -6.8, right, 0.85, 1.4);
row(
  ["rabbit-band", "bear-band", "cat-band", "devil-horns", "star-band", "bucket-hat"],
  16.3,
  LEVEL,
  7,
  right,
  0.85,
);
row(["sunglasses", "heart-glasses", "round-glasses"], 12.4, LEVEL, 6.8, right, 0.85, 1.4);
row(
  ["earrings", "crystal-pendant", "mini-crown", "pearl-strand", "star-tie"],
  0,
  LEVEL,
  -19.65,
  0,
  1,
  1.6,
);
export const BARISTA = mallPoint(-10.6, 0, 16.9);
export const CAFE_TABLES = [-14.6, -9.8, 9.8, 14.6].map((x) => ({ x, z: 12.5 }));
export const CAFE_SEATS = CAFE_TABLES.flatMap(({ x, z }, i) =>
  [-1, 1].map((side) => {
    const id = "mall-seat-" + i + "-" + side;
    return {
      id,
      benchId: id,
      label: "Kursi kafe",
      position: mallPoint(x + side * 1.2, 0, z),
      yaw: (-side * Math.PI) / 2,
      radius: 1.35,
      standPosition: mallPoint(x + side * 1.2, 0, z - 1.2),
    };
  }),
);

export function nearestDisplay(x: number, y: number, z: number) {
  let nearest: (Display & { distance: number }) | undefined;
  for (const d of displays) {
    if (Math.abs(y - 0.83 - d.y) > 1.6) continue;
    const distance = Math.hypot(x - MALL.x - d.x, z - MALL.z - d.z);
    if (distance < (nearest?.distance ?? 2.1)) nearest = { ...d, distance };
  }
  return nearest;
}
