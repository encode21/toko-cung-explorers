import type { BenchSpot } from "../world/street-props";
import { SITES, type Site } from "./layout.ts";

export const ZOO_TREE_ROWS = [-52, -27, 13, 49];

/** One local layout for both rendered furniture and world-space seat anchors. */
export function venueFurniture(site: Site) {
  const d = site.depth / 2;
  const wood: [number, number, number][] = [
    [5, d - 4, Math.PI],
    [8, d - 4, Math.PI],
  ];
  if (site.sport === "zoo") {
    for (const side of [-1, 1])
      for (const z of ZOO_TREE_ROWS) wood.push([6.9 * side, z + 3, (-side * Math.PI) / 2]);
  } else if (site.sport !== "football") {
    for (const x of [-6, 0, 6]) wood.push([x, -d + 2, 0]);
  }
  const courts = site.fields.map(({ x, z }): [number, number, number] => [
    x,
    z - (site.sport === "tennis" ? 11.9 : 10) - 1.84,
    0,
  ]);
  const sofas =
    site.key === "station" || site.key === "republic"
      ? [-1, 1].flatMap((side) =>
          [d - 7, d - 11].map((z) => ({
            x: side * (site.width / 2 - 1.55),
            z,
            side,
          })),
        )
      : [];
  return { wood, courts, sofas };
}

export const VENUE_BENCHES: BenchSpot[] = SITES.flatMap((site) => {
  if (site.sport !== "padel" && site.sport !== "zoo") return [];
  const { wood, courts, sofas } = venueFurniture(site);
  const spots: BenchSpot[] = [];
  function add(x: number, z: number, yaw: number, seatHeight: number, label: string) {
    spots.push({
      id: `bench-${site.key}-${spots.length}`,
      label,
      position: [site.x + x, 0, site.z + z],
      yaw,
      radius: 1.85,
      seatHeight,
    });
  }
  for (const [x, z, yaw] of wood)
    add(x, z, yaw, 0.515, site.sport === "zoo" ? "Bangku Ragunan" : "Bangku padel");
  for (const [x, z, yaw] of courts) add(x, z, yaw, 0.531, "Bangku tepi lapangan");
  for (const { x, z, side } of sofas) {
    add(x - side * 0.21, z, (-side * Math.PI) / 2, 0.65, "Sofa padel");
    // Stand at the end of the sofa, clear of the coffee table.
    spots.at(-1)!.standPosition = [site.x + x - side * 1.4, 0, site.z + z + 1.4];
  }
  return spots;
});
