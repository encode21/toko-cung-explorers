import { Matrix4, SkinnedMesh, type Object3D, type Skeleton } from "three";
import type { ExplorerAppearance } from "../../identity/explorer.ts";
import type { LocalAvatar } from "../../state/local-avatar.ts";

type Look = Pick<ExplorerAppearance, "age" | "build">;

// Standing idle at 0.20 s, sole to highest point (Valeriy's crown and Oguri's
// ponytail). Keep the same skeleton height when the player changes hairstyles.
const adultScale = { aether: 1.8471 / 1.80596, oguri: 1.8471 / 1.652806, valeriy: 0.9 };

export function trialScale(id: LocalAvatar, look?: Look) {
  // Match the visual age ratio on the Explorer rig. The physics root stays at 1.
  const age = id !== "valeriy" && look?.age === "child" ? 0.75 / 0.88 : 1;
  return adultScale[id] * age;
}

const builds = {
  regular: { hips: 1, waist: 1, chest: 1, arm: 1, leg: 1 },
  slim: { hips: 0.9, waist: 0.8, chest: 0.88, arm: 0.85, leg: 0.87 },
  heavy: { hips: 1.22, waist: 1.4, chest: 1.17, arm: 1.17, leg: 1.17 },
  muscular: { hips: 1.06, waist: 0.99, chest: 1.22, arm: 1.3, leg: 1.13 },
};
type Shape = (typeof builds)["regular"];

// Change the cross-section of each joint's skin in bind space. Scaling the
// joint itself would shear its descendants when an elbow or knee bends.
function fitSkin(rig: Skeleton, base: Matrix4[], shape: Shape) {
  // These GLBs bind to two different units. Read each centre line directly
  // from its inverse bind so cloth, armour and trim follow the same surface.
  const center = (name: string) => {
    const i = rig.bones.findIndex((bone) => bone.name === name);
    return i < 0 ? 0 : base[i]!.clone().invert().elements[14]!;
  };
  const oguri = rig.bones.some((b) => b.name === "Hip_08");
  function torso(width: number, z: number) {
    const depth = 1 + (width - 1) * 0.9;
    return new Matrix4().makeScale(width, 1, depth).setPosition(0, 0, z * (1 - depth));
  }
  const pelvis = torso(shape.hips, center(oguri ? "Hip_08" : "mixamorigHips_01"));
  // The vest and the open jacket use different bones on Oguri. Keep them
  // on one contour through the closure and widen the shoulders separately.
  const waist = oguri
    ? torso(0.6 * shape.waist + 0.4 * shape.chest, center("Spine_0105"))
    : torso(shape.waist, center("mixamorigSpine_02"));
  const chest = oguri ? waist : torso(shape.chest, center("mixamorigSpine2_04"));
  const arm = new Matrix4().makeScale(shape.arm, 1, shape.arm);
  const roll = new Matrix4().makeScale(1, shape.arm, shape.arm);
  const leg = new Matrix4().makeScale(shape.leg, 1, shape.leg);
  return base.map((inverse, i) => {
    const name = rig.bones[i]!.name;
    if (/^(?:mixamorigHips_|Hip_|(?:Sp|Tp)_Hi_MSkirt)/.test(name))
      return inverse.clone().multiply(pelvis);
    if (/^(?:mixamorigSpine1?_|Waist_|Spine_|Sp_Ch_Jacket)/.test(name))
      return inverse.clone().multiply(waist);
    if (/^(?:mixamorigSpine2_|Chest_|Sp_Ch_|Mantle|Stole)/.test(name))
      return inverse.clone().multiply(chest);
    if (/^(?:mixamorig(?:Left|Right)(?:Arm|ForeArm)|(?:Arm|Elbow)_[LR])_0\d+$/.test(name))
      return inverse.clone().premultiply(arm);
    // Oguri's two sleeve twist chains use X as the long axis.
    if (/^(?:Shoulder|Arm)Roll_[LR]_0\d+$/.test(name)) return inverse.clone().premultiply(roll);
    if (/^(?:mixamorig(?:Left|Right)(?:UpLeg|Leg)|(?:Thigh|Knee)_[LR])_0\d+$/.test(name))
      return inverse.clone().premultiply(leg);
    return inverse;
  });
}

/** One instance per cloned character. Apply after mixing, before pose solvers. */
export function createTrialProportions(scene: Object3D, id: LocalAvatar) {
  const oguri = id === "oguri";
  const head = scene.getObjectByName(oguri ? "Head_0108" : "mixamorigHead_06");
  const headScale = head?.scale.clone();
  const anchors: { node: Object3D; x: number; span: number; key: "hips" | "chest" }[] = [];
  const skeletons = new Set<Skeleton>();
  scene.traverse((node) => {
    if (node instanceof SkinnedMesh) skeletons.add(node.skeleton);
    const x = node.position.x;
    if (/^(?:mixamorig(?:Left|Right)UpLeg|Thigh_[LR])_0\d+$/.test(node.name))
      anchors.push({ node, x, span: x, key: "hips" });
    if (/^(?:mixamorig(?:Left|Right)Shoulder|Shoulder_[LR])_0\d+$/.test(node.name)) {
      const arm = node.children.find((n) =>
        /^(?:mixamorig(?:Left|Right)Arm|Arm_[LR])_/.test(n.name),
      );
      const span = x + Math.sign(x) * (arm?.position.length() ?? 0);
      anchors.push({ node, x, span, key: "chest" });
    }
  });
  // SkeletonUtils clones can share the source inverse matrices. Replace only
  // this wearer's array and cache it across frames, never mutate shared data.
  const skins = Array.from(skeletons, (rig) => ({
    rig,
    base: rig.boneInverses,
    fitted: rig.boneInverses,
  }));
  // The crown and the ponytail have different distances to their head pivots.
  // Match the same standing height after enlarging the child's head.
  const childHead = oguri ? 1.2159 : 1.1773;
  let previous = builds.regular;
  let scale = adultScale[id];
  function restore() {
    if (head && headScale) head.scale.copy(headScale);
    for (const a of anchors) a.node.position.x = a.x;
    for (const s of skins) s.rig.boneInverses = s.base;
  }
  return {
    restore,
    apply(look: Look | undefined, _phase: string) {
      if (id === "valeriy") return;
      scale = trialScale(id, look);
      const shape = look && Object.hasOwn(builds, look.build) ? builds[look.build] : builds.regular;
      if (head && headScale)
        head.scale.copy(headScale).multiplyScalar(look?.age === "child" ? childHead : 1);
      for (const a of anchors) a.node.position.x = a.x + (shape[a.key] - 1) * a.span;
      for (const s of skins) {
        if (shape !== previous)
          s.fitted = shape === builds.regular ? s.base : fitSkin(s.rig, s.base, shape);
        s.rig.boneInverses = s.fitted;
      }
      previous = shape;
    },
    seatOffset(phase: string) {
      // The existing saddle uses the unscaled clip's pelvis contact height.
      if (id === "valeriy" || !/^(?:Sit(?:Drink|Eat.*)?|Ride.*)$/.test(phase)) return 0;
      return (1 - scale) * (oguri ? 0.434 : 0.398);
    },
  };
}
