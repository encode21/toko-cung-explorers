import type { RideModel, RideVehicle } from "../vehicles/model";
import { RIDE_MODELS } from "../vehicles/definitions";
import { vehiclePerformance } from "../vehicles/performance";
import { isMotorcycle } from "../vehicles/motorcycles";
import { inMandalika, MX, MZ } from "./model";

export type RaceClass = "Jalan" | "Sport" | "Motor";
export type RaceMode = "lap" | "drag";
// Local metres from the centre of the main straight. The pit entrance is west of the divider.
export const racePins = {
  lap: { x: 80, z: 0, name: "Start", color: "#c73b31" },
  drag: { x: -110, z: 0, name: "Drag 400 m", color: "#995107" },
  meet: { x: -175, z: -21, name: "Pit Car Meet", color: "#006e78" },
};
export type RacePin = keyof typeof racePins;
export const inMeetPit = (x: number, z: number) =>
  Math.abs(x - MX) <= 230 && Math.abs(z - MZ + 21) <= 12;

export function meetReason(
  x: number,
  z: number,
  vehicle: RideVehicle | undefined,
  connection: string,
  registered: boolean,
  active: boolean,
  busy: boolean,
) {
  if (registered) return "Mobilmu dipajang di pit. Kamu bisa daftar lagi Senin pukul 00.00 WIB.";
  if (active) return "Selesaikan atau batalkan balapan dulu.";
  if (!inMandalika(x, z)) return "Naik yacht dari Dermaga Cung ke Mandalika dulu.";
  if (!vehicle) return "Panggil mobil lewat Garasi dan duduk di kursi pengemudi.";
  if (!vehicle.mine) return "Gunakan mobil milikmu sendiri dari Garasi.";
  const driver = vehicle.occupants.find(
    (s) => s.connectionId === connection && s.seat === 0 && s.status === "active",
  );
  if (!driver) return "Kamu harus duduk di kursi pengemudi.";
  if (driver.transition && driver.transition.phase !== "seated")
    return "Tunggu sampai kamu duduk di kursi pengemudi.";
  if (isMotorcycle(vehicle.model))
    return "Motor tidak bisa didaftarkan. Pilih mobil pribadi di Garasi.";
  if (
    !vehiclePerformance(vehicle.model).sport &&
    ![
      "city-car",
      "cung-taycan",
      "cung-mini",
      "family-mpv",
      "luxury-van",
      "cung-raptor",
      "baja-ev",
      "cung-imperial",
      "car",
    ].includes(vehicle.model)
  )
    return "Gunakan mobil pribadi kelas Jalan atau Sport.";
  if (!inMeetPit(x, z))
    return "Masuk ke pit di depan paddock. Cari garis parkir kuning di dekat Bengkel Jaya.";
  if (Math.abs(vehicle.pose.speed) >= 0.8)
    return "Berhenti sampai 0 km/jam dan tetap di kursi pengemudi.";
  return busy ? "Menunggu konfirmasi server…" : "";
}
export type RaceAction = "lap" | "open" | "join" | "solo" | "enter" | "vote" | "cancel";
export type Sample = [ms: number, x: number, z: number, yaw: number];
export interface Race {
  status: "running" | "open" | "invalid" | "finished" | "waiting" | "saved" | "idle";
  id?: string;
  mode: RaceMode;
  class: RaceClass;
  start: number | null;
  gate: number;
  position: number;
  recovering?: boolean;
  ghost?: Sample[];
  ghostModel?: RideModel;
  error?: string;
  elapsed: number;
  other: number | null;
  /** Drag against the class target; `other` then holds that target. */
  solo?: boolean;
  best: number;
}
export type RaceBoard = {
  week: string;
  best: number | null;
  /** Time Trial medal times (ms): bronze, silver, gold. Absent on older servers, like `target`. */
  medals?: [number, number, number];
  /** Solo drag time to beat (ms). */
  target?: number;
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

// Both the menu and the 3D pit read this response. Reject incomplete data in
// the request handler, before a render can dereference a missing list or model.
export function checkedRaceBoard(board: RaceBoard) {
  if (
    !board?.week ||
    !Array.isArray(board.leaders) ||
    !Array.isArray(board.offers) ||
    !Array.isArray(board.entries) ||
    board.leaders.some((leader) => !leader || typeof leader.name !== "string") ||
    board.offers.some((offer) => !offer?.id) ||
    board.entries.some((car) => !car?.id || !RIDE_MODELS.includes(car.model))
  ) {
    throw new Error("Data balap belum lengkap. Coba muat ulang.");
  }
  return board;
}

// 56 bays between the painted yellow lines in front of the paddock.
export const meetBays = { count: 56, pitch: 7, z: -24.8, yaw: -1.03, refreshMs: 30000 };
export function meetParking(entries: RaceBoard["entries"], now: number) {
  const { count, pitch } = meetBays;
  const pages = Math.max(1, Math.ceil(entries.length / count));
  const start = (Math.floor(now / meetBays.refreshMs) % pages) * count;
  return entries.slice(start, start + count).map((entry, i) => ({
    entry,
    x: (i + 0.5 - count / 2) * pitch,
  }));
}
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
