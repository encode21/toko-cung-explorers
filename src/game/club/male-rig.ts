import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { createDrinkCup } from "../avatar/drink-cup.ts";
import type { CompanionAppearance } from "./companion-appearance.ts";

export const MALE_URL = "/assets/characters/club-male.glb";
const skinSample = new T.Color("#f5ab9a");
const up = new T.Vector3(0, 1, 0);

// Blender's rest axes differ for every bone. Express a rotation relative to the
// unposed model in the parent's bind coordinates, preserving each bone's roll.
function joint(root: T.Object3D, name: string) {
  const bone = root.getObjectByName(name)!;
  const parentInverse = bone.parent!.getWorldQuaternion(new T.Quaternion()).invert();
  const bind = bone.getWorldQuaternion(new T.Quaternion());
  const delta = new T.Quaternion(),
    euler = new T.Euler();
  function pose(rotation: T.Quaternion) {
    bone.quaternion.copy(parentInverse).multiply(rotation).multiply(bind);
  }
  return {
    bone,
    pose,
    turn(x: number, y = 0, z = 0) {
      pose(delta.setFromEuler(euler.set(x, y, z)));
    },
  };
}

export function createMaleRig(source: T.Object3D) {
  const model = clone(source);
  const materials = new Map<string, T.MeshStandardMaterial>();
  const shapes: T.SkinnedMesh[] = [];
  const skeletons = new Set<T.Skeleton>();
  model.traverse((obj) => {
    if (!(obj instanceof T.SkinnedMesh)) return;
    const material = (obj.material as T.MeshStandardMaterial).clone();
    obj.material = material;
    material.userData["original"] = material.color.clone();
    material.emissiveMap = material.map;
    material.metalness = 0;
    materials.set(material.name, material);
    skeletons.add(obj.skeleton);
    if (obj.morphTargetDictionary) shapes.push(obj);
    obj.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.35);
  });
  const hips = joint(model, "Hips").bone,
    standY = hips.position.y;
  const spine = joint(model, "Spine"),
    head = joint(model, "Head");
  const limbs = (["Left", "Right"] as const).map((name, i) => ({
    side: i ? 1 : -1,
    arm: joint(model, name + "Arm"),
    elbow: joint(model, name + "Elbow"),
    wrist: joint(model, name + "Wrist"),
    thigh: joint(model, name + "Leg"),
    knee: joint(model, name + "Knee"),
    foot: joint(model, name + "Foot"),
  }));
  const glass = createDrinkCup(false);
  // Rest lip centre in metres, expressed in the head bone's local axes.
  const lips = head.bone.worldToLocal(new T.Vector3(0, 1.493, 0.11));
  const strawTip = new T.Vector3(),
    lipPoint = new T.Vector3();
  model.add(glass);
  const armQ = new T.Quaternion(),
    forearmQ = new T.Quaternion(),
    elbowQ = new T.Quaternion();
  const wristQ = new T.Quaternion(),
    angles = new T.Euler(),
    palm = new T.Vector3();
  let breadth = 0;
  function applyAppearance(look: CompanionAppearance) {
    for (const mesh of shapes) {
      const weights = mesh.morphTargetInfluences!;
      weights.fill(0);
      const index = mesh.morphTargetDictionary?.[look.build];
      if (index !== undefined) weights[index] = 1;
    }
    breadth =
      look.build === "heavy"
        ? 0.15
        : look.build === "muscular"
          ? 0.075
          : look.build === "slim"
            ? -0.065
            : 0;
    for (const [name, m] of materials) {
      const color = m.color.copy(m.userData["original"]);
      if (name === "Skin" && look.skin) {
        color.set(look.skin);
        color.setRGB(color.r / skinSample.r, color.g / skinSample.g, color.b / skinSample.b);
      }
      if (name === "Hair" && look.hair) color.set(look.hair);
      if (name === "Top" && look.top) color.set(look.top).multiplyScalar(1.65);
      m.emissive.copy(color).multiplyScalar(name === "Skin" || name === "Eyes" ? 0.48 : 0.23);
    }
  }

  // seatY is relative to the visual origin. A bar stool lets the feet hang.
  function animate(
    t: number,
    speed: number,
    seatY: number | null,
    seatHeight: number,
    sip: number,
  ) {
    const sitting = seatY !== null,
      low = sitting && seatHeight < 0.6;
    const gait = sitting ? 0 : Math.min(1, speed / 2);
    const phase = t * (speed > 5 ? 12 : 9);
    const stride = Math.sin(phase) * gait;
    hips.position.y = sitting ? seatY + 0.111 : standY + 0.034 * Math.abs(stride);
    spine.turn(0.012 * Math.sin(2 * t) + (sitting ? 0.045 : 0.01) + 0.045 * sip, -0.06 * stride);
    head.turn(
      (sitting ? -0.245 : -0.11) + (sitting ? 0.32 : 0.22) * sip,
      (sitting ? -0.1 : 0) + 0.043 * Math.sin(t * 1.3) + 0.075 * sip,
    );
    for (const { side, arm, elbow, wrist, thigh, knee, foot } of limbs) {
      const swing = side * stride;
      const lift = Math.max(0, side * Math.cos(phase)) * gait;
      const shin = sitting ? (low ? -0.29 : 0.14) : -0.44 * swing + 0.65 * lift;
      const leg = sitting
        ? low
          ? -Math.acos((seatHeight + 0.111 - 0.14 - 0.393 * Math.cos(shin)) / 0.354)
          : -1.46
        : -0.49 * swing;
      thigh.turn(leg, sitting ? 0.105 * side : 0);
      knee.turn(shin - leg);
      foot.turn(-shin + (sitting && !low ? 0.3 : 0.15 * lift));
      const k = side === 1 ? sip : 0;
      const upper = T.MathUtils.lerp(sitting ? -0.33 : 0.44 * swing, -0.65, k);
      const spread = T.MathUtils.lerp(0.2 + breadth + (sitting ? 0.04 : 0), 0.26, k);
      armQ.setFromEuler(angles.set(upper, 0, side * (-Math.PI / 2 + spread)));
      arm.pose(armQ);
      // Target the forearm in chest space. Its rest axis points 15° forward.
      const bend = T.MathUtils.lerp(sitting ? -1.13 : -0.2 + 0.43 * swing, -2.52, k);
      const inward = T.MathUtils.lerp(sitting ? -0.41 : -0.06, -0.67, k);
      forearmQ.setFromEuler(angles.set(bend, 0, side * (-Math.PI / 2 + inward)));
      forearmQ.multiply(wristQ.setFromAxisAngle(up, side * 0.255));
      elbow.pose(elbowQ.copy(armQ).invert().multiply(forearmQ));
      wrist.turn(0, -0.19 * side, side * (sitting ? -0.04 : 0.06));
    }
    glass.visible = sip > 0.01;
    if (glass.visible) {
      const hand = limbs[1]!.wrist.bone;
      // Convert a palm point back into model space without changing the player transform.
      hand.localToWorld(palm.set(0, 0.082, 0));
      model.worldToLocal(palm);
      glass.position.copy(palm);
      glass.position.x -= 0.047;
      glass.position.z += 0.024;
      glass.rotation.set(-0.06 * sip, -1.18 * sip, 0, "YXZ");
      glass.scale.setScalar(0.66 * Math.min(1, sip * 8));
      // At full lift the tip of the angled straw meets the lips, even while
      // the head turns slightly or the shoulder width changes.
      head.bone.localToWorld(lipPoint.copy(lips));
      model.worldToLocal(lipPoint);
      strawTip.set(-0.096, 0.269, -0.03).multiply(glass.scale).applyQuaternion(glass.quaternion);
      glass.position.lerp(lipPoint.sub(strawTip), T.MathUtils.smoothstep(sip, 0.68, 1));
    }
  }
  return {
    model,
    applyAppearance,
    animate,
    dispose() {
      skeletons.forEach((s) => s.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
