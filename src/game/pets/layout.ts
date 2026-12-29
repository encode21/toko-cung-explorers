import type { PetKind } from "./model";
type Point = [number, number, number];
export const PET_CENTER = 4600;
export const PET_CEILING = 9.2;
export const PET_RADIUS = 17.6;
export const zoneDepth = 14.1;
export const aisleDepth = zoneDepth - 2.69;
const wings = [
  {
    id: "sky",
    label: "Langit Ajaib",
    color: "#7c60ba",
    pets: ["feniks", "naga", "celestial", "naga_mecha", "pegasus", "naga_merah"],
  },
  {
    id: "cat",
    label: "Taman Kucing",
    color: "#dc6887",
    pets: ["oyen", "kucing", "persia", "nila"],
  },
  { id: "puppy", label: "Anak Anjing", color: "#ed8824", pets: ["shiba", "poodle"] },
  { id: "dog", label: "Arena Anjing", color: "#347abe", pets: ["doberman", "husky", "samoyed"] },
  {
    id: "safari",
    label: "Safari",
    color: "#42a074",
    pets: ["panda", "kirana", "raptor", "gorila"],
  },
  { id: "shop", label: "Toko Pet", color: "#b46636", pets: [] },
] as const satisfies ReadonlyArray<{
  id: string;
  label: string;
  color: string;
  pets: readonly PetKind[];
}>;
// Leave one full sector open for the exit. The dividers, floor and displays share these angles.
export const sectorAngle = (2 * Math.PI) / (wings.length + 1);
export const zones = wings.map((zone, index) => ({
  ...zone,
  angle: Math.PI - (index + 1) * sectorAngle,
}));
export const shopAngle = zones.find(({ id }) => id === "shop")!.angle;
export const frontWidth = 2 * aisleDepth * Math.tan(sectorAngle / 2);
export const railStart = aisleDepth / Math.cos(sectorAngle / 2);
export const railDepth = (PET_RADIUS + railStart) / 2;
export const railLength = PET_RADIUS - railStart;
export type PetZone = (typeof zones)[number];
export const PET_DOOR: Point = [-23.15, 0.895, 5 + 1.45 * 1.3];
export const PET_DESTINATION = {
  id: "pet-house",
  label: "Cung Pet House",
  position: PET_DOOR,
} as const;
export const PET_SPAWN: Point = [PET_CENTER, 0.83, PET_CENTER + 11.65];
export const doorOpen = { enter: false, exit: false };
export const PET_PASSAGE = {
  id: "pets" as const,
  name: PET_DESTINATION.label,
  waypoint: PET_DESTINATION.id,
  entry: { marker: PET_DOOR, walkTo: [-21.45, 0.895, PET_DOOR[2]] as Point },
  exit: {
    marker: [PET_CENTER, 0.83, PET_CENTER + 14.6] as Point,
    walkTo: [PET_CENTER, 0.83, PET_CENTER + 16.5] as Point,
  },
  roomSpawn: PET_SPAWN,
  cityReturn: PET_DOOR,
};
export const isPetHouse = (x: number, z: number) =>
  Math.hypot(x - PET_CENTER, z - PET_CENTER) <= 19;
export function petLanding(p: Point | null): Point {
  if (p && p.length === 3 && p.every(Number.isFinite) && Math.abs(p[1] - 0.83) < 0.35) {
    const r = Math.hypot(p[0] - PET_CENTER, p[2] - PET_CENTER);
    if (r > 2.4 && r < aisleDepth - 0.5) return [...p];
    // The shop is set back further than the other exhibits. Allow a safe return
    // in front of either shelf, leaving space for the player capsule at the rails.
    const dx = p[0] - PET_CENTER,
      dz = p[2] - PET_CENTER;
    const depth = -dx * Math.sin(shopAngle) - dz * Math.cos(shopAngle);
    const lateral = dx * Math.cos(shopAngle) - dz * Math.sin(shopAngle);
    if (
      depth > aisleDepth - 1.2 &&
      depth < zoneDepth - 1.39 &&
      Math.abs(lateral) < depth * Math.tan(sectorAngle / 2) - 0.5
    )
      return [...p];
  }
  return [...PET_SPAWN];
}
export const station = (a: number, r: number, x = 0, y = 0): Point => [
  PET_CENTER - Math.sin(a) * r + Math.cos(a) * x,
  y,
  PET_CENTER - Math.cos(a) * r - Math.sin(a) * x,
];

export const retailDisplays = [
  { view: "food", title: "Makanan pet", x: -2.45, z: 0.68, height: 1.68 },
  { view: "furniture", title: "Perabot pet", x: 1.9, z: 0.71, height: 1.39 },
] as const;

export function eggX(count: number, index: number) {
  // Allow at least one metre on either side for the divider and a player.
  const gap = count === 2 ? 4.75 : Math.min(2.36, (frontWidth - 2.6) / Math.max(1, count - 1));
  return (index - (count - 1) / 2) * gap;
}

// Interactions and models use the same local coordinates, including after rotating a display.
export function petDisplayAt(p: readonly [number, number, number]) {
  if (!isPetHouse(p[0], p[2]) || p[1] < 0 || p[1] > 3) return null;
  const distance = (at: Point) => Math.hypot(p[0] - at[0], p[2] - at[2]);
  if (distance(PET_PASSAGE.exit.marker) < 1.45) return null;
  let nearest:
    | {
        view: "shop" | "food" | "furniture";
        title: string;
        kind?: PetKind;
        point: Point;
        distance: number;
      }
    | undefined;
  for (const zone of zones) {
    if (distance(station(zone.angle, zoneDepth)) > 6.7) continue;
    if (zone.id === "shop") {
      for (const display of retailDisplays) {
        const point = station(zone.angle, zoneDepth - display.z, display.x, display.height);
        const d = distance(point);
        if (d < 4.6 && (!nearest || d < nearest.distance))
          nearest = { view: display.view, title: display.title, point, distance: d };
      }
    } else {
      zone.pets.forEach((kind, index) => {
        const x = eggX(zone.pets.length, index);
        const point = station(zone.angle, zoneDepth - 2.2, x, 1.66);
        const d = distance(point);
        if (d < 3.8 && (!nearest || d < nearest.distance))
          nearest = { view: "shop", title: zone.label, kind, point, distance: d };
      });
    }
  }
  return (
    nearest ?? {
      view: "shop" as const,
      title: PET_DESTINATION.label,
      distance: distance([PET_CENTER, 0, PET_CENTER]),
      kind: undefined,
      point: null,
    }
  );
}
