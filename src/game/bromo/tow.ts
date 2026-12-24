import { useGame } from "@/state/game-store";
import { bromoVehicles, renderedVehicles, vehicleJumps } from "@/game/vehicles/runtime";
import type { RideVehicle } from "@/game/vehicles/model";
import { visitorBays } from "./jemplang-parking";
import { atPost, elevation, inBromo, post } from "./model";

/** Offered to the driver of their own damaged or stranded vehicle, away from the post. */
export function canTow(v: RideVehicle, stranded: boolean) {
  const p = renderedVehicles.get(v.id) ?? v.pose;
  return !!v.mine && inBromo(p.x, p.z) && !atPost(p.x, p.z) && (!!v.damage || stranded);
}

/** Free tow to an empty visitor bay at Pos Jemplang. Passengers stay in their seats. */
export function towToPost(v: RideVehicle) {
  const { setToast } = useGame.getState();
  if (Math.abs((renderedVehicles.get(v.id) ?? v.pose).speed) > 0.6) {
    setToast("Berhenti dulu, lalu panggil derek.");
    return;
  }
  const parked = bromoVehicles();
  const bay = visitorBays
    .map((b) => ({ x: post[0] + b.x, z: post[2] + b.z, yaw: b.yaw }))
    .find((b) => parked.every((p) => Math.abs(p.x - b.x) > 3.2 || Math.abs(p.z - b.z) > 6));
  if (!bay) {
    setToast("Parkiran Pos Jemplang penuh. Coba lagi sebentar lagi.");
    return;
  }
  vehicleJumps.set(v.id, { ...bay, y: elevation(bay.x, bay.z), speed: 0, gang: null });
  setToast("Kendaraanmu diderek ke Pos Jemplang.");
}
