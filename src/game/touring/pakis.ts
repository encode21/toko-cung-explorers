import type { World } from "@dimforge/rapier3d-compat";

type Position = { x: number; z: number };
export const intoBromo = { x: -16945, z: -5104 };
export const intoMalang = { x: -intoBromo.x, z: -intoBromo.z };
export const toTourX = (x: number) => (x < 0 ? x - intoBromo.x : x);

/** Open land on both sides of the Pakis road where the two maps have the same ground. */
export const PAKIS_SIDE = 330;

const ease = (t: number) =>
  Math.max(0, Math.min(1, t)) ** 2 * (3 - 2 * Math.max(0, Math.min(1, t)));
/** Sideways fall of the Malang road where it meets the main road, which runs downhill to the toll. */
export const pakisBank = (x: number) => 0.05 * ease((toTourX(x) - 8400) / 35);
/** Extra half width of that road: both edges curve out into the main road. */
export const PAKIS_MOUTH = 8445.5;
export function pakisFlare(x: number) {
  const d = Math.max(0, Math.min(1, (x - PAKIS_MOUTH) / 9 + 1));
  return 9 * (1 - Math.sqrt(1 - d * d));
}
/** How much of the main road's ground follows the junction instead of the hillside. */
export function pakisGround(x: number, z: number) {
  const reach = 52 * ease((x + 8610) / 60),
    d = Math.abs(z - 2180) - 10;
  const along = d <= 0 ? 1 : reach ? 1 - ease(d / reach) : 0;
  return along * (1 - ease((x + 8480) / 50));
}

export function onPakis(p: Position, margin = 12) {
  const x = toTourX(p.x);
  return x >= 7410 && x <= 8450 && Math.abs(p.z - (p.x < 0 ? 2180 : 7284)) <= margin;
}

export function pakisShift(p: Position, ready: boolean) {
  if (!onPakis(p, PAKIS_SIDE)) return;
  if (p.x >= 7950 && ready) return intoBromo;
  if (p.x < 0 && toTourX(p.x) <= 7850) return intoMalang;
  return undefined;
}

// One conversion for incoming poses. Leave the packet in its sender's frame.
export function localPakisPose<T extends Position>(p: T, observer: Position) {
  if (observer.x < 0 === p.x < 0 || !onPakis(p, PAKIS_SIDE) || !onPakis(observer, PAKIS_SIDE))
    return p;
  const offset = observer.x < 0 ? intoBromo : intoMalang;
  return { ...p, x: p.x + offset.x, z: p.z + offset.z };
}

export function translate(p: Position, offset: Position) {
  p.x += offset.x;
  p.z += offset.z;
}

export function shiftPhysics(world: World, offset: Position) {
  world.forEachRigidBody((body) => {
    const current = body.translation();
    const next = body.isKinematic() ? body.nextTranslation() : null;
    translate(current, offset);
    body.setTranslation(current, false);
    if (next) {
      translate(next, offset);
      body.setNextKinematicTranslation(next);
    }
  });
  world.propagateModifiedBodyPositionsToColliders();
}

export function pakisApproach(p: Position, speed: number, ready: boolean) {
  if (ready || speed <= 0 || p.x < 7410 || !onPakis(p, PAKIS_SIDE)) return speed;
  return Math.min(speed, Math.sqrt(2 * 10 * Math.max(0, 7930 - p.x)));
}
