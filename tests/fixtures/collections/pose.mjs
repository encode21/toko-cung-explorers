import { Matrix4, Quaternion, Vector3 } from "three";

// Work only on a fresh SkeletonUtils.clone, before playing any clips. Keep
// the clone's original rotations separate from the shared inverse binds.
const neutral = new WeakMap();

export function outfitArms(scene, model) {
  const rig = scene.getObjectByName(model === "oguri" ? "Object_710" : "Object_7").skeleton;
  const bones = new Map(rig.bones.map((bone) => [bone.name.replace(/_0\d+$/, ""), bone]));
  return [1, -1].map((side) => {
    const hand = side > 0 ? "Left" : "Right";
    function get(m, f) {
      const key = model === "oguri" ? f + "_" + hand[0] : "mixamorig" + hand + m;
      const bone = bones.get(key);
      if (!bone) throw Error("Missing fitting joint " + key);
      return bone;
    }
    return {
      side,
      arm: get("Arm", "Arm"),
      elbow: get("ForeArm", "Elbow"),
      wrist: get("Hand", "Wrist"),
      index: get("HandIndex1", "Index_01"),
      middle: get("HandMiddle1", "Middle_01"),
      thumb: get("HandThumb1", "Thumb_01"),
      ring: get("HandRing1", "Ring_01"),
      pinky: get("HandPinky1", "Pinky_01"),
      thigh: get("UpLeg", "Thigh"),
      ankle: get("Foot", "Ankle"),
    };
  });
}

function turn(bone, rotation) {
  const parent = bone.parent.getWorldQuaternion(new Quaternion());
  const local = parent.clone().invert().multiply(rotation).multiply(parent);
  bone.quaternion.premultiply(local).normalize();
}

const point = (node) => node.getWorldPosition(new Vector3());
function aim(bone, child, target) {
  const axis = point(child).sub(point(bone)).normalize();
  turn(bone, new Quaternion().setFromUnitVectors(axis, target));
}

function palm(forward, across) {
  const x = forward.normalize();
  const y = across.cross(x).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
}

export function applyOutfitPose(scene, model, pose = "T") {
  if (!["T", "Down", "Elbow"].includes(pose)) throw Error("Unknown outfit pose " + pose);
  const arms = outfitArms(scene, model);
  const front = new Vector3(0, 0, 1);
  for (const { side, arm, elbow, wrist, middle, index, pinky, thumb, ring, thigh, ankle } of arms) {
    for (const joint of [arm, elbow, wrist, thumb, index, middle, ring, thigh, ankle]) {
      if (!neutral.has(joint)) neutral.set(joint, joint.quaternion.clone());
      joint.quaternion.copy(neutral.get(joint));
    }
    const lateral = new Vector3(side, 0, 0);
    aim(arm, elbow, lateral);
    aim(elbow, wrist, lateral);
    // Index towards the camera, pinky towards the back. Match the palm
    // plane without assuming either export's local axes or wrist roll.
    const hand = palm(point(middle).sub(point(wrist)), point(index).sub(point(pinky)));
    turn(wrist, palm(lateral, front.clone()).multiply(hand.invert()));
    // The body cage was sculpted with relaxed hands. Open each digit
    // at its knuckle while preserving palm roll and fingertip spacing.
    for (const [digit, angle] of [
      [thumb, 0.34],
      [index, 0.15],
      [middle, 0.1],
      [ring, 0.044],
    ])
      turn(digit, new Quaternion().setFromAxisAngle(front, side * angle));
    if (pose !== "T") turn(arm, new Quaternion().setFromAxisAngle(front, -side * 1.33));
    if (pose === "Elbow") aim(elbow, wrist, front);
    // Open the stance slightly, cancelling the rotation at the ankle to
    // preserve the original orientation of each sole.
    const step = new Quaternion().setFromAxisAngle(front, side * 0.065);
    turn(thigh, step);
    turn(ankle, step.invert());
  }
  scene.updateMatrixWorld(true);
  return arms;
}
