import type { OutdoorPart } from "@/game/world/OutdoorBatch";
export function slab(p: OutdoorPart["p"], s: OutdoorPart["s"], color: string, ry = 0): OutdoorPart {
  return { p, s, color, ry };
}
export function bench(x: number, z: number, ry: number = 0) {
  const a: OutdoorPart[] = [];
  for (const dx of [-0.95, 0.95])
    a.push(
      slab([x + Math.cos(ry) * dx, 0.22, z - Math.sin(ry) * dx], [0.11, 0.44, 0.55], "#2c4643", ry),
    );
  for (let i = -1; i <= 1; i++)
    a.push(
      slab(
        [x + Math.sin(ry) * 0.18 * i, 0.47, z + Math.cos(ry) * 0.18 * i],
        [2.3, 0.09, 0.16],
        "#ad6f44",
        ry,
      ),
    );
  a.push(
    slab([x - Math.sin(ry) * 0.29, 0.79, z - Math.cos(ry) * 0.29], [2.3, 0.4, 0.08], "#b8814b", ry),
  );
  return a;
}
