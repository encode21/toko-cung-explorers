import { MathUtils, Quaternion, Vector3, type Object3D } from "three";
import { DT, riseTicks } from "../../../relay/arena-world.mjs";
import type { Mob } from "./store";

const { clamp, smoothstep } = MathUtils;

export function guardianScale(p: Pick<Mob, "boss" | "type">) {
  return p.boss ? [1, 1.29, 1.58, 1.53, 1.72][p.type]! : 0.86;
}

export const palmWidth = (species: number) => (species === 2 || species === 4 ? 1.36 : 1.04);
export const palmDelay = (side: number) => (side > 0 ? 0.15 : 0);

export function guardianRise(p: Pick<Mob, "boss" | "rise">, age: number) {
  if (!p.rise) return 1;
  const total = riseTicks(p.boss);
  if (p.rise === total) return 0;
  return Math.min(1, (total - p.rise + Math.min(age, 1 / 15) / DT) / total);
}

// Contact falls about a quarter of the way through each server swing.
export function dungeonStroke(t: number) {
  const cut = smoothstep(t, 0.09, 0.41);
  const weight = smoothstep(t, 0, 0.18) * (1 - smoothstep(t, 0.52, 1));
  return { t, cut, rest: 1 - weight, pitch: (cut * 0.42 - 0.14) * weight };
}

/** Redirect the authored stride without rotating the aim or stretching the avatar. */
export function dungeonStride(scene: Object3D) {
  const body = scene.getObjectByName("Body")!;
  const head = scene.getObjectByName("Head")!;
  const legs = ["Left", "Right"].map((side) => ({
    leg: scene.getObjectByName(side + "Leg")!,
    knee: scene.getObjectByName(side + "Knee")!,
    foot: scene.getObjectByName(side + "Foot")!,
  }));
  const joints = [head, ...legs.flatMap(({ leg, knee, foot }) => [leg, knee, foot])];
  const rest = joints.map(() => new Quaternion());
  const origin = new Vector3(),
    pivot = new Vector3(),
    hip = new Vector3(),
    ankle = new Vector3();
  const inverse = new Quaternion(),
    torso = new Quaternion(),
    sole = new Quaternion();
  const center = legs[0]!.leg.position.clone().lerp(legs[1]!.leg.position, 0.5);
  let applied = false;
  return {
    scene,
    // The mixer skips unchanged tracks. Never feed a corrected joint back into it.
    restore() {
      if (!applied) return;
      body.position.copy(origin);
      joints.forEach((joint, i) => joint.quaternion.copy(rest[i]!));
      applied = false;
    },
    apply(turn: Quaternion, travel: Vector3, crouch: number, plant: number, airborne = 0) {
      applied = true;
      origin.copy(body.position);
      joints.forEach((joint, i) => rest[i]!.copy(joint.quaternion));
      // The chibi rig parents both legs to Body. Turn around the hips, not the floor.
      inverse.copy(turn).invert();
      pivot.copy(center).applyQuaternion(body.quaternion).add(origin);
      body.position.sub(pivot);
      pivot.y -= crouch;
      body.position.add(pivot.applyQuaternion(inverse));
      torso.multiplyQuaternions(turn, body.quaternion);
      head.quaternion.premultiply(sole.identity().slerp(inverse, 0.68));
      const pace = Math.max(0.01, travel.length());
      const moving = smoothstep(pace, 0.35, 3);
      const side = (travel.x / pace) * moving;
      const forward = 1 + (travel.z / pace - 1) * moving;
      for (const { leg, knee, foot } of legs) {
        const a = -knee.position.y,
          b = -foot.position.y;
        sole.multiplyQuaternions(body.quaternion, leg.quaternion);
        ankle
          .copy(foot.position)
          .applyQuaternion(knee.quaternion)
          .add(knee.position)
          .applyQuaternion(sole);
        sole.multiply(knee.quaternion).multiply(foot.quaternion);
        // Keep the clip's lift and toe-off. Shorten the inside step to avoid crossing feet.
        const sign = Math.sign(leg.position.x);
        ankle.x += sign * (Math.max(-0.095, sign * ankle.z * side * 0.68) + 0.07 * Math.abs(plant));
        ankle.z = ankle.z * forward + sign * plant * 0.18;
        ankle.y += airborne * (sign > 0 ? 0.32 : 0.16);
        ankle.z += airborne * sign * 0.21;
        hip.copy(leg.position).applyQuaternion(body.quaternion);
        ankle.add(hip).add(origin);
        ankle.sub(hip.add(body.position).applyQuaternion(turn));
        // Solve the two segments in the plane of the new step, then restore the sole angle.
        const bend = Math.acos(clamp((ankle.lengthSq() - a * a - b * b) / (2 * a * b), -1, 1));
        const swing = -Math.atan2(ankle.z, Math.hypot(ankle.x, ankle.y));
        const thigh = swing - Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend));
        knee.rotation.set(bend, 0, 0);
        leg.rotation.set(thigh, 0, Math.atan2(ankle.x, -ankle.y), "ZXY");
        foot.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert().multiply(sole);
        leg.quaternion.premultiply(inverse.copy(torso).invert());
      }
    },
  };
}
