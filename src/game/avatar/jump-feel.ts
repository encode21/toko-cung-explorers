import { Vector3, type Object3D } from "three";
import type { RiderAction } from "./body-pose";
import { isJumpAnimation } from "./jump-clips.ts";

const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
const SINK = 0.08,
  RISE = 0.36;

/** Seated on the ground: back a little round, knees up, forearms resting on them. */
const SEATED = {
  curl: 0.3,
  twist: 0,
  bend: 0,
  nod: -0.22,
  look: 0,
  legs: [
    [2.4, 0.16, 1.77],
    [2.15, 0.22, 1.25],
  ],
  arms: [
    [1, 0.12, 0.45],
    [0.92, 0.16, 0.45],
  ],
  contact: 1,
} satisfies Omit<RiderAction, "weight" | "ground">;

/** Knees bend before a jump and take the weight after it, on top of every avatar's own clips. */
export function createJumpFeel() {
  let last: string | undefined;
  let held = 0,
    air = 0,
    landed = Infinity,
    seated = 0,
    depth = 0,
    striding = false;
  const at = new Vector3();
  return (
    name: string | undefined,
    speed: number,
    dt: number,
    scene: Object3D,
  ): RiderAction | undefined => {
    const airborne = name === "Jump" || name === "JumpFall";
    held = name === "JumpAnticipation" ? held + dt : 0;
    if (airborne) {
      air = last === "Jump" || last === "JumpFall" ? air + dt : dt;
      landed = Infinity;
    } else if (last === "Jump" || last === "JumpFall") {
      const standing = !name || name === "JumpLand" || ["Idle", "Walk", "Run"].includes(name);
      landed = standing ? 0 : Infinity;
      depth = Math.min(1, 0.35 + air * 0.8);
      striding = speed > 0.6;
    } else landed += dt;
    last = name;
    seated = name === "SitGround" ? Math.min(1, seated + dt / 0.45) : 0;
    if (seated)
      return { ...SEATED, weight: smooth(seated), ground: scene.getWorldPosition(at).y + 0.04 };
    let weight = smooth(held / 0.07) * 0.85;
    const windUp = weight > 0;
    if (!windUp && landed < SINK + RISE && (!name || !isJumpAnimation(name) || name === "JumpLand"))
      weight =
        depth *
        (striding ? 0.4 : 1) *
        (landed < SINK ? smooth(landed / SINK) : 1 - smooth((landed - SINK) / RISE));
    if (weight < 0.01) return;
    // Arms swing back to gather speed, and drop beside the knees to soften the landing.
    const arm: [number, number, number] = windUp ? [-0.75, 0.16, 0.35] : [0.3, 0.42, 0.4];
    return {
      curl: 0.38,
      twist: 0,
      bend: 0,
      nod: windUp ? -0.3 : -0.12,
      look: 0,
      legs: [
        [0.92, 0.12, 1.5],
        [0.92, 0.12, 1.5],
      ],
      arms: [arm, arm],
      weight,
      ground: scene.getWorldPosition(at).y,
      contact: 1,
      planted: !striding,
    };
  };
}
