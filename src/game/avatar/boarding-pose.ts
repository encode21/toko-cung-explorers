import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from "three";
import type { CarBoardingPose } from "../vehicles/model";

const { smoothstep, lerp } = MathUtils;
const pulse = (p: number, a: number, b: number, c: number, d: number) =>
  smoothstep(p, a, b) * (1 - smoothstep(p, c, d));

/** A reversible, server-clocked pose over the ordinary walk/seat mixer.
 * The moving vehicle anchor already carries the avatar across the sill. */
export function createBoardingPose(scene: Object3D, explorer: boolean) {
  const keys: { bone: Object3D; original: Quaternion }[] = [];
  const joint = (name: string) => {
    const bone = scene.getObjectByName(name);
    if (bone) keys.push({ bone, original: new Quaternion() });
    return bone;
  };
  const hips = joint(explorer ? "Body" : "Hips");
  const spine = explorer ? hips : joint("Spine");
  const chest = explorer ? undefined : joint("Chest");
  const head = joint("Head");
  const frame = scene.getObjectByName("VisualAge");
  const limbs = ["Left", "Right"].map((name) => {
    const thigh = joint(name + (explorer ? "Leg" : "UpperLeg"));
    return {
      // The explorer and legacy skeletons have opposite left/right naming.
      sign: Math.sign(thigh?.position.x ?? 0),
      thigh,
      knee: joint(name + (explorer ? "Knee" : "LowerLeg")),
      ankle: joint(name + "Foot"),
      upper: joint(name + (explorer ? "Arm" : "UpperArm")),
      lower: joint(name + (explorer ? "Elbow" : "LowerArm")),
    };
  });
  const saved = new Vector3(),
    offset = new Vector3(),
    hipPivot = new Vector3();
  const rotation = new Euler(),
    target = new Quaternion(),
    inverse = new Quaternion();
  let weight = 0;
  function turn(bone: Object3D | undefined, x: number, y = 0, z = 0, compensate = false) {
    if (!bone) return;
    target.setFromEuler(rotation.set(x, y, z, "YXZ"));
    if (compensate) target.premultiply(inverse);
    bone.quaternion.slerp(target, weight);
  }
  return {
    restore() {
      if (!weight) return;
      for (const { bone, original } of keys) bone.quaternion.copy(original);
      hips!.position.copy(saved);
      weight = 0;
    },
    apply({ progress: p, side, driver, open, bikeGrips, seat }: CarBoardingPose) {
      if (!hips || !spine || !head || weight) return;
      const bike = !!bikeGrips;
      weight = bike ? pulse(p, 0.06, 0.25, 0.74, 0.98) : pulse(p, 0, 0.1, 0.87, 1);
      if (!weight) return;
      for (const { bone, original } of keys) original.copy(bone.quaternion);
      saved.copy(hips.position);

      const sit = bike ? smoothstep(p, 0.24, 0.65) : smoothstep(p, 0.36, 0.74);
      const duck = bike ? pulse(p, 0.18, 0.4, 0.53, 0.72) : pulse(p, 0.29, 0.49, 0.54, 0.77);
      const reach = bike ? 0 : pulse(p, 0, 0.1, 0.17, 0.32);
      const pull = bike ? 0 : pulse(p, 0.56, 0.71, 0.81, 0.96);
      const steady = pulse(p, 0.18, 0.28, 0.38, 0.5);
      const pitch = bike
        ? 0.44 * duck + ((seat.lean ?? 0) - 0.18) * smoothstep(p, 0.4, 0.77)
        : 0.31 * reach + 0.65 * duck + 0.26 * pull - 0.18 * sit;
      const twist = side * (bike ? -0.2 * steady : 0.31 * pull - 0.12 * reach);
      const lean =
        side * (bike ? 0.27 * steady : 0.21 * reach + 0.31 * duck - 0.46 * pull - 0.22 * steady);
      if (explorer) {
        // Body pivots at the feet on this rig. Counter-translate its rotation
        // about the hips and keep both knees independent of the upper body.
        turn(spine, pitch, twist, lean);
        inverse.copy(target).invert();
        const hipY = limbs[0]!.thigh?.position.y ?? 0;
        hipPivot.set(0, hipY, 0).applyQuaternion(target);
        const seatedPitch = -0.18 * sit;
        offset.set(0, hipY * Math.cos(seatedPitch), hipY * Math.sin(seatedPitch)).sub(hipPivot);
        // Match the shipped Idle and RideDrive/Passenger root keys.
        offset.y += lerp(-0.033, -0.608, sit);
        if (frame) {
          // Blend the child/adult seat adjustment through the step as well.
          const size = frame.scale.y;
          const correction = (1 - size) * sit;
          offset.y += (correction * (hipY * Math.cos(0.18) - 0.608) - frame.position.y) / size;
          offset.z += ((driver ? correction * 0.55 : 0) - frame.position.z) / size;
        }
      } else {
        turn(spine, pitch + 0.18 * sit, twist, lean);
        turn(chest, -0.18 * sit);
        offset.set(0, lerp(0.72, 0.32, sit), 0);
      }
      // Sit on the outside edge of the cushion until the door comes in.
      offset.x += side * (explorer ? 0.25 : 0.13) * pull;
      offset.y -= 0.035 * duck + 0.015 * reach;
      hips.position.lerp(offset, weight);
      turn(head, 0.17 * reach - 0.19 * duck, side * (0.26 * pull - 0.22 * duck), -lean * 0.45);

      for (const { sign, thigh, knee, ankle, upper, lower } of limbs) {
        if (bike) {
          // Brace on the near leg while the far boot sweeps back over the saddle.
          // The support foot leaves the ground last and returns first on dismount.
          const planted = sign === side;
          const swing = planted ? 0 : pulse(p, 0.21, 0.43, 0.51, 0.71);
          const tuck = planted ? smoothstep(p, 0.55, 0.82) : smoothstep(p, 0.5, 0.76);
          const spread = planted ? 0.46 * pulse(p, 0.35, 0.57, 0.63, 0.8) : 1.71 * swing;
          turn(
            thigh,
            0.73 * swing - (seat.lean ? 1.1 : 1.55) * tuck,
            -sign * 0.24 * swing,
            sign * (0.08 + spread + (seat.lean ? 0.59 : 0.26) * tuck),
            explorer,
          );
          turn(knee, 0.12 + 0.75 * swing + (seat.lean ? 1.76 : 1.43) * tuck);
          turn(ankle, -0.33 * swing - (seat.lean ? 0.58 : 0) * tuck);
          turn(upper, -0.6 * duck - (driver ? 0.95 : 0.38) * sit, 0, sign * 0.2);
          turn(lower, -0.25 - 0.25 * sit);
          continue;
        }
        // Lead with the inside knee. The other foot clears the sill last
        // on entry and finds the pavement first when stepping out.
        const outer = sign === side;
        // Take a short step back with the opening panel, shifting weight
        // from one foot to the other instead of sliding the planted pair.
        const back = outer ? pulse(p, 0.03, 0.1, 0.12, 0.2) : pulse(p, 0.13, 0.2, 0.22, 0.3);
        const step = outer ? smoothstep(p, 0.4, 0.72) : smoothstep(p, 0.24, 0.54);
        const lift = outer ? pulse(p, 0.39, 0.55, 0.58, 0.72) : pulse(p, 0.24, 0.39, 0.42, 0.6);
        const bend = 0.13 * reach + 0.55 * lift + 0.3 * back;
        turn(
          thigh,
          -1.55 * step - bend - (explorer ? 0.18 * sit : 0),
          -side * 0.32 * lift,
          sign * (0.06 + 0.24 * lift + 0.18 * back),
          explorer,
        );
        turn(knee, 1.55 * step + 1.45 * bend + 0.34 * back);
        turn(ankle, -0.5 * bend - 0.22 * back);
        const brace = outer ? open : duck;
        turn(upper, -0.63 * brace - (driver ? 0.95 : 0.25) * sit, 0, sign * (0.16 + 0.4 * brace));
        turn(lower, -0.23 - 0.45 * brace - (driver ? 0.19 : 0.32) * sit);
      }
    },
  };
}

/** Blend between the outer handle, the door pull and the steering wheel. */
export function handWeight(pose: CarBoardingPose, outer: boolean) {
  const { progress: p, exiting } = pose;
  return outer ? pulse(p, exiting ? 0.08 : 0.13, 0.26, 0.83, 0.95) : pulse(p, 0, 0.09, 0.14, 0.25);
}
