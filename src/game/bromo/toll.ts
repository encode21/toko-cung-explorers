import { create } from "zustand";
import { bikeModel, type RidePose, type RideVehicle } from "../vehicles/model";

export type BoothId = "cawang" | "pakis" | "airport";
export const TOLL_FARE = 50000;
/**
 * Toll plazas. In each frame the paid lane is local x -3 and cars drive towards local -z,
 * stopping at the reader (local z READ_AT). Keep the readers in step with WorldFlights::TOLL_GATES.
 */
export const BOOTHS: Record<
  BoothId,
  { x: number; y: number; z: number; yaw: number; wide?: boolean }
> = {
  cawang: { x: 680, y: 0, z: 20, yaw: -Math.PI / 2 },
  // Towards Jakarta. The road from Jemplang meets the open lane, so both lanes stop at the reader line.
  pakis: { x: -8500, y: 370, z: 2300, yaw: Math.PI, wide: true },
  airport: { x: 2950, y: 0, z: -3053, yaw: Math.PI / 2 },
};
const READ_AT = 6.3;
/** Where the car stops for the card reader at Gerbang Tol Cawang (world x), and how long the tap takes. */
export const TOLL_STOP = BOOTHS.cawang.x - READ_AT;
export const TAP_SECONDS = 1.4;
/** The reader beeps, the driver pays, and the bar starts to rise. */
export const TAP_BEEP = 0.75;

/** Match both ends of the vehicle jump, including passenger seats either side of the driver. */
export function tollTunnel(from: readonly number[], to: readonly number[]) {
  const cawang = (p: readonly number[]) =>
    Math.abs(p[0]! - BOOTHS.cawang.x) < 30 && Math.abs(p[2]! - BOOTHS.cawang.z) < 10;
  const malang = (p: readonly number[]) =>
    Math.abs(p[0]! - BOOTHS.pakis.x) < 12 && p[2]! > 2900 && p[2]! < 3415;
  if (cawang(from) && malang(to)) return "Malang";
  if (malang(from) && cawang(to)) return "Jakarta";
  return undefined;
}

/** The booth the driver paid at, consumed by the crossing behind it. */
export const useToll = create<{ paid: BoothId | null; requestId: string }>(() => ({
  paid: null,
  requestId: crypto.randomUUID(),
}));

/** Only cars may enter the toll road. Any personal ride called in Bromo may leave through Pakis. */
export const tollCar = (v: Pick<RideVehicle, "personal" | "model">, leaving = false) =>
  !!v.personal && (leaving || (!bikeModel(v.model) && v.model !== "truck" && v.model !== "viar"));

/** The booth whose paid lane the car is in, heading for the bar, with its local position. */
export function tollLane(p: RidePose) {
  for (const [id, b] of Object.entries(BOOTHS) as [BoothId, (typeof BOOTHS)[BoothId]][]) {
    const dx = p.x - b.x,
      dz = p.z - b.z,
      c = Math.cos(b.yaw),
      s = Math.sin(b.yaw);
    const lx = dx * c - dz * s,
      lz = dx * s + dz * c;
    const ahead = -(Math.sin(p.yaw) * s + Math.cos(p.yaw) * c);
    if (
      Math.abs(b.wide ? lx : lx + 3) < (b.wide ? 6.1 : 3.1) &&
      ahead > 0.7 &&
      lz > -25 &&
      lz < 100
    )
      return { id, lx, lz, left: lz - READ_AT };
  }
  return null;
}
export const atReader = (p: RidePose) => {
  const lane = tollLane(p);
  return !!lane && Math.abs(lane.left) < 1 && Math.abs(p.speed) < 0.5;
};

/** Highest speed towards the gate. It brakes the car to a stop beside the reader until the toll is paid. */
export function tollLimit(p: RidePose, paid: boolean) {
  const lane = tollLane(p);
  if (!lane || paid || lane.left > 44 || lane.left < -2) return Infinity;
  return lane.left < 0.1 ? 0 : Math.sqrt(24 * lane.left);
}
