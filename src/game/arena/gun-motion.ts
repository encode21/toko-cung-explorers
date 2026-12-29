import { MathUtils } from "three";
import { weapons } from "../../../relay/arena-world.mjs";

// Both the world model and the FPS hands follow the relay's reload clock.
export function reloadPose(kit: number, remaining: number) {
  const t = 1 - Math.max(0, remaining) / weapons[kit]!.reload;
  const ramp = (a: number, b: number) => MathUtils.smoothstep(t, a, b);
  return {
    raise: ramp(0, 0.2) - ramp(0.79, 1),
    grip: ramp(0.04, 0.24) - ramp(0.76, 0.98),
    drop: ramp(0.24, 0.49) - ramp(0.55, 0.76),
  };
}
