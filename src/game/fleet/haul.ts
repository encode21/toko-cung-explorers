export const HAUL_LEAD_MS = 1500;
export const idleHaul = { progress: 0, tension: 0, locked: false };

// The HUD drives the local arm and rope animation. It never grants a catch.
export const haulMotion = { progress: 0, holding: false };

export function pullNet(state: typeof idleHaul, held: boolean, seconds: number, cast: number) {
  const dt = Math.max(0, Math.min(seconds, 0.1));
  const resistance = 1.23 + (cast % 3) * 0.1;
  const tension = Math.max(0, Math.min(1, state.tension + (held ? resistance : -2.2) * dt));
  const locked = tension >= 1 || (state.locked && tension > 0.35);
  const gain = held && !locked ? dt : locked && held ? -dt * 0.24 : 0;
  return { tension, locked, progress: Math.min(1, Math.max(0, state.progress + gain)) };
}
