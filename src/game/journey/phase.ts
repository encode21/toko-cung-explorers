const key = (uid: string) => `world-journey-phase:${uid}`;

/** True when this account moved up since the last phase celebrated on this device. */
export function phaseRose(uid: string, phase: number) {
  try {
    const last = Number(localStorage.getItem(key(uid)));
    // First visit on this device: remember it, there is nothing to celebrate yet.
    if (!last) markPhase(uid, phase);
    return last > 0 && phase > last;
  } catch {
    return false;
  }
}

export function markPhase(uid: string, phase: number) {
  try {
    localStorage.setItem(key(uid), String(phase));
  } catch {
    // Blocked storage: phaseRose stays false as well.
  }
}
