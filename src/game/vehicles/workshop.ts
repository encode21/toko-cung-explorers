import { create } from "zustand";
import type { Camera } from "three";
import type { RidePose, RideVehicle } from "./model";
import { PIT_BAY } from "../mandalika/model.ts";
import { WORKSHOPS } from "../world/expansion-plan.ts";
import type { BuildingLot } from "../world/outdoor-layout";
import { reducedMotion } from "./visual.ts";

const bays = [...WORKSHOPS, PIT_BAY];

/** Same stop as WorldWorkshop::atServiceBay. Never hide a car just for being near a door. */
export function workshopStop(p: RidePose) {
  return (
    !p.gang &&
    Math.abs(p.y) < 1.5 &&
    Math.abs(p.speed) < 0.6 &&
    bays.some(({ position: [x, , z] }) => Math.hypot(p.x - x, p.z - z) <= 4.5)
  );
}

export function workshopObserver(v: RideVehicle, viewer: string, live?: boolean) {
  return (
    (live ?? !!v.workshopBy) &&
    !!v.personal &&
    !v.mine &&
    !v.occupants.some((o) => o.connectionId === viewer && o.status === "active")
  );
}

export type Service = {
  id: string;
  lot: BuildingLot;
  parked: RidePose;
  automatic: boolean;
  phase: "enter" | "quote" | "exit";
  start: number;
  duration: number;
};
export const useWorkshop = create<{
  service: Service | null;
  enabled: boolean;
  lastDamageNotice?: string;
}>(() => ({
  service: null,
  enabled: false,
}));

/** Use the door's local axes. Cars on the road beside the bay must not be pulled in. */
export function workshopApproach(lot: BuildingLot, p: RidePose) {
  if (p.gang || Math.abs(p.y) >= 1.5) return "away";
  const dx = p.x - lot.x,
    dz = p.z - lot.z;
  const sin = Math.sin(lot.rotation),
    cos = Math.cos(lot.rotation);
  const distance = dx * sin + dz * cos - lot.depth / 2;
  const side = Math.abs(dx * cos - dz * sin);
  const facing = -Math.cos(p.yaw - lot.rotation);
  if (distance < 0 || distance > 9 || side > 3.4 || facing < 0.4) return "away";
  // Allow for the next physics step before even the longest vehicle hits the fixed facade.
  if (side <= 1.7 && facing >= 0.7 && distance <= 3.6 + Math.max(0, p.speed) * 0.05) return "entry";
  return "near";
}

export function startService(id: string, lot: BuildingLot, pose: RidePose, automatic: boolean) {
  const { enabled, service } = useWorkshop.getState();
  if (!enabled || service) return;
  useWorkshop.setState({
    service: {
      id,
      lot,
      parked: { ...pose, speed: 0 },
      automatic,
      phase: "enter",
      start: performance.now(),
      duration: reducedMotion() ? 120 : automatic ? 1650 : 2050,
    },
  });
}

function ease(t: number) {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
}

// Reverse the same path back to the confirmed stop on exit.
export function serviceProgress(s: Service, now = performance.now()) {
  const t = Math.min(1, Math.max(0, (now - s.start) / s.duration));
  return s.phase === "quote" ? 1 : s.phase === "enter" ? t : 1 - t;
}
export function servicePose(s: Service, now = performance.now()) {
  const t = serviceProgress(s, now);
  const { lot, parked } = s;
  const align = ease(t / (s.automatic ? 0.28 : 0.38));
  const drive = s.automatic ? ease((t - 0.16) / 0.84) : ease((t - 0.33) / 0.67);
  const startDepth = s.automatic
    ? (parked.x - lot.x) * Math.sin(lot.rotation) + (parked.z - lot.z) * Math.cos(lot.rotation)
    : lot.depth / 2 + 3.1;
  const front = startDepth * (1 - drive);
  const angle = lot.rotation + Math.PI - parked.yaw;
  return {
    x: parked.x * (1 - align) + (lot.x + Math.sin(lot.rotation) * front) * align,
    z: parked.z * (1 - align) + (lot.z + Math.cos(lot.rotation) * front) * align,
    y: parked.y * (1 - align) + 0.096 * align,
    yaw: parked.yaw + Math.atan2(Math.sin(angle), Math.cos(angle)) * align,
  };
}
export function workshopCamera(camera: Camera, lot: BuildingLot) {
  const x = Math.sin(lot.rotation),
    z = Math.cos(lot.rotation);
  const side = lot.x < -30 ? -3.4 : 3.4;
  camera.position.set(lot.x + 14 * x + side * z, 3.45, lot.z + 14 * z - side * x);
  camera.lookAt(lot.x + 2.1 * x, 2.58, lot.z + 2.1 * z);
}
