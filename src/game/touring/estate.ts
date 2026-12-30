import { coverAt, farmland } from "./regions";
import data from "./estate.json" with { type: "json" };
import {
  atStop,
  biome,
  nearJunction,
  nearest,
  plaza,
  pointAt,
  segments,
  type Segment,
  type Point,
} from "./model";

// Eight-metre cells, projected with the Cisarua–Puncak Pass road.
// 1 = tea orchard, 2 = mapped path, 3 = building centre.
export const landUse = (x: number, z: number) =>
  Number(data.mask[Math.round((z - 2600) / 8)]?.[Math.round((x + 960) / 8)] ?? 0);
export const hamlets = data.homes;
export type House = "Vila" | "Pondok" | "Warung" | "Kedai" | "Teh";
export type Lot = { kind: House; p: Point; yaw: number; side: number; segment: Segment };
export const lots: Lot[] = [];
for (const s of segments) {
  const style = biome(s);
  const tea = style === "tea";
  const high = s.route === "high";
  if (style !== "village" && style !== "town" && !tea && !high) continue;
  if (s.a[2] < 938 || (s.route === "pakis" && s.i > 338) || s.i % 2) continue;
  for (const side of [-1, 1]) {
    const seed = ((s.i + 31) * 1777 + side * 977) % 997;
    const p = pointAt(s, side * (15.5 + (seed % 3)), 0.5);
    const [x, , z] = p;
    if (tea) {
      if (s.i < 970 && landUse(x, z) !== 3 && ![292, 344, 380, 424, 452, 502].includes(s.i))
        continue;
      if (s.i >= 970 && ![984, 1016, 1050, 1086, 1128].includes(s.i)) continue;
      if (side > 0 && seed % 3) continue;
    } else {
      const use = coverAt(s, side * 18);
      if (farmland(s, side * 18) || (high && (use !== 2 || s.i % 4))) continue;
      if (s.route === "town" && s.i > 12 && s.i < 94) continue;
      if (s.route === "pakis" && (Math.abs(x + 6796) < 30 || use !== 2)) continue;
      if (seed % 10 < (use === 2 ? 2 : 5)) continue;
    }
    if (
      plaza(x, z) ||
      atStop(x, z) ||
      nearJunction(x, z, 45) ||
      (nearest(x, z)?.distance ?? 0) < 15
    )
      continue;
    if (lots.some(({ p: [a, , b] }) => Math.hypot(a - x, b - z) < (tea ? 28 : 16))) continue;
    const kind: House = tea
      ? seed % 2
        ? "Teh"
        : "Pondok"
      : (["Warung", "Pondok", "Kedai", "Vila", "Pondok"] as const)[seed % 5]!;
    p[1] += tea || high ? 0.94 : 0.23;
    if (s.route === "pakis" && x < -7400) p[1] -= side * 0.97;
    lots.push({ kind, p, side, yaw: Math.atan2(s.dx, s.dz) - (side * Math.PI) / 2, segment: s });
  }
}
