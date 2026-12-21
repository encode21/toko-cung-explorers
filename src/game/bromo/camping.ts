import type { BenchSpot } from "../world/street-props";
import { elevation } from "./model";
import { rentals } from "./places";

export const ORANGE_TENT = "#ef852c";
export const TENT_PRICE = 50000;
export const CAMP_SLOTS = ["bed", "left", "right"] as const;
export type CampSlot = (typeof CAMP_SLOTS)[number];
export type CampSite = { x: number; z: number; yaw: number; color: string };
export type PlayerCamp = CampSite & {
  id: string;
  mine: boolean;
  occupied: CampSlot[];
  using: CampSlot | null;
  closingAt: number | null;
};
export type Camping = {
  free: string;
  rented: string[];
  list: PlayerCamp[];
  wallet: { cash: number | null; savings: number } | null;
};

export function tentOptions({ free, rented }: Pick<Camping, "free" | "rented">) {
  const colors = free === ORANGE_TENT ? [{ name: "Oranye", paint: free }, ...rentals] : rentals;
  return colors.map(({ paint, name }) => ({
    paint,
    name,
    price: paint === free || rented.includes(paint) ? 0 : TENT_PRICE,
  }));
}

export function campPoint(site: CampSite, side: number, front: number): [number, number, number] {
  const c = Math.cos(site.yaw),
    s = Math.sin(site.yaw);
  const x = site.x + side * c + front * s,
    z = site.z - side * s + front * c;
  return [x, elevation(x, z), z];
}

export function campSeat(camp: PlayerCamp, slot: CampSlot): BenchSpot {
  const side = slot === "bed" ? 0 : slot === "left" ? -1 : 1;
  return {
    id: "camp-" + camp.id + "-" + slot,
    label: side ? "Kursi kemah" : "Alas tidur",
    position: campPoint(camp, side * 1.6, side ? 4.25 : 0),
    yaw: camp.yaw + ((side === 1 ? -1 : 1) * Math.PI) / 2,
    radius: side ? 1.75 : 2.8,
    seatHeight: 0.45,
    standPosition: campPoint(camp, side * 2.6, side ? 4.25 : 2.82),
  };
}
