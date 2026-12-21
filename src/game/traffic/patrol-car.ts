import type { Group, Mesh, MeshStandardMaterial } from "three";
import { VEHICLE_DEFINITIONS, type VehicleDefinition } from "../vehicles/definitions.ts";
import { vehicleGlbUrl } from "../vehicles/glb-url.ts";

// Network poses, clearance and impacts keep the sedan footprint. Only its patrol rig changes.
export const PATROL_WAGON: VehicleDefinition = {
  ...VEHICLE_DEFINITIONS.sedan,
  size: [2.316, 1.82, 5.52],
  roof: 1.615,
  wheelRadius: 0.37985,
  wheels: [
    [-0.88, 0.37985, -1.464],
    [-0.88, 0.37985, 1.649],
    [0.88, 0.37985, -1.464],
    [0.88, 0.37985, 1.649],
  ],
  headlights: { x: 0.766, y: 0.782, z: 2.48, round: false },
  // Fixed doors. Only the traffic driver uses this seat.
  seats: [
    {
      cushion: [0.419, 0.503, 0.114],
      door: [1.72, 0.93, 0.17],
      doorWidth: 1.22,
      foot: [0.419, 0.31, 0.68],
      grips: [
        [0.242, 0.96, 0.526],
        [0.596, 0.96, 0.526],
      ],
    },
  ],
};

// Park between the LRT columns at z = -666 and -654, clear of the tactile strip.
export const CHECKPOINT_WAGON = { x: -147.85, z: -660 };

export const patrolAsset = (lite: boolean) =>
  vehicleGlbUrl(`/assets/vehicles/fleet/mazda-6-patrol${lite ? "-lite" : ""}.glb`);

export type PatrolSignal = { readonly pursuing: boolean; readonly still: boolean };

// Keep the original per-car materials even when crumple() wraps them after an impact.
export function patrolBeacons(car: Group) {
  const lens = (side: string) =>
    (car.getObjectByName("lightbar-beacon-" + side) as Mesh).material as MeshStandardMaterial;
  const left = lens("left");
  const right = lens("right");
  // Retain the lens colours and visible reflectors in direct sunlight.
  left.envMapIntensity = right.envMapIntensity = 0.3;
  return (seconds: number, pursuing: boolean, still: boolean) => {
    const peak = pursuing ? 4 : 2.2;
    const pulse = Math.cos(seconds * (pursuing ? 10 : 5));
    left.emissiveIntensity = still ? peak : 0.12 + peak * Math.max(0, pulse) ** 4;
    right.emissiveIntensity = still ? peak : 0.12 + peak * Math.max(0, -pulse) ** 4;
  };
}
