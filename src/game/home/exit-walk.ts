import type { Vector3 } from "three";
import { useControls } from "@/game/player/control-state";
import { resetTouchDrive } from "@/game/player/touch-drive";
import { useProlog } from "@/game/prolog/store";
import { useChannels } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { gameUiBlocked, useGameUi } from "@/state/game-ui-store";
import { useHud } from "@/state/hud-store";
import { useHomeDesign } from "./design-store";
import { canLeaveHome, HOME_ORIGIN, homeRoom, homeWorld } from "./model";
import { useHome } from "./store";

let secondsLeft = 0;

function exitAvailable() {
  const home = useHome.getState();
  const game = useGame.getState();
  const ui = useGameUi.getState();
  const hud = useHud.getState();
  return (
    home.inside &&
    !home.leaving &&
    canLeaveHome(useProlog.getState().data) &&
    !useHomeDesign.getState().editing &&
    useControls.getState().playerReady &&
    useChannels.getState().playing &&
    !game.pendingTeleport &&
    !game.sitting &&
    game.overlay === "none" &&
    !ui.portrait &&
    !ui.traveling &&
    !ui.panels &&
    !hud.sheet &&
    !hud.principalPanel
  );
}

export function startHomeExitWalk() {
  if (gameUiBlocked() || !exitAvailable() || !useGame.getState().playerGrounded) return;
  resetTouchDrive();
  useControls.getState().consumeJump();
  secondsLeft = 2.5;
  useGameUi.setState({ homeWalk: true });
}

export function cancelHomeExitWalk() {
  if (!secondsLeft) return;
  secondsLeft = 0;
  useGameUi.setState({ homeWalk: false });
}

/** Walk through the same threshold as manual movement. HomeExitDoor owns the trip. */
export function homeExitWalkSpeed(
  position: { x: number; z: number },
  delta: number,
  move: Vector3,
  onFoot: boolean,
) {
  if (!secondsLeft) return 0;
  if (!exitAvailable() || secondsLeft <= delta) {
    cancelHomeExitWalk();
    return 0;
  }
  secondsLeft -= delta;
  if (!onFoot) return 0;

  const room = homeRoom(useHomeDesign.getState().level);
  const [x, , z] = homeWorld(room.door);
  const dx = x - position.x;
  // From the side, clear the jamb before turning through the narrow opening.
  const targetZ = Math.abs(dx) > 0.15 ? z : HOME_ORIGIN[2] + room.d / 2 + 0.5;
  const dz = targetZ - position.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.05) return 0;
  move.set(dx, 0, dz);
  return Math.min(2.8, distance / Math.max(1 / 60, delta));
}
