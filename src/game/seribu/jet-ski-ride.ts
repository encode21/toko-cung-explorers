import { create } from "zustand";
import { DECK_Y, SERIBU_SEA, inSeribu, seribuFloorY } from "./model.ts";
import { JET_SKIS, type SkiIndex, type ParkedSki } from "./jet-ski-docks.ts";
import { jetSkiClear, stepJetSki, type JetSkiPose } from "./jet-ski-motion.ts";

type Ride = { index: SkiIndex; pose: JetSkiPose; exiting: boolean; starting: boolean };
type SkiState = { ride: Ride | null; parked: ParkedSki | null };
// A rental belongs to the current outing. Other players can leave from the same pier.
export const useJetSki = create<SkiState>(() => ({ ride: null, parked: null }));
export const JET_SKI_PIER_Z = -61;
export function skiAt(index: SkiIndex, parked: ParkedSki | null) {
  return parked?.index === index ? parked : { ...JET_SKIS[index], index, yaw: Math.PI };
}
export function nearbyJetSki([x, y, z]: readonly [number, number, number]) {
  const { parked, ride } = useJetSki.getState();
  if (ride || !inSeribu(x, z)) return;
  for (const index of [0, 1] as const) {
    const ski = skiAt(index, parked);
    const onPier =
      parked?.index !== index &&
      Math.abs(y - DECK_Y - 0.83) < 0.65 &&
      Math.hypot(x - ski.x, z - JET_SKI_PIER_Z) < 1.85;
    const alongside =
      y >= SERIBU_SEA - 0.9 && y < SERIBU_SEA + 2.15 && Math.hypot(x - ski.x, z - ski.z) < 2.55;
    if (onPier || alongside) return ski;
  }
  return undefined;
}
export function boardJetSki(index: SkiIndex, position: readonly [number, number, number]) {
  const ski = nearbyJetSki(position);
  if (ski?.index !== index) return;
  const { x, z, yaw } = ski;
  useJetSki.setState({
    ride: { index, pose: { x, z, yaw, speed: 0, lean: 0 }, starting: true, exiting: false },
    parked: null,
  });
}
export function resetJetSki() {
  if (useJetSki.getState().ride || useJetSki.getState().parked)
    useJetSki.setState({ ride: null, parked: null });
}
export function requestSkiExit() {
  const { ride } = useJetSki.getState();
  if (ride) ride.exiting = true;
}

export function advanceJetSki(
  ride: Ride,
  throttle: number,
  steer: number,
  brake: boolean,
  dt: number,
) {
  const p = ride.pose;
  const other = JET_SKIS[ride.index === 0 ? 1 : 0];
  if (brake) {
    throttle = 0;
    p.speed = Math.sign(p.speed) * Math.max(0, Math.abs(p.speed) - dt * 11);
  }
  // The camera and wake read this same object without a React render for each frame.
  Object.assign(p, stepJetSki(p, throttle, steer, dt, other));
}

export function dismountJetSki(ride: Ride): [number, number, number] {
  const { x, z, yaw } = ride.pose;
  const dock = JET_SKIS[ride.index];
  if (Math.hypot(x - dock.x, z - dock.z) < 2.75) {
    resetJetSki();
    return [dock.x, DECK_Y + 0.86, JET_SKI_PIER_Z];
  }
  // Step off beside the hull, preferring deep water away from fixed obstacles.
  const other = JET_SKIS[ride.index === 0 ? 1 : 0];
  const point = (offset: number): [number, number, number] => [
    x + Math.cos(yaw) * offset,
    SERIBU_SEA - 0.1,
    z - Math.sin(yaw) * offset,
  ];
  const right = point(-1.38);
  const exit = jetSkiClear(right[0], right[2], other) ? right : point(1.38);
  // The capsule must also clear the sloping seabed when stepping off near the beach.
  exit[1] = Math.max(exit[1], seribuFloorY(exit[0], exit[2]) + 0.86);
  useJetSki.setState({ ride: null, parked: { index: ride.index, x, z, yaw } });
  return exit;
}

export function remoteJetSki(p?: {
  anim?: string | null | undefined;
  x: number;
  z: number;
}): SkiIndex | null {
  if (!p || !inSeribu(p.x, p.z)) return null;
  return p.anim === "JetSki:0" ? 0 : p.anim === "JetSki:1" ? 1 : null;
}
