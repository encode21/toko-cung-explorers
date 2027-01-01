import { atGate, tourRegion } from "@/game/touring/model";
import { inSeribu } from "@/game/seribu/model";
import { inAirport } from "@/game/airport/model";
import { inBromo } from "@/game/bromo/model";
import { inMandalika } from "@/game/mandalika/model";
import { isMountainPosition } from "@/game/mountain/model";
import { playOutside } from "@/game/world/expansion-plan";
import type { RemoteState } from "@/net/net-store";

export function regionAt(x: number, z: number) {
  if (inSeribu(x, z)) return "seribu";
  if (inAirport(x, z)) return "bandara";
  if (inMandalika(x, z)) return "mandalika";
  if (atGate(x, z)) return "touring";
  if (inBromo(x, z)) return "bromo";
  if (tourRegion(x, z)) return "touring";
  if (isMountainPosition(x, z)) return "mountain";
  return "city";
}

export type WorldMapRegion = ReturnType<typeof regionAt> | "kampung";
// A gang is a separate instance even when two streets share the same origin.
export type MapArea = Exclude<WorldMapRegion, "kampung"> | "underground" | number;
export function inMapArea(area: MapArea, pose: Pick<RemoteState, "x" | "y" | "z" | "gangId">) {
  const { x, y, z, gangId } = pose;
  if (![x, y, z].every(Number.isFinite)) return false;
  if (typeof area === "number") return gangId === area;
  if (gangId != null) return false;
  const region = regionAt(x, z);
  if (region !== "city") return region === area;
  if (y < -5) return area === "underground";
  // Exclude interiors that live in a separate part of the world.
  return area === "city" && playOutside(x, z) <= 10;
}
