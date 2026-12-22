import type { GangData } from "@/game/gang/model";
import { GANG_WALL, LAND_HALF, LAND_START } from "@/game/gang/beach";

/** Local coordinates on the illustrated street plan, shared by houses, route and players. */
export function gangPlan({ houses, layout }: GangData) {
  const [ox, , oz] = layout.origin;
  const start = LAND_START - GANG_WALL - 2;
  const end = 10 + Math.ceil(houses.length / 2) * layout.house_spacing + GANG_WALL + 2;
  // Keep the street and front doors large. Compress only the gardens beyond the houses.
  const px = (x: number) => {
    const distance = Math.abs(x);
    const edge = 26;
    const scaled =
      distance <= edge
        ? distance
        : edge + ((distance - edge) * (34 - edge)) / (LAND_HALF + GANG_WALL - edge);
    return 50 + Math.sign(x) * (scaled / 70) * 100;
  };
  const py = (z: number) => ((z - start) / (end - start)) * 100;
  const project = (x: number, z: number) => [px(x - ox), py(z - oz)] as const;
  return { px, py, project };
}
