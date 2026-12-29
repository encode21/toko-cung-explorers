import { Quaternion, Vector3, type Object3D } from "three";
import { readParachuteGrip } from "../avatar/hand-grip";

const joint = new Vector3(),
  palm = new Vector3(),
  goal = new Vector3(),
  hilt = new Vector3(),
  spin = new Quaternion(),
  parent = new Quaternion();
const sides = ["Right", "Left"] as const;
const bones = (scene: Object3D, side: "Left" | "Right") => [
  scene.getObjectByName(side + "Arm") ?? scene.getObjectByName(side + "UpperArm"),
  scene.getObjectByName(side + "Elbow") ?? scene.getObjectByName(side + "LowerArm"),
];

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
  reach(scene, "Right", body, chest.clone().add(upper));
  if (!readParachuteGrip(scene, "Right", body, palm)) return;
  // The sword stays in the right palm. The left closes on the hilt just below it.
  held.position.copy(palm).sub(upper);
  reach(scene, "Left", body, upper.multiplyScalar(-0.11 / 0.09).add(held.position));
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
    const right = side === "Right";
    const held = right ? main : left;
    const sign = right ? 1 : -1;
    body.worldToLocal(arm.getWorldPosition(hilt));
    hilt.add(goal.set(sign * 0.064, dual ? -0.24 : -0.19, 0.265));
    reach(scene, side, body, hilt);
    readParachuteGrip(scene, side, body, held.position);
    if (dual) held.rotation.set(0.17, 0, -sign * 0.77);
    else if (right) held.rotation.set(0.16, 0, -0.37);
    else held.rotation.set(-0.08, -0.32, 0.08);
  }
}
