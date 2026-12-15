export interface TimingTarget {
  greenAt: number;
  tolerance: number;
  expiresAt: number;
}

export function timingZone(target: TimingTarget, now: number) {
  const distance = Math.abs(now - target.greenAt);
  if (now > target.expiresAt) return "red";
  if (distance <= target.tolerance) return "green";
  return distance <= target.tolerance + 160 ? "yellow" : "red";
}
