import { BufferGeometry, Float32BufferAttribute } from "three";
import type { Puddle } from "./Puddles";
import { roadBasin, roadLine } from "./standing-water.ts";

/** One cross section of the road: its centre, the unit vector to its side and metres travelled. */
export type Section = { x: number; y: number; z: number; nx: number; nz: number; along: number };

/** The part of a road where rain can stand, as a strip between both edges of the asphalt. */
export function roadWater(
  sections: Section[],
  half: number,
  lane: number,
  { hold = 1, sky = false } = {},
): Puddle {
  const mid = sections[sections.length >> 1]!;
  const position: [number, number, number] = [mid.x, mid.y, mid.z];
  const p: number[] = [],
    uv: number[] = [],
    road: number[] = [],
    index: number[] = [];
  sections.forEach(({ x, y, z, nx, nz, along }, i) => {
    for (const side of [-half, half]) {
      p.push(x + nx * side - mid.x, y - mid.y, z + nz * side - mid.z);
      uv.push(side, along);
      road.push(half, lane, hold);
    }
    if (i) index.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(p, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setAttribute("road", new Float32BufferAttribute(road, 3));
  geometry.setIndex(index);
  return {
    geometry,
    position,
    sky,
    kind: "road",
    wet(x, z, level) {
      for (let i = 1; i < sections.length; i++) {
        const a = sections[i - 1]!,
          b = sections[i]!;
        const dx = b.x - a.x,
          dz = b.z - a.z;
        const t = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz);
        if (t < 0 || t > 1) continue;
        const lateral = (x - a.x - t * dx) * a.nx + (z - a.z - t * dz) * a.nz;
        if (Math.abs(lateral) > half) return false;
        const along = a.along + t * (b.along - a.along);
        return roadBasin(lateral, along, half, lane, hold) > roadLine(level) + 0.02;
      }
      return false;
    },
  };
}
