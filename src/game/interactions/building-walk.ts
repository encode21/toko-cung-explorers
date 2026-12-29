import type { Vector3 } from "three";
import { useWorldEditor } from "@/game/editor/store";
import { ENTRY_RING_RADIUS } from "@/game/home/model";
import { useMobility } from "@/game/mobility/store";
import { localOnFoot } from "@/game/pets/on-foot";
import { usePetRide } from "@/game/pets/ride";
import { useControls } from "@/game/player/control-state";
import { resetTouchDrive } from "@/game/player/touch-drive";
import type { Vec3 } from "@/game/world/layout";
import { useChannels } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { gameUiBlocked, useGameUi } from "@/state/game-ui-store";
import { useHud } from "@/state/hud-store";

const markers = new Set<Vec3>();

export function registerBuildingMarker(position: Vec3) {
  markers.add(position);
  return () => {
    markers.delete(position);
  };
}

// Publish the first footfall immediately instead of waiting for the 150 ms HUD update.
export function touchedBuildingRing(p: { x: number; z: number }, previous: Vec3) {
  if (p.x === previous[0] && p.z === previous[2]) return false;
  const r = ENTRY_RING_RADIUS;
  for (const [x, , z] of markers) {
    if (Math.abs(p.x - x) >= r || Math.abs(p.z - z) >= r) continue;
    if (Math.hypot(p.x - x, p.z - z) < r && Math.hypot(previous[0] - x, previous[2] - z) >= r)
      return true;
  }
  return false;
}

function passageAvailable() {
  const game = useGame.getState();
  const hud = useHud.getState();
  const ui = useGameUi.getState();
  return (
    useChannels.getState().playing &&
    useControls.getState().playerReady &&
    useWorldEditor.getState().mode === "PLAYER" &&
    !game.pendingTeleport &&
    !game.sitting &&
    game.overlay === "none" &&
    !ui.traveling &&
    !ui.portrait &&
    !ui.panels &&
    !ui.storeIntro &&
    !ui.showroomIntro &&
    !hud.sheet &&
    !hud.principalPanel &&
    !useMobility.getState().flying &&
    !usePetRide.getState().look &&
    localOnFoot()
  );
}

export function canStartBuildingWalk() {
  return !gameUiBlocked() && useGame.getState().playerGrounded && passageAvailable();
}

type Passage = {
  target: Vec3;
  onArrive: () => unknown;
  canContinue: () => boolean;
  secondsLeft: number;
};
let active: Passage | null = null;

/** Walk on the current floor. The location owns any access check, ticket, or travel on arrival. */
export function startBuildingWalk(target: Vec3, onArrive: () => unknown, canContinue = () => true) {
  if (!canStartBuildingWalk() || !canContinue()) return;
  active = { target, onArrive, canContinue, secondsLeft: 3 };
  resetTouchDrive();
  useControls.getState().consumeJump();
  useGameUi.setState({ buildingWalk: true });
}

export function cancelBuildingWalk() {
  if (!active) return;
  active = null;
  useGameUi.setState({ buildingWalk: false });
}

export function buildingWalkSpeed(
  position: { x: number; z: number },
  delta: number,
  move: Vector3,
  onFoot: boolean,
) {
  const walk = active;
  if (!walk) return 0;
  if (!passageAvailable() || !walk.canContinue()) {
    cancelBuildingWalk();
    return 0;
  }
  walk.secondsLeft -= Math.max(0, delta);
  const dx = walk.target[0] - position.x;
  const dz = walk.target[2] - position.z;
  const distance = Math.hypot(dx, dz);
  if (onFoot && distance <= 0.18) {
    // Release the input lock first so the destination may open its confirmation or loader.
    cancelBuildingWalk();
    void walk.onArrive();
    return 0;
  }
  if (walk.secondsLeft <= 0) {
    cancelBuildingWalk();
    useGame.getState().setToast("Mundur sebentar, lalu dekati pintu lagi.");
    return 0;
  }
  if (!onFoot) return 0;
  move.set(dx, 0, dz);
  return Math.min(2.65, distance / Math.max(1 / 60, delta));
}
