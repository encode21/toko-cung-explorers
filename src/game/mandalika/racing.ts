import type { RideModel } from "../vehicles/model";
import { vehiclePerformance } from "../vehicles/performance";
import { isMotorcycle } from "../vehicles/motorcycles";
import { MX, MZ } from "./model";

export type RaceClass = "Jalan" | "Sport" | "Motor";
export type RaceMode = "lap" | "drag";
export type RaceAction = "lap" | "open" | "join" | "enter" | "vote" | "cancel";
export type Sample = [ms: number, x: number, z: number, yaw: number];
export interface Race {
  status: "running" | "open" | "invalid" | "finished" | "waiting" | "saved" | "idle";
  id?: string;
  mode: RaceMode;
  class: RaceClass;
  start: number | null;
  gate: number;
  position: number;
  ghost?: Sample[];
  ghostModel?: RideModel;
  error?: string;
  elapsed: number;
  other: number | null;
  best: number;
}
export type RaceBoard = {
  week: string;
  best: number | null;
  leaders: { name: string; time: number }[];
  offers: { id: string; name: string; class: RaceClass; model: RideModel }[];
  vote: string | null;
  entries: {
    id: string;
    name: string;
    color: string;
    model: RideModel;
    tuning: import("../vehicles/tuning").VehicleTuning | null;
    votes: number;
    mine: number;
  }[];
};
export const watching = (r?: Race | null) =>
  r?.status === "running" || r?.status === "open" || r?.status === "waiting";
export const raceClass = (model: RideModel): RaceClass =>
  isMotorcycle(model) ? "Motor" : vehiclePerformance(model).sport ? "Sport" : "Jalan";

export function formatTime(ms: number) {
  const t = Math.max(0, Math.floor(ms));
  return (
    [Math.floor(t / 60000), Math.floor(t / 1000) % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":") +
    "." +
    String(t % 1000).padStart(3, "0")
  );
}
export function gridGuide(x: number, z: number, drag: boolean) {
  const dx = x - MX,
    dz = Math.abs(z - MZ);
  const gap = drag ? -110 - dx : Math.min(0, 89 - dx) + Math.max(0, -155 - dx);
  if (Math.abs(gap) > (drag ? 2 : 0) || dz > 6.5)
    return Math.round(Math.hypot(gap, dz)) + " m ke " + (drag ? "kotak kuning" : "grid putih");
  if (drag && dz < 1.6) return "Pilih satu lajur";
  return "Di grid · hadap timur";
}
export function replay(trace: Sample[], time: number) {
  if (!trace.length || time < 0 || time > trace[trace.length - 1]![0]) return null;
  let lo = 0,
    hi = trace.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (trace[mid]![0] <= time) lo = mid;
    else hi = mid;
  }
  const a = trace[lo]!,
    b = trace[hi]!;
  const t = (time - a[0]) / Math.max(1, b[0] - a[0]);
  const angle = b[3] - a[3];
  return {
    x: a[1] + (b[1] - a[1]) * t,
    z: a[2] + (b[2] - a[2]) * t,
    yaw: a[3] + Math.atan2(Math.sin(angle), Math.cos(angle)) * t,
  };
}
