import { Euler, MathUtils, Object3D, Quaternion, Vector3 } from "three";
import type { VehicleSeatDefinition } from "../vehicles/definitions";
import { motorcycleFit } from "../vehicles/motorcycle-fit";
import { trialScale } from "./trial-proportions";

const { lerp, clamp } = MathUtils;

// Both rigs face +Z, but their bones use different axes and units. Work in
// the rider's metre frame, with the origin 36 cm below the nominal seat.
export function createMotorcyclePose(scene: Object3D, id: "aether" | "oguri") {
  const oguri = id === "oguri";
  const nodes = new Map<string, Object3D>();
  scene.updateWorldMatrix(true, true);
  scene.traverse((node) =>
    nodes.set(node.name.replace(/^mixamorig/, "").replace(/_0\d+$/, ""), node),
  );
  const node = (name: string) => nodes.get(name)!;
  const joints: { bone: Object3D; saved: Quaternion }[] = [];
  const joint = (name: string) => {
    const bone = node(name);
    joints.push({ bone, saved: new Quaternion() });
    return { bone, bind: bone.getWorldQuaternion(new Quaternion()) };
  };
  type Joint = ReturnType<typeof joint>;
  const pelvis = joint(oguri ? "Hip" : "Hips"),
    hip = pelvis.bone;
  const waist = joint(oguri ? "Waist" : "Spine"),
    back = joint(oguri ? "Spine" : "Spine1"),
    chest = joint(oguri ? "Chest" : "Spine2"),
    neck = joint("Neck"),
    head = joint("Head");
  const cape = oguri ? null : joint("Mantle0");
  const limbs = ([1, -1] as const).map((sign) => {
    const side = sign > 0 ? "Left" : "Right",
      suffix = side[0]!;
    const thigh = joint(oguri ? "Thigh_" + suffix : side + "UpLeg");
    const knee = joint(oguri ? "Knee_" + suffix : side + "Leg");
    const ankle = joint(oguri ? "Ankle_" + suffix : side + "Foot");
    const shoulder = joint(oguri ? "Shoulder_" + suffix : side + "Shoulder");
    const arm = joint(oguri ? "Arm_" + suffix : side + "Arm");
    const elbow = joint(oguri ? "Elbow_" + suffix : side + "ForeArm");
    const grip = node((oguri ? "Hand_Attach_" : "AetherGrip") + suffix);
    // Drape Oguri's front panels over the thigh and let the hem hang
    // below the bend of the knee. Each side follows its own leg.
    const front = "Sp_Hi_MSkirt0_F" + suffix;
    const skirt = oguri
      ? {
          base: joint("Tp_Hi_MSkirtRoot0_F" + suffix + "_00"),
          inner: joint(front + "_00"),
          upper: joint(front + suffix + "_00"),
          knee: joint(front + suffix + "_01"),
          hem: joint(front + suffix + "_02"),
          side: joint("Sp_Hi_MSkirt0_" + suffix + "_00"),
        }
      : null;
    return {
      sign,
      thigh,
      knee,
      ankle,
      shoulder,
      arm,
      elbow,
      grip,
      skirt,
      clavicle: new Vector3(),
    };
  });
  const origin = new Vector3(),
    target = new Vector3(),
    pole = new Vector3();
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    axis = new Vector3(),
    bend = new Vector3(),
    mid = new Vector3(),
    temp = new Vector3();
  const frame = new Quaternion(),
    rotation = new Quaternion(),
    inverse = new Quaternion(),
    turned = new Quaternion(),
    angles = new Euler();
  function orient(
    { bone, bind }: Joint,
    pitch: number,
    yaw: number,
    roll: number,
    order: "ZXY" | "YXZ" = "ZXY",
  ) {
    bone.parent!.getWorldQuaternion(inverse).invert();
    rotation.setFromEuler(angles.set(pitch, yaw, roll, order));
    bone.quaternion.copy(inverse).multiply(frame).multiply(rotation).multiply(bind);
  }
  function point(joint: Object3D, from: Vector3, to: Vector3) {
    rotation.setFromUnitVectors(from.normalize(), to.normalize());
    joint.parent!.getWorldQuaternion(inverse);
    rotation.multiply(inverse);
    joint.quaternion.premultiply(rotation.premultiply(inverse.invert()));
  }
  // Analytic two-bone IK, keeping the knee outside the fairing and the
  // elbow below the grip line. Neither bone is rescaled.
  function reach(upper: Joint, lower: Joint, end: Object3D, weight = 1) {
    upper.bone.getWorldPosition(a);
    lower.bone.getWorldPosition(b);
    end.getWorldPosition(c);
    target
      .applyQuaternion(frame)
      .add(origin)
      .lerp(c, 1 - weight);
    pole.applyQuaternion(frame);
    const l = a.distanceTo(b),
      r = b.distanceTo(c);
    axis.subVectors(target, a);
    const d = clamp(axis.length(), Math.abs(l - r) + 0.00001, l + r - 0.00001);
    axis.normalize();
    const along = (l * l - r * r + d * d) / (2 * d);
    bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize();
    mid
      .copy(a)
      .addScaledVector(axis, along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, l * l - along * along)))
      .lerp(b, 1 - weight);
    point(upper.bone, b.sub(a), mid.sub(a));
    lower.bone.getWorldPosition(b);
    end.getWorldPosition(c);
    point(lower.bone, c.sub(b), target.sub(b));
  }
  let applied = false;
  const placementBefore = new Vector3();
  function restore(placement: Object3D) {
    if (!applied) return;
    for (const { bone, saved } of joints) bone.quaternion.copy(saved);
    for (const { shoulder, clavicle } of limbs) shoulder.bone.position.copy(clavicle);
    placement.position.copy(placementBefore);
    applied = false;
  }
  /** A closed car: soles on its own floor, which is far higher in a low sports car. */
  function sit(placement: Object3D, seat: VehicleSeatDefinition, driver: boolean, blend = 1) {
    if (applied || seat.bike || blend <= 0) return;
    placement.parent!.getWorldQuaternion(frame);
    placement.parent!.getWorldPosition(origin);
    placementBefore.copy(placement.position);
    for (const { bone, saved } of joints) saved.copy(bone.quaternion);
    for (const { shoulder, clavicle } of limbs) clavicle.copy(shoulder.bone.position);
    applied = true;
    const [cx, cy, cz] = seat.cushion,
      [fx, fy, fz] = seat.foot;
    // The legs stretch out further ahead when the seat is close to the floor.
    const low = clamp((0.44 - cy + fy) / 0.32, 0, 1);
    for (const { sign, thigh, knee, ankle, arm, elbow, grip } of limbs) {
      target.set(
        fx - cx + sign * 0.108,
        0.36 - cy + fy + (oguri ? 0.1324 : 0.0957) * scene.scale.x,
        fz - cz + 0.022 + 0.225 * low,
      );
      pole.set(sign * 0.16, 0.92, 1);
      reach(thigh, knee, ankle.bone, blend);
      turned.copy(ankle.bone.quaternion);
      orient(ankle, 0, sign * 0.035, 0);
      ankle.bone.quaternion.slerp(turned, 1 - blend);
      const [gx, gy, gz] = seat.grips[sign < 0 ? 0 : 1];
      if (driver) target.set(gx - cx, gy - cy + 0.36, gz - cz);
      else target.set(sign * 0.117, 0.59, 0.224);
      pole.set(sign * 0.45, -1, -0.75);
      reach(arm, elbow, grip, blend);
    }
  }
  function apply(placement: Object3D, seat: VehicleSeatDefinition, blend = 1) {
    if (applied || !seat.bike || blend <= 0) return;
    const { model, footDown: down, lift, steer } = seat.bike;
    const fit = motorcycleFit[model];
    const driver = seat.hold === undefined;
    const scale = scene.scale.x;
    const small = scale < trialScale(id) * 0.95;
    const sport = model === "cung-eclipse",
      trail = model === "sport-bike";
    const bank = seat.bank ?? 0;
    // Measure shoe clearance relative to the road, even on a banked hillside.
    const roll = bank - (seat.bike.roadRoll ?? 0);
    const [cx, cy, cz] = seat.cushion;
    const baseY = 0.36 - cy;
    const height = driver ? fit.seat[0] : cy - (model === "motorcycle" ? 0.033 : sport ? 0.022 : 0);
    const z = driver ? fit.seat[1] : cz;

    const hipShift = down * (sport ? (small ? 0.113 : 0.071) : small ? 0.155 : 0.091);
    const toe = small
      ? trail
        ? 0.96
        : 0.81
      : trail
        ? 0.83
        : sport
          ? 0.42
          : model === "motorcycle"
            ? 0.55
            : 0.12;
    const sole = oguri ? 0.1324 : 0.0957;
    const tipHeight = oguri
      ? Math.max(sole, 0.127 * Math.cos(toe) + 0.175 * Math.sin(toe))
      : Math.max(sole, 0.091 * Math.cos(toe) + 0.18 * Math.sin(toe));
    const supportX = trail ? 0.318 : sport ? 0.34 : 0.352;
    const groundY = baseY + (tipHeight * scale - lift - supportX * Math.sin(roll)) / Math.cos(roll);
    const hipY = height + baseY + (oguri ? (sport || trail ? 0.112 : 0.094) : 0.114) * scale;
    const hipZ =
      z -
      cz +
      (driver && sport ? 0.044 : 0) +
      (small && driver ? (sport ? 0.088 : trail ? 0.072 : 0.043) : 0) +
      (seat.hold ?? 0) * 0.072;
    const stance = hipZ + (trail || sport ? -0.012 : 0.019);
    const lean = driver
      ? fit.lean +
        (small ? 0.16 : 0.036) +
        Math.abs(steer) * (sport ? 0.24 : 0.12) -
        down * (sport ? 0.016 : 0.03)
      : (seat.lean ?? 0.09);
    const sway =
      bank * (seat.sway ?? 0) +
      hipShift * 2.45 -
      (driver ? steer * (sport ? 0.64 : trail ? 0.43 : 0.31) : 0);
    const twist = driver ? -steer * 0.98 : 0;

    placement.parent!.getWorldQuaternion(frame);
    placement.parent!.getWorldPosition(origin);
    placementBefore.copy(placement.position);
    for (const { bone, saved } of joints) saved.copy(bone.quaternion);
    for (const { shoulder, clavicle } of limbs) clavicle.copy(shoulder.bone.position);
    applied = true;
    // Move only the visible body. The multiplayer root, approach point,
    // passenger anchor and collision capsule never slide off the bike.
    orient(pelvis, lean * 0.54, twist * 0.1, -0.11 * down);
    placement.parent!.worldToLocal(hip.getWorldPosition(temp));
    placement.position.sub(temp);
    placement.position.x += hipShift;
    placement.position.y += hipY;
    placement.position.z += hipZ;
    if (down > 0) {
      const leg = limbs[0]!;
      leg.thigh.bone.getWorldPosition(a);
      leg.knee.bone.getWorldPosition(b);
      leg.ankle.bone.getWorldPosition(c);
      const length = a.distanceTo(b) + b.distanceTo(c);
      placement.parent!.worldToLocal(a);
      const extension = Math.sqrt(
        Math.max(0, length ** 2 - (supportX - a.x) ** 2 - (stance - a.z) ** 2),
      );
      // A high saddle requires sliding the left hip off the edge to reach
      // with the toe. Leave a small bend in the knee at full contact.
      placement.position.y -= Math.max(0.012 * down, down * (a.y - groundY - extension + 0.009));
    }
    orient(waist, lean * 0.84, twist * 0.45, sway * 0.55);
    orient(back, lean * 0.98, twist * 0.78, sway * 0.82);
    orient(chest, lean, twist, sway);
    orient(neck, lean * 0.58, twist * 0.6, sway * 0.48 - bank * 0.16);
    orient(head, lean * 0.12, twist * 0.15, -bank * 0.42);
    if (cape) orient(cape, lean * 0.4, twist, sway);

    for (const { sign, thigh, knee, ankle, shoulder, arm, elbow, grip, skirt } of limbs) {
      const plant = sign === 1 ? down : 0;
      const peg = driver ? fit.peg : seat.foot;
      const rearSet = driver && (sport || trail);
      const toeAngle = rearSet ? (sport ? 0.26 : 0.14) : 0;
      const bootX = driver ? peg[0] : 0.32;
      const flatFloor = model === "scooter" || model === "viar";
      const heel = rearSet ? 0.048 : flatFloor ? 0.026 : 0.065;
      const bootZ = peg[2] - cz - (driver ? heel : 0.11);
      const footY = baseY + peg[1] + sole * scale + Math.sin(toeAngle) * 0.05;
      target.set(
        lerp(sign * bootX, supportX, plant) + 0.09 * Math.sin(Math.PI * plant),
        lerp(footY, groundY, plant),
        lerp(bootZ, stance, plant),
      );
      pole.set(sign * (rearSet ? 0.48 : 0.53), 0.22, 1);
      reach(thigh, knee, ankle.bone);
      orient(ankle, lerp(toeAngle, toe, plant), sign * lerp(0.057, 0.2, plant), -roll * plant);
      if (skirt) {
        // The short step-through floor brings the knees higher than on
        // the trail bike. Use the actual bend after IK, including at stops.
        knee.bone.getWorldPosition(b);
        thigh.bone.getWorldPosition(a);
        axis.subVectors(b, a).normalize().applyQuaternion(inverse.copy(frame).invert());
        const slope = Math.asin(clamp(axis.y, -1, 1));
        const spread = sign * clamp(Math.abs(axis.x), 0.25, 0.68);
        const raised = MathUtils.smoothstep(slope, -0.43, 0.08);
        orient(
          skirt.base,
          lean * 0.54 - raised * 0.26,
          twist * 0.1 + sign * raised * 0.23,
          -0.11 * down,
        );
        orient(skirt.inner, -1.53 - slope * 0.75, 0, spread * 0.5);
        orient(
          skirt.upper,
          -1.6 - slope * 0.88 - raised * 0.18,
          sign * (0.12 + raised * 0.14),
          spread * 0.49,
          "YXZ",
        );
        orient(skirt.knee, -1.19 - slope * 0.86 - 0.11 * raised, sign * 0.09, spread * 0.74);
        orient(skirt.hem, lerp(-0.22, 0.04, plant), 0, -spread * 0.4);
        orient(skirt.side, lerp(-0.53, -0.05, plant), 0, spread * 0.89);
      }
      const [gx, gy, gz] = seat.grips[sign < 0 ? 0 : 1];
      if (driver) target.set(gx - cx, gy + baseY, gz - cz);
      else
        target
          .set(sign * 0.21, 0.57, 0.235)
          .lerp(temp.set(gx - cx, gy + baseY, gz - cz), seat.hold ?? 0);
      pole.set(sign * 0.5, -1, -0.64);
      if (driver) {
        // Reach first through the shoulder girdle instead of locking the elbow.
        const goal = temp.copy(target).applyQuaternion(frame).add(origin);
        shoulder.bone.getWorldPosition(a);
        arm.bone.getWorldPosition(b);
        elbow.bone.getWorldPosition(c);
        const reach = b.distanceTo(c) + c.distanceTo(grip.getWorldPosition(mid));
        const need = b.distanceTo(goal) - reach + 0.015;
        if (need > 0) {
          const ratio = clamp(need / (b.distanceTo(a) * 0.78), 0, 1);
          axis.subVectors(goal, a).normalize();
          bend.subVectors(b, a).normalize();
          point(shoulder.bone, bend, axis.lerp(bend, 1 - ratio * 0.87));
          // A small rider at full steering lock also draws the far shoulder
          // forward. Cap the glide, keeping the upper and lower arm rigid.
          arm.bone.getWorldPosition(b);
          const glide = clamp(b.distanceTo(goal) - reach + 0.005, 0, 0.042);
          if (glide > 0) {
            axis.subVectors(goal, b).setLength(glide);
            const parent = shoulder.bone.parent!;
            parent.worldToLocal(axis.add(shoulder.bone.getWorldPosition(a)));
            shoulder.bone.position.copy(axis);
          }
        }
      }
      reach(arm, elbow, grip);
    }
    if (blend < 1) {
      placement.position.lerp(placementBefore, 1 - blend);
      for (const { bone, saved } of joints) bone.quaternion.slerp(saved, 1 - blend);
      for (const { shoulder, clavicle } of limbs) shoulder.bone.position.lerp(clavicle, 1 - blend);
    }
  }
  return { restore, apply, sit };
}
