import { exhibition, garageOrder, type GarageSlot } from "./collection.ts";
import type { GarasiSnapshot } from "./store";

export type ParkingIds = (string | null)[];
export type ParkingLayout = { revision: number; slots: ParkingIds };
export const parkingIds = (slots: GarageSlot[]) => slots.map((car) => car?.id ?? null);

export function parkingSlots(
  data: GarasiSnapshot,
  capacity: number,
  featured: string | null,
  draft: ParkingIds | null,
) {
  const saved = data.garasi.layout;
  // A phone selection must not change which new purchases fill vacant bays on another device.
  const vehicles = exhibition(data, saved || draft ? null : featured);
  return garageOrder(vehicles, capacity, draft ?? saved?.slots);
}

/** Only the first browser holding a pre-sync order can seed an uninitialized account. */
export function legacyParking(
  data: GarasiSnapshot,
  capacity: number,
  profileId: string,
  storage?: Pick<Storage, "getItem">,
) {
  if (data.garasi.layout?.revision || !profileId || !capacity) return null;
  let raw: unknown;
  try {
    raw = JSON.parse((storage ?? localStorage).getItem("tc:garage:order:" + profileId) ?? "null");
  } catch {
    return null;
  }
  if (!Array.isArray(raw)) return null;
  const vehicles = exhibition(data, null);
  if (!vehicles.some((car) => raw.includes(car.id))) return null;
  return parkingIds(garageOrder(vehicles, capacity, raw));
}
