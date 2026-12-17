import { MathUtils, Quaternion, Vector3, type Object3D } from "three";
import type { VehicleSeatDefinition } from "../vehicles/definitions";
import type { CarBoardingPose } from "../vehicles/model";
import { createBoardingPose, handWeight } from "./boarding-pose.ts";

/** Small arm IK layer over the mixer. Restoring first prevents accumulated joint drift. */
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
  let applied = false;
  let boarding: ReturnType<typeof createBoardingPose> | undefined;
  return {
    restore() {
      if (!applied) return;
      for (const a of arms) {
        a.upper.quaternion.copy(a.saved[0]!);
        a.lower.quaternion.copy(a.saved[1]!);
      }
      boarding?.restore();
      applied = false;
    },
    apply(seat: VehicleSeatDefinition, pose?: CarBoardingPose) {
      if (applied || arms.some((a) => !a.upper || !a.lower || !a.hand)) return;
      if (pose) {
        boarding ??= createBoardingPose(scene, explorer);
        boarding.apply(pose);
      }
      for (const a of arms) {
        a.saved[0]!.copy(a.upper.quaternion);
        a.saved[1]!.copy(a.lower.quaternion);
        const sign = Math.sign(a.upper.position.x);
        const outer = sign === pose?.side;
        const door = pose ? handWeight(pose, outer) : 0;
        const wheel = !pose
          ? 1
          : pose.driver
            ? MathUtils.smoothstep(pose.progress, outer ? 0.88 : 0.61, outer ? 1 : 0.81)
            : 0;
        const weight = Math.min(1, door + wheel);
        if (!weight) continue;
        const grip = seat.grips[sign < 0 ? 0 : 1];
        target.set(
          grip[0] - seat.cushion[0],
          grip[1] - seat.cushion[1] + 0.36,
          grip[2] - seat.cushion[2],
        );
        if (pose && door) {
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
