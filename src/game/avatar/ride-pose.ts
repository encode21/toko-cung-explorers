import { MathUtils, Quaternion, Vector3, type Object3D } from "three";
import type { VehicleSeatDefinition } from "../vehicles/definitions";
import type { CarBoardingPose } from "../vehicles/model";
import { createBoardingPose, handWeight } from "./boarding-pose.ts";

/** Fit the mixed pose to the seat and grips. Restore before the next mixer tick. */
export function createRidePose(scene: Object3D, scale = 1) {
  const explorer = !!scene.getObjectByName("RightElbow");
  const arms = ["Left", "Right"].map((side) => ({
    upper: scene.getObjectByName(side + (explorer ? "Arm" : "UpperArm"))!,
    lower: scene.getObjectByName(side + (explorer ? "Elbow" : "LowerArm"))!,
    hand: scene.getObjectByName(side + (explorer ? "Wrist" : "Hand"))!,
    saved: [new Quaternion(), new Quaternion()],
  }));
  const target = new Vector3(),
    origin = new Vector3(),
    end = new Vector3(),
    toward = new Vector3(),
    q = new Quaternion(),
    parent = new Quaternion();
  const back = scene.getObjectByName(explorer ? "Body" : "Spine");
  const hips = explorer ? back : scene.getObjectByName("Hips");
  const head = scene.getObjectByName("Head");
  const backRest = new Quaternion(),
    headRest = new Quaternion();
  const legs = ["Left", "Right"].map((side) => ({
    bone: scene.getObjectByName(side + (explorer ? "Leg" : "UpperLeg"))!,
    knee: scene.getObjectByName(side + (explorer ? "Knee" : "LowerLeg"))!,
    foot: scene.getObjectByName(side + "Foot")!,
    rest: new Quaternion(),
    kneeRest: new Quaternion(),
    footRest: new Quaternion(),
  }));
  const hasLegs = legs.every(({ bone, knee, foot }) => bone && knee && foot);
  function restoreLegs() {
    for (const { bone, rest, knee, kneeRest, foot, footRest } of legs) {
      bone.quaternion.copy(rest);
      knee.quaternion.copy(kneeRest);
      foot.quaternion.copy(footRest);
    }
  }
  const backPosition = new Vector3();
  let leaning = false;
  let seatedY: number | undefined;
  let applied = false;
  let boarding: ReturnType<typeof createBoardingPose> | undefined;
  return {
    restore() {
      if (!applied) return;
      for (const a of arms) {
        a.upper.quaternion.copy(a.saved[0]!);
        a.lower.quaternion.copy(a.saved[1]!);
      }
      // Car legs are fitted after the boarding pose, bike legs before it.
      if (seatedY !== undefined) {
        restoreLegs();
        hips!.position.y = seatedY;
        seatedY = undefined;
      }
      boarding?.restore();
      if (leaning && back) {
        restoreLegs();
        back.quaternion.copy(backRest);
        back.position.copy(backPosition);
        head?.quaternion.copy(headRest);
        leaning = false;
      }
      applied = false;
    },
    apply(seat: VehicleSeatDefinition, pose?: CarBoardingPose, driver = true) {
      if (applied || arms.some((a) => !a.upper || !a.lower || !a.hand)) return;
      // Lean from the hips before solving the wrists, keeping the gaze level.
      if (seat.lean && (!pose?.bikeGrips || pose.progress > 0.6) && back && hasLegs) {
        backRest.copy(back.quaternion);
        backPosition.copy(back.position);
        back.rotateX(seat.lean);
        q.copy(back.quaternion).invert().multiply(backRest);
        // Explorer's legs share the torso root. Hold the hip pivot in place.
        if (explorer) {
          origin
            .copy(legs[0]!.bone.position)
            .lerp(legs[1]!.bone.position, 0.5)
            .multiply(back.scale);
          back.position
            .add(end.copy(origin).applyQuaternion(backRest))
            .sub(origin.applyQuaternion(back.quaternion));
        }
        // Grip the tank with knees apart and tuck the boots back over the pegs.
        for (const { bone, rest, knee, kneeRest, foot, footRest } of legs) {
          rest.copy(bone.quaternion);
          kneeRest.copy(knee.quaternion);
          footRest.copy(foot.quaternion);
          const side = Math.sign(bone.position.x);
          bone.rotation.set(-1.1, 0, side * (explorer ? 0.84 : 0.64));
          knee.rotation.set(0.78, 0, side * 0.025);
          foot.rotateX(-0.58);
          knee.quaternion.premultiply(parent.copy(bone.quaternion).invert());
          if (explorer) bone.quaternion.premultiply(q);
        }
        if (head) {
          headRest.copy(head.quaternion);
          head.quaternion.premultiply(q);
        }
        leaning = true;
      }
      if (pose) {
        boarding ??= createBoardingPose(scene, explorer);
        boarding.apply(pose);
      }
      // Low seats have less room than the standard 45 cm seated leg drop.
      // Straighten toward the pedals as the hips cross the sill, reversing on exit.
      const drop = seat.cushion[1] - seat.foot[1];
      if (hips && hasLegs && drop < 0.44 && !leaning && !pose?.bikeGrips) {
        const sit = pose ? MathUtils.smoothstep(pose.progress, 0.38, 0.71) : 1;
        const bend = Math.sqrt(Math.min(1, (0.45 - drop) / 0.29)) * sit;
        seatedY = hips.position.y;
        // Keep space for the hips and boots even above a very shallow sports floor.
        hips.position.y += (Math.max(0, (explorer ? 0.17 : 0.125) - drop) * sit) / scale;
        for (const { bone, rest, knee, kneeRest, foot, footRest } of legs) {
          rest.copy(bone.quaternion);
          kneeRest.copy(knee.quaternion);
          footRest.copy(foot.quaternion);
          bone.rotateX((explorer ? -0.52 : -0.61) * bend);
          knee.rotateX(-0.59 * bend);
          foot.rotateX(0.63 * bend);
        }
      }
      for (const a of arms) {
        a.saved[0]!.copy(a.upper.quaternion);
        a.saved[1]!.copy(a.lower.quaternion);
        const sign = Math.sign(a.upper.position.x);
        const outer = sign === pose?.side;
        const door = pose && !pose.bikeGrips ? handWeight(pose, outer) : 0;
        const wheel = !pose
          ? Number(driver)
          : pose.driver
            ? pose.bikeGrips
              ? MathUtils.smoothstep(pose.progress, outer ? 0.16 : 0.29, outer ? 0.4 : 0.6)
              : MathUtils.smoothstep(pose.progress, outer ? 0.88 : 0.61, outer ? 1 : 0.81)
            : 0;
        const weight = Math.min(1, door + wheel);
        if (!weight) continue;
        const grip = seat.grips[sign < 0 ? 0 : 1];
        target.set(
          grip[0] - seat.cushion[0],
          grip[1] - seat.cushion[1] + 0.36,
          grip[2] - seat.cushion[2],
        );
        if (pose?.bikeGrips) target.fromArray(pose.bikeGrips[sign < 0 ? 0 : 1]);
        else if (pose && door) {
          origin.fromArray(pose.handle);
          target.lerp(origin, door / (door + wheel));
        }
        scene.localToWorld(target.multiplyScalar(1 / scale));
        // Blend the wrist target before solving so a tight elbow never
        // flips between two equally short quaternion paths during a reach.
        if (weight < 1) target.lerp(a.hand.getWorldPosition(end), 1 - weight);
        for (let i = 0; i < 6; i++)
          for (const joint of [a.lower, a.upper]) {
            joint.getWorldPosition(origin);
            a.hand.getWorldPosition(end);
            end.sub(origin).normalize();
            toward.copy(target).sub(origin).normalize();
            q.setFromUnitVectors(end, toward);
            joint.getWorldQuaternion(parent);
            q.multiply(parent);
            joint.parent!.getWorldQuaternion(parent).invert();
            joint.quaternion.copy(parent.multiply(q));
          }
      }
      applied = true;
    },
  };
}
