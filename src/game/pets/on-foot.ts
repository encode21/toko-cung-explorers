import { useJetSki } from "../seribu/jet-ski-ride";
import { inBromo } from "@/game/bromo/model";
import { PLAY_HALF } from "@/game/gang/beach";
import { isGangPosition, useGang } from "@/game/gang/store";
import { playOutside } from "@/game/world/expansion-plan";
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
import { petTravelMode, usePetRide } from "./ride";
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
// Pick the current map once so an airborne step cannot switch maps at an edge.
export function petFlightBoundary(x: number, z: number) {
  if (inBromo(x, z)) return inBromo;
  const gang = useGang.getState().data;
  const depth =
    gang && isGangPosition(x, z)
      ? (px: number, pz: number) =>
          isGangPosition(px, pz) ? Math.abs(px - gang.layout.origin[0]) - PLAY_HALF : Infinity
      : playOutside;
  // Allow an inward step even if a collision nudged us outside the margin.
  const margin = Math.max(-0.4, depth(x, z));
  return (px: number, pz: number) => depth(px, pz) <= margin;
}

export function rideValid() {
  const { look } = usePetRide.getState(),
    { data, out } = usePets.getState();
  return (
    look &&
    data &&
    out &&
    petTravelMode(data) &&
    data.kind === decodePet(look).kind &&
    petOutdoors()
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
