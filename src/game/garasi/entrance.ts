import {
  beginTravelRequest,
  cancelTravelRequest,
  travelRequestCurrent,
} from "@/ui/hud/travel-loader";
import { useHud } from "@/state/hud-store";
import { gameUiBlocked } from "@/state/game-ui-store";
import { useGame } from "@/state/game-store";
import { useGang } from "../gang/store";
import { useMobility, mobilityAvailable } from "../mobility/store";
import { ownVehicle, useVehicleBoarding } from "../vehicles/runtime";
import { atGarageDoor, type Bay } from "./home-bay";

let requestedUntil = 0;

// F can arrive while the roller is still moving. The shutter consumes this intent only
// once it is clear and the player is still at their own entrance.
export function requestGarageEntry() {
  requestedUntil = performance.now() + 1400;
}

export function checkGarageEntry(bay: Bay, gang: number, clear: boolean, occupied: boolean) {
  const game = useGame.getState();
  const manual = requestedUntil > performance.now();
  if (!clear || (occupied && !manual) || !atGarageDoor(bay, game.playerPos, manual)) return;
  const hud = useHud.getState();
  if (
    game.overlay !== "none" ||
    gameUiBlocked() ||
    hud.sheet ||
    hud.principalPanel ||
    useGang.getState().inside !== gang ||
    ownVehicle() ||
    useVehicleBoarding.getState().vehicleId ||
    !mobilityAvailable() ||
    useMobility.getState().flying
  )
    return;
  requestedUntil = 0;
  const ticket = beginTravelRequest("Masuk garasi", "", "garasi");
  // Paint the cover before importing the workshop and creating its private canvas.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (!travelRequestCurrent(ticket)) return;
      const current = useHud.getState();
      if (
        current.sheet ||
        current.principalPanel ||
        useGang.getState().inside !== gang ||
        ownVehicle()
      ) {
        cancelTravelRequest(ticket);
        return;
      }
      current.setSheet("home-garage");
    }),
  );
}
