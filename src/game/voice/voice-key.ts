import type { RideVehicle } from "@/game/vehicles/model";

/** People seated together, or null when there is nobody to talk to. Changes when anyone gets in or out. */
export function voiceKey(vehicle: RideVehicle | undefined, own: string) {
  const aboard = (vehicle?.occupants ?? [])
    .filter((s) => s.status === "active" && s.transition?.phase !== "exiting")
    .map((s) => s.connectionId)
    .sort();
  return vehicle && aboard.length > 1 && aboard.includes(own)
    ? [vehicle.id, ...aboard].join("|")
    : null;
}
