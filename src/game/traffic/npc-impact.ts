export const NPC_KNOCK_SECONDS = 2.6;
export const NPC_KNOCK_COOLDOWN = 3.2;
const GRAVITY = 9.8;

/** 0..1 throw strength from the push velocity a vehicle gives (≈8 m/s = full). */
export const npcKnockPower = (vx: number, vz: number) =>
  Math.min(1, Math.max(0.15, Math.hypot(vx, vz) / 8));

/** Seconds the body is airborne for a throw of `power`. */
export const npcAirTime = (power: number) => (2 * (1.25 + 1.4 * power)) / GRAVITY;

/**
 * Thrown along the hit direction: ballistic arc, a moment lying down, then
 * the NPC gets up and returns to its (unchanged) navigation point. Cosmetic body offset only.
 */
export function npcImpactPose(age: number, power = 0.3) {
  if (age < 0 || age >= NPC_KNOCK_SECONDS) return { lift: 0, lean: 0, slide: 0 };
  const vy = 1.25 + 1.4 * power;
  const air = npcAirTime(power);
  const flight = Math.min(1, age / air);
  const eased = 1 - (1 - flight) * (1 - flight);
  const recovery = Math.min(1, (NPC_KNOCK_SECONDS - age) / 0.6);
  const lean = -1.45 * Math.min(1, age / 0.3);
  return {
    lift: age < air ? vy * age - (GRAVITY / 2) * age * age : 0,
    lean: lean * recovery,
    slide: (0.7 + 2.6 * power) * eased * recovery,
  };
}
