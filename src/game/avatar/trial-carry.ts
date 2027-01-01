import { AnimationClip, Quaternion, type Object3D } from "three";

const arm =
  /^(?:mixamorig(?:Left|Right)(?:Shoulder|Arm|ForeArm|Hand\w*)|(?:Shoulder|Arm|Elbow|Wrist|(?:Pinky|Ring|Middle|Index|Thumb)_\d+)_[LR])_0\d+\.quaternion$/;
const cache = new WeakMap<AnimationClip, AnimationClip>();

// The original HeldFish_* clips also contain the old jump's feet and torso.
// Share only the two-arm grip with the new takeoff, air and landing poses.
export function trialCarryJump(jump: AnimationClip, carryIdle: AnimationClip) {
  const cached = cache.get(jump);
  if (cached) return cached;
  const grip = new Map(carryIdle.tracks.filter((t) => arm.test(t.name)).map((t) => [t.name, t]));
  const clip = new AnimationClip(
    jump.name,
    jump.duration,
    jump.tracks.map((t) => grip.get(t.name) ?? t),
  );
  cache.set(jump, clip);
  return clip;
}

type RodPose = { upper: Object3D; joints: { node: Object3D; pose: Quaternion }[] };
const grips = new WeakMap<Object3D, RodPose>();

// Both GLBs have a different shoulder bind axis. Read the right-hand pose
// from this rig instead of applying the Explorer's local Euler angles.
export function bindTrialRod(scene: Object3D, carryIdle: AnimationClip) {
  const socket = scene.getObjectByName("RightHand");
  if (!socket) return;
  const joints: RodPose["joints"] = [];
  let upper: Object3D | undefined;
  for (const track of carryIdle.tracks) {
    if (!arm.test(track.name) || !/Right|_R_/.test(track.name)) continue;
    const node = scene.getObjectByName(track.name.split(".")[0]!);
    if (!node) continue;
    if (/^(?:mixamorigRightArm_|Arm_R_)/.test(node.name)) upper = node;
    joints.push({ node, pose: new Quaternion().fromArray(track.values) });
  }
  if (upper) grips.set(socket, { upper, joints });
}

export function applyTrialRod(socket: Object3D | undefined, save: (joint: Object3D) => void) {
  const grip = socket && grips.get(socket);
  if (!grip) return;
  for (const { node, pose } of grip.joints) {
    save(node);
    node.quaternion.copy(pose);
  }
  return grip.upper;
}
