import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from "three";
import { DT, riseTicks } from "../../../relay/arena-world.mjs";
import type { RoleMotion } from "./role-motion";
import type { Fighter, Mob } from "./store";
import { fitSwordHand, swordHand, shieldHand } from "./two-hands";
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

/** Camera yaw remains the aim sent to the relay. Free movement turns the model independently. */
export function dungeonFacing(
  previous: number,
  p: Pick<Fighter, "swing" | "face" | "parry" | "charge" | "yaw" | "vx" | "vz">,
  input?: { yaw: number; x: number; z: number; target: string },
) {
  const aim = input?.yaw ?? p.yaw;
  if (p.swing > 0) return p.face ?? aim;
  if (input?.target || p.parry > 0 || p.charge > 0) return aim;
  if (input)
    return Math.hypot(input.x, input.z) > 0.08 ? aim + Math.atan2(input.x, input.z) : previous;
  return Math.hypot(p.vx, p.vz) > 0.2 ? Math.atan2(p.vx, -p.vz) : previous;
}

/** Critically damped yaw, in radians. Retain momentum across the ±π seam after a cast. */
export function turnHero(turn: { yaw: number; speed: number }, target: number, dt: number) {
  const delta = target - turn.yaw;
  let arc = Math.atan2(Math.sin(delta), Math.cos(delta));
  if (Math.abs(arc) > 3.05 && arc * turn.speed < 0) arc -= Math.sign(arc) * 2 * Math.PI;
  const t = Math.min(dt, 0.05);
  const decay = Math.exp(-14 * t);
  const spring = 14 * arc - turn.speed;
  turn.yaw += arc - (arc + spring * t) * decay;
  turn.speed = (turn.speed + 14 * spring * t) * decay;
}

// Contact falls about a quarter of the way through each server swing.
export function dungeonStroke(t: number) {
  const cut = smoothstep(t, 0.09, 0.41);
  const weight = smoothstep(t, 0, 0.18) * (1 - smoothstep(t, 0.52, 1));
  return { t, cut, rest: 1 - weight, pitch: (cut * 0.42 - 0.14) * weight };
}

/** The hips lead the blade. Load the rear leg, plant at contact, then settle. */
export function swordStep(pose: string, t: number) {
  const side = pose === "cut2" ? 1 : -1;
  const overhead = pose !== "cut" && pose !== "cut2";
  const load = smoothstep(t, 0, 0.09) * (1 - smoothstep(t, 0.1, 0.26));
  const drive = smoothstep(t, 0.08, 0.32) * (1 - smoothstep(t, 0.44, 0.96));
  return {
    turn: side * (load * (overhead ? 0.55 : 0.94) - drive * (overhead ? 0.68 : 1.24)),
    lean: (overhead ? -0.31 : -0.11) * load + (overhead ? 0.51 : 0.27) * drive,
    roll: side * (drive - load) * (overhead ? 0.09 : 0.22),
    shift: (overhead ? 0.22 : 0.15) * drive - 0.1 * load,
    lift: (overhead ? 0.24 : 0.12) * load,
    bend: 0.075 * load + (overhead ? 0.23 : 0.14) * drive,
    plant: side * (0.28 * load + drive),
  };
}

/** Footwork for Flame Slash, Burning Trail and the linked phases of Caldera Nova. */
export function fighterStep(pose: string, t: number) {
  if (pose === "skill1") return swordStep("cut", t);
  const spin = pose === "whirl" || pose === "skill2";
  const rush = pose === "rush";
  const landing = pose === "skill3";
  if (!spin && !rush && !landing && pose !== "launch" && pose !== "skycut" && pose !== "plunge")
    return;
  // Sink through both knees on contact, then push back up more slowly.
  const load = Math.sin(Math.PI * t);
  const hit = smoothstep(t, 0, 0.19) * (1 - smoothstep(t, 0.24, 1));
  const twist = smoothstep(t, 0.04, 0.54) * (1 - smoothstep(t, 0.54, 1));
  return {
    turn: spin ? -0.83 * twist : pose === "skycut" ? 0.94 * load : -0.32 * load,
    lean: landing ? 0.56 * hit : rush ? 0.43 * load : 0.16 * load,
    roll: (spin ? 0.2 : rush ? -0.12 : 0.07) * load,
    shift: landing ? 0.14 * hit : rush ? 0.19 * load : 0,
    lift: spin ? 0.16 * load : 0,
    bend: landing ? 0.25 * hit : (rush || spin ? 0.13 : 0.04) * load,
    plant: landing ? -0.75 * hit : spin ? 0.68 * load : 0,
  };
}

// Caldera Nova stays airborne across three consecutive relay poses (11 + 7 + 6 ticks).
export function fighterFlip(pose: string, t: number) {
  const frame =
    pose === "launch"
      ? 11 * t
      : pose === "skycut"
        ? 11 + 7 * t
        : pose === "plunge"
          ? 18 + 6 * t
          : 0;
  return 2 * Math.PI * MathUtils.smootherstep(frame, 4, 22);
}

// Lead with the shoulder, extend the elbow through contact, then let the blade
// finish the arc. The second cut returns from the opposite hip.
export function dungeonSword(scene: Object3D) {
  const arm = scene.getObjectByName(swordHand + "Arm")!;
  const elbow = scene.getObjectByName(swordHand + "Elbow")!;
  const wrist = scene.getObjectByName(swordHand + "Wrist")!;
  const free = scene.getObjectByName(shieldHand + "Arm")!;
  const forearm = scene.getObjectByName(shieldHand + "Elbow")!;
  const axis = new Vector3();
  const tip = new Vector3();
  const { lerp } = MathUtils;
  const swing = new Quaternion();
  const leftSwing = new Quaternion();
  const target = new Quaternion();
  const angles = new Euler();
  const bones = [arm, elbow, wrist, free, forearm];
  const rotation = bones.map(() => new Quaternion());
  let started = false,
    time = 0;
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
    lowBlade = false,
    motion?: RoleMotion,
  ) {
    const { cut: down, rest } = dungeonStroke(t);
    time += dt;
    const idle = lowBlade
      ? rest * (1 - guard) * (1 - charge) * (1 - smoothstep(carry, 0, 0.12))
      : 0;
    const breath = Math.sin(time * 2.2) * idle;
    const heavy = pose.startsWith("heavy");
    // Charged cuts hit sooner in their animation than the three-tap finisher.
    const cut = heavy ? smoothstep(t, 0.025, 0.35) : overhead ? down : smoothstep(t, 0.065, 0.365);
    const weight = 1 - rest;
    const returnCut = pose === "cut2" || pose === "skycut";
    const sweep = returnCut && !dual ? 1 - cut : cut;
    const rising = pose === "launch";
    const high = pose === "vault" || pose === "plunge" ? 1 : charge * rest;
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
    function attach(held: Object3D, left: boolean) {
      if (readParachuteGrip(scene, left ? shieldHand : swordHand, body, held.position)) {
        const staff = motion && !offhand;
        if (lowBlade || staff) {
          // Rotate about the palm to clear the floor with the staff butt or blade tip.
          const height = tip.copy(held.position).applyQuaternion(body.quaternion).y;
          const limit = (0.035 - height) / (staff ? -0.62 - 0.075 : 1.56 - 0.075);
          axis.set(0, 1, 0).applyQuaternion(held.quaternion).applyQuaternion(body.quaternion);
          if (staff ? axis.y > limit : axis.y < limit) {
            tip.set(axis.x, 0, axis.z).setLength(Math.sqrt(1 - limit * limit));
            tip.y = limit;
            target.copy(body.quaternion).invert();
            axis.applyQuaternion(target);
            tip.applyQuaternion(target);
            held.quaternion.premultiply(target.setFromUnitVectors(axis, tip));
          }
        }
        held.position.addScaledVector(axis.set(0, 1, 0).applyQuaternion(held.quaternion), -0.075);
      }
    }
    if (motion) {
      for (const left of [false, true]) {
        const i = left ? 3 : 0;
        const [lift, yaw, spread, bend, tilt, heading] = left ? motion.left : motion.right;
        rotate(i, -lift, yaw, left ? spread : -spread);
        rotate(i + 1, -bend, 0, 0);
        if (!left) rotate(2, 0, 0, 0);
        const held = left ? offhand : blade;
        if (!held) continue;
        target.setFromEuler(angles.set(tilt, heading, 0, "YXZ"));
        held.quaternion.copy((left ? leftSwing : swing).slerp(target, blend));
        if (left && !dual) {
          readParachuteGrip(scene, shieldHand, body, held.position);
        } else {
          attach(held, left);
        }
        if (left) fitSwordHand(scene, held, dual ? 0.075 : 0, shieldHand);
      }
      fitSwordHand(scene, blade, 0.075);
      return;
    }
    if (pose === "fallen") {
      // The elbows relax first. Keep each weapon in its own hand as it settles on the floor.
      rotate(0, 0.15, 0, -0.85);
      rotate(1, -0.2, 0, -0.13);
      rotate(2, 0, 0, 0);
      rotate(3, 0.18, 0, 0.54);
      rotate(4, -0.24, 0, 0.16);
      readParachuteGrip(scene, swordHand, body, blade.position);
      target.setFromEuler(angles.set(0, -0.08, 1.77));
      blade.quaternion.slerp(target, blend);
      fitSwordHand(scene, blade, 0);
      if (offhand) {
        readParachuteGrip(scene, shieldHand, body, offhand.position);
        target.setFromEuler(angles.set(0, 0.12, dual ? -1.98 : -0.24));
        offhand.quaternion.slerp(target, blend);
        fitSwordHand(scene, offhand, 0, shieldHand);
      }
      return;
    }
    const lift = overhead
      ? lerp(2.16, 0.82, rising ? 1 - cut : cut)
      : 1.54 - sweep * 0.53 + reach * 0.28;
    const yaw = overhead ? 0.52 - cut * 1.1 : 0.92 - sweep * 1.5;
    // The chest already tips toward the floor on the rush and the landing.
    const finish =
      lowBlade && pose === "skill3" ? 0.32 : lowBlade && (heavy || pose === "cut3") ? 0.06 : -0.34;
    let elevation = 0.64 - sweep * (lowBlade ? 0.9 : 1.03);
    if (overhead) elevation = lerp(1.82, finish, rising ? 1 - cut : cut);
    if (lowBlade && pose === "rush") elevation = 0.15;
    const heading = overhead ? 0.36 - cut * 0.69 : 1.19 - sweep * 2.12;
    // Alternate the leading hand for daggers. Both strike on an overhead finish.
    function strike(held: Object3D, left: boolean) {
      const side = left ? 1 : -1;
      const i = left ? 3 : 0;
      const lead = !dual || overhead || left === returnCut;
      rotate(
        i,
        -angle(0.48 - carry, lead ? lift : 0.12, 2.13, 1.03) + 0.62 * idle - 0.014 * breath,
        side * angle(0.26, lead ? yaw : 0.53, 0.65, -0.92) + 0.4 * idle,
        side * angle(0.31, lead ? 0.26 - 0.31 * sweep : 0.71, 0.31, 0.08) - idle * 0.3,
      );
      rotate(
        i + 1,
        -angle(0.99, lead ? 0.52 - 0.43 * reach : 0.74, 0.88, 0.83) + 0.76 * idle,
        -side * 0.1 * (1 - idle),
        0.51 * idle,
      );
      target.setFromEuler(
        angles.set(
          Math.PI / 2 -
            angle(
              lowBlade ? -0.36 + carry * 0.35 - idle * 0.057 + 0.012 * breath : 0.58 - carry,
              lead ? elevation : 0.23,
              1.94,
              0.84,
            ),
          side * angle(0.89 + carry, lead ? heading : 1.44, 0.42, -1.17) + 0.12 * idle,
          0,
          "YXZ",
        ),
      );
      held.quaternion.copy((left ? leftSwing : swing).slerp(target, blend));
      attach(held, left);
    }
    rotate(2, angle(0, 0.32 * cut - 0.12, -0.18, 0), 0, angle(0, sweep * 0.45 - 0.22, 0, 0));
    strike(blade, false);
    if (dual && offhand) {
      strike(offhand, true);
    } else if (offhand) {
      rotate(
        3,
        -angle(0.56 - carry, 0.29, 0.68, 1.04),
        -guard * 0.52,
        angle(0.44, 0.77, 0.51, 0.04),
      );
      rotate(4, -angle(0.99, 0.85, 0.78, 0.87), 0, 0);
      readParachuteGrip(scene, shieldHand, body, offhand.position);
      offhand.rotation.set(-0.12, angle(0.68, 1.18, 0.85, 0), -0.1 * (1 - guard));
    } else {
      rotate(
        3,
        angle(0.14 + carry, -0.42 + 1.43 * sweep, -0.68, -0.78),
        0,
        angle(0.34, 0.69 + 0.54 * reach, 0.55, -0.35),
      );
      rotate(4, -angle(0.76, 0.59 - 0.37 * reach, 0.71, 1.12), 0, 0);
    }
    if (lowBlade) fitSwordHand(scene, blade, 0.075);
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
    apply(
      turn: Quaternion,
      travel: Vector3,
      crouch: number,
      plant: number,
      airborne = 0,
      step?: ReturnType<typeof swordStep>,
      tuck = 0,
      pivotSpeed = 0,
    ) {
      savePose();
      // The chibi rig parents both legs to Body. Turn around the hips, not the floor.
      inverse.copy(turn).invert();
      pivot.copy(center).applyQuaternion(body.quaternion).add(origin);
      body.position.sub(pivot);
      pivot.y -= crouch;
      if (step) {
        pivot.z += step.shift;
        pivot.x += step.plant * 0.075;
      }
      body.position.add(pivot.applyQuaternion(inverse));
      torso.multiplyQuaternions(turn, body.quaternion);
      head.quaternion.premultiply(sole.identity().slerp(inverse, 0.68));
      head.rotation.y += pivotSpeed * 0.023;
      head.rotation.x += tuck * 0.41;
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
        if (step && Math.sign(plant) === sign) {
          ankle.z += sign * plant * 0.14;
          ankle.y += step.lift;
        }
        ankle.y += airborne * (sign > 0 ? 0.32 : 0.16);
        ankle.y += tuck * 0.18;
        ankle.z += airborne * sign * 0.21 - tuck * 0.14;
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
