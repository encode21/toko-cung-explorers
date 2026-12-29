import { MathUtils, type Object3D } from "three";
import { LANES } from "./layout.ts";

export const BOWLERS = [
  { avatar: "npc-shopper-1", color: "#fc5083" },
  { avatar: "npc-agus", color: "#28bcf5" },
  { avatar: "npc-ilham", color: "#86e54e" },
];

// Leave room for the player before the action button appears on the blue mat.
export function approachLane(x: number, z: number) {
  return LANES.findIndex(({ play }) => Math.abs(x - play[0]) < 2.3 && Math.abs(z - play[2]) < 3.6);
}

const aims = [0.12, -0.47, 0.68, -0.15, 0.35];
const release = 2.6;
export const turnSeconds = 9;
export function bowlerTurn(time: number, lane: number, round: number) {
  const t = time - release;
  const aim = aims[(lane + round) % aims.length]!;
  const approach = MathUtils.smoothstep(t, -1.95, -0.12);
  const back = MathUtils.smoothstep(t, 3.6, 5.45);
  return {
    x: (aim + 0.35) * (approach - back),
    z: 5.9 - (approach - back) * 2.02,
    yaw: t > 3.25 && t < 5.5 ? 0 : Math.PI,
    holding: t < 0,
    shot: t >= 0 && t < 3.4 ? aim : null,
    swing: t,
  };
}

// Apply an underarm swing over the chibi walk cycle. The wrist carries the ball to release.
export function bowlingPose(scene: Object3D, t: number) {
  const ease = (a: number, b: number) => MathUtils.smoothstep(t, a, b);
  const arm = scene.getObjectByName("RightArm")!;
  const left = scene.getObjectByName("LeftArm")!;
  if (t < 1.1) {
    const wind = ease(-1.15, -0.43);
    const finish = ease(-0.42, 0.36);
    const settle = 1 - ease(0.5, 1.1);
    const bend = ease(-0.64, -0.02) * (1 - ease(0.25, 0.87));
    arm.rotation.set((-0.77 + 1.83 * wind - 3 * finish) * settle, 0, 0.39);
    scene.getObjectByName("RightElbow")!.rotation.x = -0.72 * (1 - wind);
    left.rotation.z = -0.16 - wind * settle * 1.16;
    if (bend > 0) {
      const body = scene.getObjectByName("Body")!;
      body.rotation.x = 0.24 * bend;
      body.position.y = -0.16 * bend;
      scene.getObjectByName("LeftLeg")!.rotation.x = -0.99 * bend;
      scene.getObjectByName("LeftKnee")!.rotation.x = 1.08 * bend;
      scene.getObjectByName("RightLeg")!.rotation.x = 0.46 * bend;
      scene.getObjectByName("RightKnee")!.rotation.x = 0.44 * bend;
    }
  } else if (t > 1.7 && t < 3.2) {
    const cheer = ease(1.7, 2.1) * (1 - ease(2.72, 3.2));
    arm.rotation.z = 0.12 + 2.3 * cheer;
    left.rotation.z = -arm.rotation.z;
  }
}
