import type { World } from "@dimforge/rapier3d-compat";
import {
  intoBromo,
  intoMalang,
  onPakis,
  PAKIS_SIDE,
  pakisShift,
  shiftPhysics,
  translate,
} from "./pakis";

type Position = { x: number; z: number };
type Shift = (delta: Position) => void;
const listeners = new Set<Shift>();
// "open" once the Bromo landscape is complete and can replace the small junction patch.
export const junction = { ready: false, open: false };

export function onPakisShift(listener: Shift) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Only move cached poses on this stretch. Other players may still be in Jakarta.
export function shiftNearby(p: Position, delta: Position) {
  if (delta.x < 0 === p.x > 0 && onPakis(p, PAKIS_SIDE)) translate(p, delta);
}

export function crossPakis(world: World, pose: Position, passengerTarget?: Position) {
  const offset = passengerTarget
    ? onPakis(pose, PAKIS_SIDE) &&
      onPakis(passengerTarget, PAKIS_SIDE) &&
      pose.x < 0 !== passengerTarget.x < 0
      ? passengerTarget.x < 0
        ? intoBromo
        : intoMalang
      : undefined
    : pakisShift(pose, junction.ready);
  if (!offset || (offset === intoBromo && !junction.ready)) return;
  shiftPhysics(world, offset);
  for (const notify of listeners) notify(offset);
}

// Start while still in Malang. Release the junction on the way back to the fork.
export function nearPakis(x: number, z: number) {
  return x < -7400 ? z > 480 : x >= 6400 && x < 8600 && z >= 7000 && z <= 7950;
}
/** Driving on from the junction, as opposed to a toll or login that loads behind a screen. */
export function leavingPakis([x, , z]: readonly [number, number, number]) {
  return junction.ready && x < -7400 && Math.abs(z - 2180) < 500;
}
export function pakisOnly(x: number, z: number) {
  return x < -7400 && z > 1820 && z < 2540;
}
