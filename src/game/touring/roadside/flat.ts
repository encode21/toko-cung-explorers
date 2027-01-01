import { playBurstSfx } from "@/game/audio/sfx";
import { useGame } from "@/state/game-store";
import type { RidePose, RideVehicle } from "@/game/vehicles/model";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { rolledOver } from "./places";
import { useRoadside } from "./store";

/** Metres per second on a punctured tyre, about 30 km/h. */
const LIMP = 8.5;

/** Punctures the local vehicle when a tyre crosses a nail board or pothole. Returns the jolt. */
export function rideHazard(
  v: RideVehicle,
  from: { x: number; z: number },
  p: RidePose,
  dt: number,
) {
  const { flat } = useRoadside.getState();
  if (p.z < 892) return false;
  if (flat === v.id) {
    const slow = Math.sign(p.speed) * Math.max(LIMP, Math.abs(p.speed) - 9 * dt);
    if (Math.abs(p.speed) > LIMP) p.speed = slow;
    return false;
  }
  if (Math.abs(p.speed) < 4) return false;
  const tyres = [...new Set(VEHICLE_DEFINITIONS[v.model].wheels.map(([x]) => x))];
  const hit = rolledOver(from, p, p.yaw, tyres);
  if (!hit) return false;
  useRoadside.setState({ flat: v.id, patch: null });
  playBurstSfx();
  useGame
    .getState()
    .setToast(
      `Ban bocor kena ${hit.kind === "paku" ? "paku" : "lubang"}! Pelan-pelan ke tambal ban, atau berhenti untuk menambal sendiri.`,
    );
  return true;
}
