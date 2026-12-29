import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from "three";
import { DT, riseTicks } from "../../../relay/arena-world.mjs";
import type { Mob } from "./store";
import { readParachuteGrip } from "../avatar/hand-grip";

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

// Lead with the shoulder, extend the elbow through contact, then let the blade
// finish the arc. The second cut returns from the opposite hip.
export function dungeonSword(scene: Object3D) {
  const arm = scene.getObjectByName("RightArm")!;
  const elbow = scene.getObjectByName("RightElbow")!;
  const wrist = scene.getObjectByName("RightWrist")!;
  const free = scene.getObjectByName("LeftArm")!;
  const forearm = scene.getObjectByName("LeftElbow")!;
  const axis = new Vector3();
  const { lerp } = MathUtils;
  const swing = new Quaternion();
  const leftSwing = new Quaternion();
  const target = new Quaternion();
  const angles = new Euler();
  const bones = [arm, elbow, wrist, free, forearm];
  const rotation = bones.map(() => new Quaternion());
  let started = false;
  return function wield(
    body: Object3D,
    blade: Object3D,
    pose: string,
    t: number,
    overhead: boolean,
    guard: number,
    charge: number,
    carry: number,
    dt: number,
    offhand: Object3D | null = null,
    dual = false,
  ) {
    const { cut: down, rest } = dungeonStroke(t);
    const cut = overhead ? down : smoothstep(t, 0.065, 0.365);
    const weight = 1 - rest;
    const returnCut = pose === "cut2" || pose === "skycut";
    const sweep = returnCut && !dual ? 1 - cut : cut;
    const rising = pose === "launch";
    const high = pose === "vault" || pose === "plunge" ? 1 : charge * rest;
    // A mage points the free hand at the target. A healer lifts both.
    const calling = pose === "pray" ? -2.05 : pose === "chant" ? -1.42 : -0.68;
    const reach = Math.sin(cut * Math.PI);
    const blend = started ? 1 - Math.exp(-(pose === "fallen" ? 7 : 46) * dt) : 1;
    started = true;
    function angle(ready: number, strike: number, raised: number, block: number) {
      return lerp(lerp(lerp(ready, strike, weight), raised, high), block, guard);
    }
    function rotate(i: number, x: number, y: number, z: number) {
      target.setFromEuler(angles.set(x, y, z, "YXZ"));
      bones[i]!.quaternion.copy(rotation[i]!.slerp(target, blend));
    }
    if (pose === "fallen") {
      // The elbows relax first. Keep each weapon in its own hand as it settles on the floor.
      rotate(0, 0.15, 0, 0.85);
      rotate(1, -0.2, 0, 0.13);
      rotate(2, 0, 0, 0);
      rotate(3, 0.18, 0, -0.54);
      rotate(4, -0.24, 0, -0.16);
      readParachuteGrip(scene, "Right", body, blade.position);
      target.setFromEuler(angles.set(0, 0.14, -2.14));
      blade.quaternion.slerp(target, blend);
      if (offhand) {
        readParachuteGrip(scene, "Left", body, offhand.position);
        target.setFromEuler(angles.set(0, -0.12, dual ? 1.98 : 0.24));
        offhand.quaternion.slerp(target, blend);
      }
      return;
    }
    const lift = overhead
      ? lerp(2.16, 0.82, rising ? 1 - cut : cut)
      : 1.54 - sweep * 0.53 + reach * 0.28;
    const yaw = overhead ? 0.52 - cut * 1.1 : 0.92 - sweep * 1.5;
    const elevation = overhead ? lerp(1.82, -0.34, rising ? 1 - cut : cut) : 0.64 - sweep * 1.03;
    const heading = overhead ? 0.36 - cut * 0.69 : 1.19 - sweep * 2.12;
    // Alternate the leading hand for daggers. Both strike on an overhead finish.
    function strike(held: Object3D, left: boolean) {
      const side = left ? -1 : 1;
      const i = left ? 3 : 0;
      const lead = !dual || overhead || left === returnCut;
      rotate(
        i,
        -angle(0.48 - carry, lead ? lift : 0.12, 2.13, 1.03),
        side * angle(0.26, lead ? yaw : 0.53, 0.65, -0.92),
        side * angle(0.31, lead ? 0.26 - 0.31 * sweep : 0.71, 0.31, 0.08),
      );
      rotate(i + 1, -angle(0.99, lead ? 0.52 - 0.43 * reach : 0.74, 0.88, 0.83), -side * 0.1, 0);
      target.setFromEuler(
        angles.set(
          Math.PI / 2 - angle(0.58 - carry, lead ? elevation : 0.23, 1.94, 0.84),
          side * angle(0.89 + carry, lead ? heading : 1.44, 0.42, -1.17),
          0,
          "YXZ",
        ),
      );
      held.quaternion.copy((left ? leftSwing : swing).slerp(target, blend));
      if (readParachuteGrip(scene, left ? "Left" : "Right", body, held.position))
        held.position.addScaledVector(axis.set(0, 1, 0).applyQuaternion(held.quaternion), -0.075);
    }
    rotate(2, angle(0, 0.32 * cut - 0.12, -0.18, 0), 0, angle(0, 0.22 - sweep * 0.45, 0, 0));
    strike(blade, false);
    if (dual && offhand) {
      strike(offhand, true);
    } else if (offhand) {
      rotate(
        3,
        -angle(0.56 - carry, 0.29, 0.68, 1.04),
        guard * 0.52,
        -angle(0.44, 0.77, 0.51, 0.04),
      );
      rotate(4, -angle(0.99, 0.85, 0.78, 0.87), 0, 0);
      readParachuteGrip(scene, "Left", body, offhand.position);
      offhand.rotation.set(-0.12, angle(-0.68, -1.18, -0.85, 0), 0.1 * (1 - guard));
    } else {
      rotate(
        3,
        angle(0.14 + carry, -0.42 + 1.43 * sweep, calling, -0.78),
        0,
        -angle(0.34, 0.69 + 0.54 * reach, 0.55, -0.35),
      );
      rotate(4, -angle(0.76, 0.59 - 0.37 * reach, 0.71, 1.12), 0, 0);
    }
  };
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
  function savePose() {
    applied = true;
    origin.copy(body.position);
    joints.forEach((joint, i) => rest[i]!.copy(joint.quaternion));
  }
  return {
    scene,
    wield: dungeonSword(scene),
    // The mixer skips unchanged tracks. Never feed a corrected joint back into it.
    restore() {
      if (!applied) return;
      body.position.copy(origin);
      joints.forEach((joint, i) => joint.quaternion.copy(rest[i]!));
      applied = false;
    },
    fall(t: number) {
      savePose();
      const settle = smoothstep(t, 0.12, 0.69);
      head.rotation.y -= 0.56 * settle;
      for (const { leg, knee } of legs) {
        const sign = Math.sign(leg.position.x);
        const bend = (sign > 0 ? 0.46 : 0.24) * Math.sin(Math.PI * smoothstep(t, 0, 0.7));
        leg.rotation.x -= bend;
        knee.rotation.x += bend * 1.85;
        leg.rotation.z += sign * 0.18 * settle;
      }
    },
    apply(turn: Quaternion, travel: Vector3, crouch: number, plant: number, airborne = 0) {
      savePose();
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
