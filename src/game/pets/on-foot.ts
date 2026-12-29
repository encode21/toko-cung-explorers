import { useJetSki } from "../seribu/jet-ski-ride";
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
  !useMountain.getState().flight &&
  !miniParticipant() &&
  !isSwimAnimation(getLocalNetAnim());
