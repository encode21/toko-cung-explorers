import { create } from "zustand";
import type { RidePose } from "../vehicles/model";
import { useToll, type BoothId } from "../bromo/toll";

/** Counter and aircraft door in WorldCharters. Heights refer to the centre of the player. */
export const CHECK_IN = [3162.5, 0.83, -2990] as const;
export const GATE = [3232.5, 3.43, -2990] as const;
export const AIRPORT_ENTRY = [3137, 0.83, -2990] as const;
export const PARKING = [3106, -3005] as const;
export const JET_PARK = [3244, -2994, Math.PI] as const;
export const RUNWAY = 3430;
export function airportRoad(x: number, z: number) {
  return x >= 2920 && x <= 3136 && z >= -3090 && z <= -2930;
}
export const nearCounter = (x: number, y: number, z: number) =>
  Math.abs(x - CHECK_IN[0]) <= 3 &&
  Math.abs(y - CHECK_IN[1]) <= 1 &&
  Math.abs(z - CHECK_IN[2]) <= 5.5;
export const nearGate = (x: number, y: number, z: number) =>
  Math.abs(x - GATE[0]) <= 3.5 && Math.abs(y - GATE[1]) <= 0.65 && Math.abs(z - GATE[2]) <= 2;

export const CGK = { x: 3155, z: -2990 } as const;
export const AIRPORT_FARE = 500000;
/** Walking exit at the MLG terminal. Matches WorldBromo::ARRIVALS. */
export const MALANG_ARRIVAL = [-8505, 375.44, 2260] as const;
export const charterStops = {
  mlg: "Malang · Terminal Pakis",
  jemplang: "Bromo · Pos Jemplang",
} as const;
export type CharterStop = keyof typeof charterStops;

export function inAirport(x: number, z: number) {
  return Math.abs(x - 3000) <= 600 && Math.abs(z + 3000) <= 700;
}

/** The driver picks the destination at the single Cawang toll lane (z 17): Bromo by default. */
export const useTollRoute = create<{ airport: boolean }>(() => ({ airport: false }));
const ENTRY_CAR = { x: 2960, y: 0, z: -3030, yaw: Math.PI / 2, speed: 0, gang: null } as const;
const EXIT_X = 2940;
/** Checked before the Bromo crossing, so the Bromo lane carries on to Pakis unless Bandara is picked. */
export function airportCrossing(
  p: RidePose,
  personal: boolean,
  airport = useTollRoute.getState().airport,
  paid: BoothId | null = useToll.getState().paid,
): RidePose | null {
  if (!personal) return null;
  const vx = Math.sin(p.yaw) * p.speed;
  if (airport && paid === "cawang" && p.x >= 682 && p.x < 700 && Math.abs(p.z - 17) < 3.1 && vx > 0)
    return { ...ENTRY_CAR };
  if (
    paid === "airport" &&
    inAirport(p.x, p.z) &&
    p.x <= EXIT_X &&
    Math.abs(p.z + 3050) < 6 &&
    vx < 0
  )
    return { x: 676, y: 0, z: 23, yaw: -Math.PI / 2, speed: 0, gang: null };
  return null;
}
