import { eyeHeight, rayMap, smoked, weapons } from "../../../relay/arena-world.mjs";
import type { Match } from "./store";

/**
 * How much a finger slows down near an opponent, from 1 (not at all) to 0.45 (right on them).
 * It never moves the view by itself, and never reacts to someone behind a wall or smoke.
 */
export function aimFriction(m: Match, id: string, yaw: number, pitch: number) {
  const p = m.players.find((v) => v.id === id);
  if (!p || p.hp <= 0 || p.hold) return 1;
  const eye = { x: p.x, y: p.y + eyeHeight(p), z: p.z };
  let grip = 0;
  for (const v of m.players) {
    if (v.team !== 1 - p.team || v.hp <= 0) continue;
    const x = v.x - eye.x,
      y = v.y + 0.95 - 0.34 * v.crouch - eye.y,
      z = v.z - eye.z;
    const d = Math.max(0.5, Math.hypot(x, y, z));
    if (d > weapons[p.slot ? 4 : p.kit]!.range) continue;
    const turn = Math.atan2(x, -z) - yaw;
    const off = Math.hypot(
      Math.atan2(Math.sin(turn), Math.cos(turn)),
      Math.atan2(y, Math.hypot(x, z)) - pitch,
    );
    const near = 1 - off / (Math.atan(0.9 / d) + 0.035);
    if (
      near > grip &&
      rayMap(m.map, eye, { x: x / d, y: y / d, z: z / d }) >= d &&
      !smoked(m.smokes ?? [], eye, { x: v.x, y: eye.y + y, z: v.z })
    )
      grip = near;
  }
  return 1 - 0.55 * Math.min(1, grip * 1.6);
}
