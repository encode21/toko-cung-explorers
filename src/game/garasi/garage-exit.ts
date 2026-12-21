import {
  cancelTravelRequest,
  prepareScene,
  useLoader,
  useTravelScene,
} from "@/ui/hud/travel-loader";
import { connectionId } from "@/net/channel-store";
import { useHud } from "@/state/hud-store";
import { useGame } from "@/state/game-store";
import { useGang } from "../gang/store";
import { mobilityAvailable, mobilityCommand, useMobility } from "../mobility/store";
import { ownVehicle, changeIgnition } from "../vehicles/runtime";
import { seatedDriver, bikeModel } from "../vehicles/model";
import { atGarageDoor, BAY_FRONT, homeBay } from "./home-bay";
import type { GarageVehicle } from "./collection";

/** Kampung stays mounted behind the private room. Wait for the world frame and landing. */
export function returnToGang() {
  const hud = useHud.getState();
  if (hud.sheet !== "home-garage") return;
  const loader = useLoader.getState().loader;
  if (loader?.art === "garasi") cancelTravelRequest(loader.id);
  const place = useTravelScene.getState().target;
  if (place?.art === "gang" && !useLoader.getState().loader) {
    prepareScene({ ...place, title: "Kembali ke Kampung" }, () => {
      useGame.getState().setToast("Kampung belum selesai dimuat.");
    });
  }
  hud.setSheet(null);
}

export function leaveOnFoot() {
  if (useHud.getState().sheet !== "home-garage") return;
  const { inside, data } = useGang.getState();
  const bay = data && inside === data.gang ? homeBay(data) : null;
  const game = useGame.getState();
  // Cancelling before the first garage frame can leave the drive-in landing queued.
  // Move that landing outside the trigger, without displacing an unrelated teleport.
  if (
    bay &&
    !ownVehicle() &&
    (!game.pendingTeleport || atGarageDoor(bay, game.pendingTeleport, false))
  ) {
    const [x, , z] = game.pendingTeleport ?? game.playerPos;
    if (Math.abs((x - bay.x) * bay.sign - BAY_FRONT) < 3 && Math.abs(z - bay.z) < 3) {
      game.requestTeleport([bay.x + bay.sign * (BAY_FRONT + 1.85), 0.83, bay.z]);
    }
  }
  returnToGang();
}

// The exterior player stays at the threshold. Never send the private room's coordinates,
// an invented vehicle pose or a client-side seat to the world.
export async function takeFromGarage(car: GarageVehicle) {
  const { inside, data } = useGang.getState();
  const bay = data && inside === data.gang ? homeBay(data) : null;
  if (!bay || !mobilityAvailable() || ownVehicle() || useMobility.getState().busy)
    throw new Error("Garasi belum siap. Coba lagi sebentar.");
  await mobilityCommand("vehicle-summon", { summonVehicle: car.id, summonAt: "home-exit" });
  const reason = useMobility.getState().error;
  // A dropped reply may have committed the spawn. Recover the seat without spawning twice.
  if (!ownVehicle() && reason) await mobilityCommand("read");
  const ride = ownVehicle();
  if (
    !ride?.personal ||
    !ride.mine ||
    ride.model !== car.model ||
    ride.pose.gang !== inside ||
    seatedDriver(ride) !== connectionId
  )
    throw new Error(reason || "Kendaraan belum bisa keluar. Periksa koneksi lalu coba lagi.");
  if (useHud.getState().sheet !== "home-garage") return;
  changeIgnition(bikeModel(ride.model) ? null : ride.id);
}
