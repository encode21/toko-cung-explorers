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
  if (style !== "village" && style !== "town" && !tea) continue;
  if (s.a[2] < 938 || s.a[0] < -7400 || s.i % 2) continue;
  for (const side of [-1, 1]) {
    const seed = ((s.i + 31) * 1777 + side * 977) % 997;
    const p = pointAt(s, side * (15.5 + (seed % 3)), 0.5);
    const [x, , z] = p;
    if (tea) {
      if (s.i < 970 && landUse(x, z) !== 3 && ![292, 344, 380, 424, 452, 502].includes(s.i))
        continue;
      if (s.i >= 970 && ![984, 1016, 1050, 1086, 1128].includes(s.i)) continue;
      if (side > 0 && seed % 3) continue;
    } else if (seed % 10 < 3) continue;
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
    p[1] += tea ? 0.94 : 0.23;
    lots.push({ kind, p, side, yaw: Math.atan2(s.dx, s.dz) - (side * Math.PI) / 2, segment: s });
  }
}
