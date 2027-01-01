import * as T from "three";
import { applyTrialRod } from "../avatar/trial-carry.ts";
import { readParachuteGrip } from "../avatar/hand-grip.ts";

// Layer a short reach on top of the carry clip for both character skeletons.
// Restore before the next mixer tick so input from the prior frame cannot accumulate.
export function createRodGrip() {
  const saved = new WeakMap<T.Object3D, T.Quaternion>();
  const active: T.Object3D[] = [];
  const origin = new T.Vector3(),
    direction = new T.Vector3(),
    goal = new T.Vector3();
  const world = new T.Quaternion(),
    rotate = new T.Quaternion();

  function restore() {
    for (const joint of active) joint.quaternion.copy(saved.get(joint)!);
    active.length = 0;
  }
  function save(joint: T.Object3D) {
    if (!saved.has(joint)) saved.set(joint, new T.Quaternion());
    saved.get(joint)!.copy(joint.quaternion);
    active.push(joint);
  }
  // Each rig names the player's right side differently in model space.
  // Preserve the animated torso and the free arm even at a full sprint.
  const upperAngle = new T.Euler();
  function carry(rig: T.Object3D, space: T.Object3D, hand: T.Object3D, spin: T.Object3D) {
    const trial = applyTrialRod(rig.getObjectByName("RightHand"), save);
    if (trial) {
      // Cancel the extra forward lean of a running takeoff. Preserve the
      // elbow and wrist grip while lifting the pole above the shoulder.
      if (!readParachuteGrip(rig, "Right", space, hand.position)) return false;
      space.worldToLocal(trial.getWorldPosition(origin));
      direction.subVectors(hand.position, origin);
      const lift = Math.atan2(-direction.y, direction.z) - 0.16;
      direction.set(1, 0, 0).applyQuaternion(space.getWorldQuaternion(world));
      direction.applyQuaternion(trial.parent!.getWorldQuaternion(world).invert());
      trial.quaternion.premultiply(rotate.setFromAxisAngle(direction, -lift));
      return placeRod(rig, space, hand, spin, trial, -1);
    }
    const elbow = rig.getObjectByName("RightElbow");
    const upper = rig.getObjectByName(elbow ? "RightArm" : "RightUpperArm");
    const forearm = elbow ?? rig.getObjectByName("RightLowerArm");
    const wrist = rig.getObjectByName(elbow ? "RightWrist" : "RightHand");
    if (!upper || !forearm || !wrist) return false;
    save(upper);
    save(forearm);
    save(wrist);
    upper.quaternion.setFromEuler(
      upperAngle.set(-0.89, elbow ? 0.27 : -0.05, elbow ? 0.25 : -0.1, "YXZ"),
    );
    forearm.rotation.set(-1.4, 0, 0);
    wrist.quaternion.identity();
    return placeRod(rig, space, hand, spin, upper, elbow ? 1 : -1);
  }
  function placeRod(
    rig: T.Object3D,
    space: T.Object3D,
    hand: T.Object3D,
    spin: T.Object3D,
    upper: T.Object3D,
    side: number,
  ) {
    if (!readParachuteGrip(rig, "Right", space, hand.position)) return false;
    // Rest the handle above the shoulder with the reel and float outside the backpack.
    upper.getWorldPosition(origin);
    space.worldToLocal(origin);
    const pitch = T.MathUtils.clamp(
      Math.atan2(origin.y + 0.07 - hand.position.y, hand.position.z - origin.z),
      0.12,
      0.39,
    );
    hand.rotation.set(pitch - Math.PI / 2, -0.14 * side, 0, "YXZ");
    spin.position.set(0.09 * side, 0.45, -0.07);
    spin.rotation.x = 0;
    spin.scale.x = side;
    return true;
  }
  function move(
    rig: T.Object3D,
    space: T.Object3D,
    side: "Left" | "Right",
    target: T.Vector3,
    palm: T.Vector3,
  ) {
    const forearm = rig.getObjectByName(side + "LowerArm") ?? rig.getObjectByName(side + "Elbow");
    const upper = rig.getObjectByName(side + "UpperArm") ?? rig.getObjectByName(side + "Arm");
    if (!forearm || !upper || !readParachuteGrip(rig, side, space, palm)) return;
    const joints = [forearm, upper];
    for (const joint of joints) save(joint);
    space.localToWorld(target);
    space.localToWorld(palm);
    for (let pass = 0; pass < 4; pass++)
      for (const joint of joints) {
        joint.getWorldPosition(origin);
        direction.copy(palm).sub(origin);
        goal.copy(target).sub(origin);
        rotate.setFromUnitVectors(direction.normalize(), goal.normalize());
        palm.sub(origin).applyQuaternion(rotate).add(origin);
        joint.getWorldQuaternion(world);
        rotate.multiply(world);
        joint.parent!.getWorldQuaternion(world).invert();
        joint.quaternion.copy(world.multiply(rotate));
      }
    space.worldToLocal(palm);
  }
  const left = new T.Vector3(),
    right = new T.Vector3(),
    point = new T.Vector3();
  function fish(
    rig: T.Object3D | undefined,
    g: T.Object3D,
    hand: T.Object3D,
    spin: T.Object3D,
    angle: number,
    winding: number,
  ) {
    if (!rig || !readParachuteGrip(rig, "Right", g, right)) right.set(-0.22, 0.94, 0.36);
    if (!rig || !readParachuteGrip(rig, "Left", g, left)) left.set(0.22, 0.94, 0.36);
    if (hand.visible && rig) {
      const side = right.x < left.x ? 1 : -1;
      const lift = (1.29 - angle) * 0.135;
      const centerX = (right.x + left.x) * 0.5;
      point.set(centerX - side * 0.074, right.y + lift, right.z * 0.82);
      move(rig, g, "Right", point, right);
      // The support hand follows the knob around the axis of the reel.
      const y = -0.13 + 0.078 * Math.cos(winding),
        z = 0.094 + 0.078 * Math.sin(winding);
      point.set(
        right.x + side * 0.15,
        right.y + y * Math.cos(angle) - z * Math.sin(angle),
        right.z + y * Math.sin(angle) + z * Math.cos(angle),
      );
      move(rig, g, "Left", point, left);
      spin.position.set(0.055 * side, -0.13, 0.094);
      spin.scale.x = side;
    }
    hand.position.copy(right);
    hand.rotation.set(angle, 0, 0);
    spin.rotation.x = winding;
  }
  return { left, right, carry, fish, restore };
}
