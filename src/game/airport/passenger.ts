import type { AvatarAnimation } from "../avatar/avatar-source";

const waits = [0, 2.6, 1.4, 0.6];
const lanes = [3.25, 2.94, 3.51];

// Walk out from behind the divider, stay clear of the rope at 1.67 m and planters at 4.28 m.
export function passengerPose(side: -1 | 1, visit: number, seconds: number) {
  const trip = visit + (side > 0 ? 1 : 0);
  const wait = waits[trip % waits.length]!;
  const service = (side < 0 ? 4 : 6) + (visit % 3);
  const phone = trip % 2 === 0;
  const pause = phone ? 2.7 : 1.5;
  const lane = lanes[trip % lanes.length]!;
  const stop = phone ? 3161.7 : 3158.9;
  const approach = Math.min(4.5, seconds) + Math.max(0, seconds - 4.5 - wait);
  const atDesk = seconds - wait - 6.25;
  const returning = atDesk - service;
  const rest = returning - (3162.4 - stop) / 1.45;
  const back = Math.max(0, returning - Math.min(pause, Math.max(0, rest)));
  const progress = Math.max(0, Math.min(1, approach / 1.25, 6 - back));
  const x = 3155.15 + Math.min(5, Math.max(0, approach - 1.25)) * 1.45;
  const z = 4.86 + (lane - 4.86) * progress;
  let action: AvatarAnimation = "Walk";
  let staff: AvatarAnimation = "Idle";
  let yaw = side < 0 ? 0 : Math.PI;
  if (seconds >= 1.25) yaw = Math.PI / 2;
  if (seconds >= 4.5 && seconds < 4.5 + wait) action = "UsePhone";
  if (approach > 4.5 && atDesk < 0) staff = "Wave";
  if (atDesk >= 0 && returning < 0) {
    const t = atDesk / service;
    staff = t > 0.32 && t < 0.77 ? "Checkout" : "Talk";
    if (phone) action = t < 0.45 ? "UsePhone" : t < 0.8 ? "Talk" : "Idle";
    else action = t < 0.4 ? "Talk" : t < 0.76 ? "Idle" : "Wave";
  }
  if (returning >= 0) {
    yaw = back < 5 ? -Math.PI / 2 : side < 0 ? Math.PI : 0;
    if (rest >= 0 && rest < pause) {
      yaw = side < 0 ? Math.PI : 0;
      action = phone ? "Drink" : "UsePhone";
    }
  }
  if (back >= 6) action = "Idle";
  return {
    x: x - Math.min(5, back) * 1.45,
    z: side * z,
    yaw,
    action,
    staff,
    duration: 6.25 + wait + service + pause + 6.6 + (trip % 3) * 0.6,
  };
}
