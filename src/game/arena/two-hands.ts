import { Quaternion, Vector3, type Object3D } from "three";
import { readParachuteGrip } from "../avatar/hand-grip";

const joint = new Vector3(),
  palm = new Vector3(),
  goal = new Vector3(),
  hilt = new Vector3(),
  spin = new Quaternion(),
  parent = new Quaternion();
// Chibi faces +Z. Its bones are named as seen from the front, so the hero's right is -X.
export const swordHand = "Left";
export const shieldHand = "Right";
const sides = [swordHand, shieldHand] as const;

/** Roll the closed glove around the hilt so its cuff always faces the wrist. */
export function fitSwordHand(
  scene: Object3D,
  blade: Object3D,
  grip: number,
  side: "Left" | "Right" = swordHand,
) {
  const left = side === shieldHand;
  const glove = blade.getObjectByName(left && grip < 0 ? "StaffHand" : "SwordHand");
  if (!glove) return;
  const wrist = scene.getObjectByName(side + "Wrist")!;
  const open = wrist.getObjectByName(side + "Wrist_skin");
  if (open) open.visible = false;
  // The forearm gives a stable roll even when the wrist is close to the hilt axis.
  blade.worldToLocal(wrist.parent!.getWorldPosition(joint));
  glove.position.y = grip;
  glove.scale.set(
    left ? -1 / blade.scale.x : 1 / blade.scale.x,
    1 / blade.scale.y,
    1 / blade.scale.z,
  );
  glove.rotation.y = Math.atan2(-joint.x, -joint.z);
  if (left) return;
  const free = blade.getObjectByName("FreeGlove");
  if (!free) return;
  const other = scene.getObjectByName(shieldHand + "Wrist")!;
  const skin = other.getObjectByName(shieldHand + "Wrist_skin");
  if (skin) skin.visible = false;
  other.updateWorldMatrix(true, false);
  free.matrix.copy(blade.matrixWorld).invert().multiply(other.matrixWorld);
  free.matrixWorldNeedsUpdate = true;
}

const bones = (scene: Object3D, side: "Left" | "Right") => [
  scene.getObjectByName(side + "Arm") ?? scene.getObjectByName(side + "UpperArm"),
  scene.getObjectByName(side + "Elbow") ?? scene.getObjectByName(side + "LowerArm"),
];

const hinge = new Vector3(),
  forearm = new Vector3();

/** Solve the two arm lengths towards a grip, with the elbow outside the rib cage. */
export function braceArm(scene: Object3D, side: "Left" | "Right", body: Object3D, target: Vector3) {
  const [arm, elbow] = bones(scene, side);
  if (!arm || !elbow || !arm.parent) return;
  if (!readParachuteGrip(scene, side, elbow, forearm)) return;
  const a = elbow.position.length(),
    b = forearm.length();
  body.localToWorld(goal.copy(target));
  arm.parent.worldToLocal(goal).sub(arm.position);
  const d = Math.max(Math.abs(a - b) + 0.001, Math.min(a + b, goal.length()));
  const along = (d * d + a * a - b * b) / (2 * d);
  goal.normalize();
  hinge.set(side === swordHand ? -0.64 : 0.64, -1, -0.72);
  hinge
    .addScaledVector(goal, -hinge.dot(goal))
    .setLength(Math.sqrt(Math.max(0, a * a - along * along)));
  hinge.addScaledVector(goal, along);
  arm.quaternion.setFromUnitVectors(
    joint.copy(elbow.position).normalize(),
    palm.copy(hinge).normalize(),
  );
  goal.multiplyScalar(d).sub(hinge).applyQuaternion(spin.copy(arm.quaternion).invert());
  elbow.quaternion.setFromUnitVectors(forearm.normalize(), goal.normalize());
}

/** Bend one arm until its palm reaches a point given in body space. */
export function reach(scene: Object3D, side: "Left" | "Right", body: Object3D, target: Vector3) {
  const [arm, elbow] = bones(scene, side);
  if (!arm || !elbow) return;
  // Always solve from the same bend so the elbow cannot drift between frames.
  arm.rotation.set(-0.9, 0, 0);
  elbow.rotation.set(-0.5, 0, 0);
  for (let n = 0; n < 4; n++)
    for (const bone of [elbow, arm]) {
      if (!readParachuteGrip(scene, side, body, palm)) return;
      body.localToWorld(palm);
      body.localToWorld(goal.copy(target));
      bone.getWorldPosition(joint);
      spin.setFromUnitVectors(palm.sub(joint).normalize(), goal.sub(joint).normalize());
      bone.parent!.getWorldQuaternion(parent);
      bone.quaternion.premultiply(parent).premultiply(spin).premultiply(parent.invert());
    }
}

/**
 * Close both hands around the hilt. `aim` points from the chest to the hands and
 * `held.quaternion` must already hold the blade direction.
 */
export function gripBlade(scene: Object3D, body: Object3D, held: Object3D, aim: Vector3) {
  const chest = hilt.set(0, 0, 0);
  for (const side of sides) {
    const arm = bones(scene, side)[0];
    if (!arm) return;
    chest.addScaledVector(body.worldToLocal(arm.getWorldPosition(joint)), 0.5);
  }
  chest.add(aim);
  const upper = new Vector3(0, 0.09, 0).applyQuaternion(held.quaternion);
  reach(scene, swordHand, body, chest.clone().add(upper));
  if (!readParachuteGrip(scene, swordHand, body, palm)) return;
  // The sword stays in the right palm. The left closes on the hilt just below it.
  held.position.copy(palm).sub(upper);
  reach(scene, shieldHand, body, upper.multiplyScalar(-0.11 / 0.09).add(held.position));
}

/** Display paired weapons on opposite sides of the chest. */
export function gripPair(
  scene: Object3D,
  body: Object3D,
  main: Object3D,
  left: Object3D,
  dual: boolean,
) {
  for (const side of sides) {
    const arm = bones(scene, side)[0];
    if (!arm) return;
    const right = side === swordHand;
    const held = right ? main : left;
    const sign = right ? -1 : 1;
    body.worldToLocal(arm.getWorldPosition(hilt));
    hilt.add(goal.set(sign * 0.064, dual ? -0.24 : -0.19, 0.265));
    reach(scene, side, body, hilt);
    readParachuteGrip(scene, side, body, held.position);
    if (dual) held.rotation.set(0.17, 0, -sign * 0.77);
    else if (right) held.rotation.set(0.16, 0, 0.37);
    else held.rotation.set(-0.08, 0.32, -0.08);
  }
}
