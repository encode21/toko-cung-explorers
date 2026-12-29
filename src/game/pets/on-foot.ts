import { useJetSki } from "../seribu/jet-ski-ride";
import { useBromoTrip } from "@/game/bromo/trip";
import { isSwimAnimation } from "@/game/avatar/swim-clips";
import { miniParticipant } from "@/game/minigames/store";
import { useTruckRoom } from "@/game/missions/truck-state";
import { useMobility } from "@/game/mobility/store";
import { useMountain } from "@/game/mountain/store";
import { vehicleFor } from "@/game/vehicles/model";
import { useBusRide } from "@/game/world/bus-ride";
import { localLrtRider } from "@/game/world/lrt-ride";
import { getLocalNetAnim, localBoat } from "@/net/local-pose";
import { playerId } from "@/net/useWorldChannel";
import { useTravelScene } from "@/ui/hud/travel-loader";
import { useGame } from "@/state/game-store";
import { useGameUi } from "@/state/game-ui-store";
import { usePets } from "./store";
import { adultPet, usePetRide } from "./ride";
import { decodePet } from "./model";
export function petOutdoors() {
  const game = useGame.getState(),
    art = useTravelScene.getState().mounted?.art;
  return (
    (art === "kota" || art === "gang" || art === "bromo") &&
    !game.inside &&
    !game.sitting &&
    !game.pendingTeleport &&
    !useGameUi.getState().showroomWalk &&
    !useMobility.getState().flying &&
    localOnFoot()
  );
}
export function rideValid() {
  const { look } = usePetRide.getState(),
    { data, out } = usePets.getState();
  return (
    look && data && out && adultPet(data) && data.kind === decodePet(look).kind && petOutdoors()
  );
}
export const riding = (id: string) => {
  const { vehicles, carries } = useMobility.getState();
  return (
    !!vehicleFor(vehicles ?? [], id) ||
    useTruckRoom.getState().mission?.truck?.driver === id ||
    carries.some((c) => c.status === "active" && (c.passenger === id || c.carrier === id))
  );
};
export const localOnFoot = () =>
  !riding(playerId) &&
  !localBoat &&
  !useJetSki.getState().ride &&
  !localLrtRider() &&
  !useBusRide.getState().riding &&
  !useBromoTrip.getState().horse &&
  !useMountain.getState().flight &&
  !miniParticipant() &&
  !isSwimAnimation(getLocalNetAnim());
