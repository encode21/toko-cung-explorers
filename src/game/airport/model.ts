import { create } from "zustand";
import type { RidePose } from "../vehicles/model";
import { useToll, type BoothId } from "../bromo/toll";

/** Bandara Soekarno-Hatta: a separate scene east of the city. Must match WorldCharters::AIRPORT_STAIRS. */
export const AIRPORT_STAIRS = [3060, 0.83, -3000] as const;
/** Where visitors arrive on foot, and the lane that carries cars out again. */
export const AIRPORT_ENTRY = [3010, 0.83, -3040] as const;
export const AIRPORT_FARE = 500000;
/** The jet taxis from the apron at Terminal and lands at Pakis, next to GT Pakis. */
export const PAKIS = [-8500, 370, 2300] as const;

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

/** The jet waits here (x, z, yaw) beside the stairs. */
export const JET_PARK = [3045, -2985, 0] as const;
/** Same reach as the server's stairs check. */
export const nearStairs = (x: number, y: number, z: number) =>
  Math.abs(y - AIRPORT_STAIRS[1]) <= 4 &&
  Math.hypot(x - AIRPORT_STAIRS[0], z - AIRPORT_STAIRS[2]) <= 12;
