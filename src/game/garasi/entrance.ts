import {
  beginTravelRequest,
  cancelTravelRequest,
  travelRequestCurrent,
  waitForTravelRender,
} from "@/ui/hud/travel-loader";
import { connectionId, useChannels } from "@/net/channel-store";
import { useHud } from "@/state/hud-store";
import { gameUiBlocked } from "@/state/game-ui-store";
import { useGame } from "@/state/game-store";
import { useGang } from "../gang/store";
import { mobilityAvailable, mobilityCommand, useMobility } from "../mobility/store";
import { bikeModel, seatedDriver, vehicleTransitioning } from "../vehicles/model";
import {
  ownVehicle,
  renderedVehicles,
  syncCarDriver,
  useVehicleBoarding,
} from "../vehicles/runtime";
import { leaveOnFoot } from "./garage-exit";
import { atGarageDoor, atGarageDriveIn, BAY_FRONT, type Bay } from "./home-bay";

let requestedUntil = 0;
let attemptedCar: string | undefined;

// F can arrive while the roller is still moving. The shutter consumes this intent only
// once it is clear and the player is still at their own entrance.
export function requestGarageEntry() {
  requestedUntil = performance.now() + 1400;
}

function stillAtGarage(gang: number) {
  const hud = useHud.getState();
  return (
    !hud.sheet &&
    !hud.principalPanel &&
    useGang.getState().inside === gang &&
    useGame.getState().overlay === "none" &&
    mobilityAvailable()
  );
}

export function checkGarageEntry(bay: Bay, gang: number, clear: boolean, occupied: boolean) {
  if (!clear) return;
  const car = ownVehicle();
  const mobility = useMobility.getState();
  if (car) {
    if (
      !car.personal ||
      !car.mine ||
      bikeModel(car.model) ||
      seatedDriver(car) !== connectionId ||
      vehicleTransitioning(car)
    )
      return;
    const pose = renderedVehicles.get(car.id);
    if (!pose || !atGarageDriveIn(bay, gang, pose)) {
      attemptedCar = undefined;
      return;
    }
    // A rejection must not start a new loading screen on every frame.
    if (attemptedCar === car.id || mobility.busy) return;
  } else {
    const manual = requestedUntil > performance.now();
    if ((occupied && !manual) || !atGarageDoor(bay, useGame.getState().playerPos, manual)) return;
  }
  if (
    gameUiBlocked() ||
    !stillAtGarage(gang) ||
    useVehicleBoarding.getState().vehicleId ||
    mobility.flying ||
    mobility.vehicleLeaving
  )
    return;
  requestedUntil = 0;
  attemptedCar = car?.id;
  const ticket = beginTravelRequest("Masuk garasi", "", "garasi");
  // Paint the cover before parking or importing the workshop and its private canvas.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => void enterGarage(ticket, bay, gang, car?.id)),
  );
}

async function enterGarage(ticket: number, bay: Bay, gang: number, carId?: string) {
  if (!travelRequestCurrent(ticket)) return;
  if (!stillAtGarage(gang) || ownVehicle()?.id !== carId) {
    cancelTravelRequest(ticket);
    return;
  }
  if (carId) {
    const channel = useChannels.getState().lease?.channel;
    const before = useMobility.getState().confirmedAt;
    await mobilityCommand("vehicle-park-home", { vehicleId: carId });
    // If the reply was lost, read the current vehicle list instead of parking twice.
    if (useMobility.getState().error && travelRequestCurrent(ticket)) await mobilityCommand("read");
    const state = useMobility.getState();
    if (
      !travelRequestCurrent(ticket) ||
      !stillAtGarage(gang) ||
      !channel ||
      useChannels.getState().lease?.channel !== channel ||
      !state.confirmedAt ||
      state.confirmedAt === before ||
      state.error ||
      !state.vehicles ||
      state.vehicles.some((v) => v.id === carId) ||
      ownVehicle()
    ) {
      cancelTravelRequest(ticket);
      return;
    }
    syncCarDriver(undefined);
    // Keep the public avatar just behind the white screen, in range of both exit options.
    useGame.getState().requestTeleport([bay.x + bay.sign * (BAY_FRONT - 0.9), 0.83, bay.z]);
  }
  // Includes the lazy room import. Only its rendered parking row can finish this ticket.
  waitForTravelRender(ticket, leaveOnFoot);
  useHud.getState().setSheet("home-garage");
  const unsubscribe = useHud.subscribe(({ sheet }) => {
    if (sheet === "home-garage") return;
    unsubscribe();
    cancelTravelRequest(ticket);
  });
}
