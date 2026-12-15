import { create } from "zustand";
import type { Camera } from "three";
import type { RidePose } from "./model";
import type { BuildingLot } from "../world/outdoor-layout";

export type Service = {
  id: string;
  at: number;
  fee: number;
  lot: BuildingLot;
  parked: RidePose;
  phase: "enter" | "quote" | "exit";
  start: number;
  duration: number;
};
export const useWorkshop = create<{ service: Service | null }>(() => ({ service: null }));
function ease(t: number) {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
}

// Reverse the same path back to the server's reserved parking position on exit.
export function serviceProgress(s: Service, now = performance.now()) {
  const t = Math.min(1, Math.max(0, (now - s.start) / s.duration));
  return s.phase === "quote" ? 1 : s.phase === "enter" ? t : 1 - t;
}
export function servicePose(s: Service, now = performance.now()) {
  const t = serviceProgress(s, now);
  const { lot, parked } = s;
  const align = ease(t / 0.38);
  const drive = ease((t - 0.33) / 0.67);
  const front = (lot.depth / 2 + 3.1) * (1 - drive);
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
  const side = lot.x < -30 ? -2.7 : 2.7;
  camera.position.set(lot.x + 12 * x + side * z, 3.18, lot.z + 12 * z - side * x);
  camera.lookAt(lot.x + 2.1 * x, 1.85, lot.z + 2.1 * z);
}
