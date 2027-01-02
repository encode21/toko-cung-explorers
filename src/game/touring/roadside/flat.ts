import { playBurstSfx } from "@/game/audio/sfx";
import { useGame } from "@/state/game-store";
import type { RidePose, RideVehicle } from "@/game/vehicles/model";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { punctured, tyreName } from "./tyre-work";
import { rolledOver, type Hazard } from "./places";
import { useRoadside } from "./store";

/** Metres per second on a punctured tyre, about 30 km/h. */
const LIMP = 8.5;

/** A vehicle takes a few frames to cross a hazard, but hits it once. */
let crossed: Hazard | undefined;

/** Punctures the local vehicle when a tyre crosses a nail board or pothole. Returns what jolts it. */
export function rideHazard(
  v: RideVehicle,
  from: { x: number; z: number },
  p: RidePose,
  dt: number,
): Hazard["kind"] | undefined {
  const { flat, tyres } = useRoadside.getState();
  if (p.z < 892) return;
  if (flat === v.id) {
    const slow = Math.sign(p.speed) * Math.max(LIMP, Math.abs(p.speed) - 9 * dt);
    if (Math.abs(p.speed) > LIMP) p.speed = slow;
  }
  if (Math.abs(p.speed) < 4) return;
  const old = flat === v.id ? tyres : [];
  const found = new Set(old);
  let hazard: Hazard | undefined;
  for (const x of new Set(VEHICLE_DEFINITIONS[v.model].wheels.map(([x]) => x))) {
    const hit = rolledOver(from, p, p.yaw, [x]);
    if (!hit) continue;
    hazard = hit;
    punctured(v.model, x, hit.kind).forEach((i) => found.add(i));
  }
  const kind = hazard !== crossed ? hazard?.kind : undefined;
  crossed = hazard;
  // A pothole still jolts a tyre that is flat already.
  if (found.size === old.length) return kind === "lubang" ? kind : undefined;
  const next = [...found];
  useRoadside.setState({ flat: v.id, tyres: next, patch: null });
  playBurstSfx();
  useGame
    .getState()
    .setToast(
      `${next.length > 1 ? next.length + " ban" : tyreName(v.model, next[0]!)} bocor kena ${hazard!.kind}! Pelan-pelan ke tambal ban, atau berhenti untuk menambal sendiri.`,
    );
  return hazard!.kind;
}
