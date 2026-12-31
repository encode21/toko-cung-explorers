import { Matrix4, Object3D, Quaternion, Vector3, type AnimationClip } from "three";

/**
 * Provide the arena's metre-scale joints without renaming any animated bones.
 * Arena axes point down each limb. The authored shoulders, spine, cloth and braid
 * continue to follow the GLB mixer while the combat solver adjusts the limbs.
 */
export function createAetherCombat(scene: Object3D, clips: Map<string, AnimationClip>) {
  // Keep the source bone names intact for the clips and world sockets.
  // Oguri uses a left/right suffix, Aether uses the Mixamo prefix.
  const oguri = !!scene.getObjectByName("Hip_08");
  const bones = new Map<string, Object3D>();
  scene.traverse((o) => {
    if (oguri || o.name.startsWith("mixamorig") || o.name.startsWith("AetherGrip"))
      bones.set(o.name.replace(/^mixamorig/, "").replace(/_0\d+$/, ""), o);
  });
  const get = (key: string) => bones.get(key)!;
  const make = (parent: Object3D, name: string) => {
    const o = new Object3D();
    o.name = name;
    parent.add(o);
    return o;
  };
  const rig = make(scene, oguri ? "OguriCombat" : "AetherCombat");
  const body = make(rig, "Body");
  const hips = get(oguri ? "Hip" : "Hips");
  const savedHip = new Vector3();
  const spine = get("Spine"),
    neck = get("Neck");
  const savedSpine = new Quaternion(),
    savedNeck = new Quaternion();
  const worldToRig = new Matrix4(),
    hipSpace = new Matrix4(),
    parent = new Matrix4(),
    rotation = new Matrix4();
  const point = new Vector3(),
    end = new Vector3();
  const down = new Vector3(0, -1, 0);
  const transforms: { read(): void; write(): void; restore(): void }[] = [];
  scene.updateWorldMatrix(true, true);
  const unit = hips.parent!.getWorldScale(point).x / scene.getWorldScale(end).x;
  // B maps the mesh's bone axes into the corresponding arena joint's rest axes.
  // For the start of a chain, P includes the animated shoulder, neck or pelvis.
  function joint(
    bone: Object3D,
    name: string,
    tip?: Object3D,
    previous?: { node: Object3D; bind: Quaternion },
  ) {
    const node = make(previous?.node ?? body, name);
    const bind = bone.getWorldQuaternion(new Quaternion());
    if (tip) {
      const dir = tip.getWorldPosition(end).sub(bone.getWorldPosition(point)).normalize();
      bind.premultiply(new Quaternion().setFromUnitVectors(dir, down));
    }
    if (previous) node.position.y = -bone.position.length() * unit;
    const invBind = bind.clone().invert();
    const pre = new Quaternion(),
      inverse = new Quaternion(),
      saved = new Quaternion();
    const entry = {
      node,
      bind,
      read() {
        saved.copy(bone.quaternion);
        if (previous) pre.copy(previous.bind);
        else {
          bone.parent!.updateWorldMatrix(true, false);
          parent.multiplyMatrices(worldToRig, bone.parent!.matrixWorld);
          pre.setFromRotationMatrix(rotation.extractRotation(parent));
          node.position.copy(bone.position).applyMatrix4(parent).sub(body.position);
        }
        inverse.copy(pre).invert();
        node.quaternion.copy(pre).multiply(saved).multiply(invBind).normalize();
      },
      write() {
        bone.quaternion.copy(inverse).multiply(node.quaternion).multiply(bind).normalize();
      },
      restore() {
        bone.quaternion.copy(saved);
      },
    };
    transforms.push(entry);
    return entry;
  }

  joint(get("Head"), "Head");
  // The arena names sides as seen from the front, Mixamo uses the wearer's side.
  for (const [side, raw] of [
    ["Left", "Right"],
    ["Right", "Left"],
  ] as const) {
    const part = (suffix: string, oguriName: string) =>
      get(oguri ? oguriName + "_" + raw[0] : raw + suffix);
    const hand = part("Hand", "Wrist"),
      elbow = part("ForeArm", "Elbow"),
      shin = part("Leg", "Knee"),
      foot = part("Foot", "Ankle");
    const arm = joint(part("Arm", "Arm"), side + "Arm", elbow);
    const forearm = joint(elbow, side + "Elbow", hand, arm);
    const grip = get((oguri ? "Hand_Attach_" : "AetherGrip") + raw[0]);
    const wrist = joint(hand, side + "Wrist", grip, forearm);
    // readParachuteGrip uses a palm offset of (0, -0.04, 0.007) from Hand.
    make(wrist.node, side + "Hand").position.set(0, 0.04 - grip.position.length() * unit, -0.007);
    const thigh = joint(part("UpLeg", "Thigh"), side + "Leg", shin);
    const knee = joint(shin, side + "Knee", foot, thigh);
    joint(foot, side + "Foot", undefined, knee);
  }

  // Reuse the model's closed grip so idle and run both keep fingers on the weapon.
  const fingers = (clips.get("Run")?.tracks ?? []).flatMap((track) => {
    if (!/(?:Hand|^)(Thumb|Index|Middle|Ring|Pinky)_?\d.*\.quaternion$/.test(track.name)) return [];
    const bone = scene.getObjectByName(track.name.split(".")[0]!);
    return bone
      ? [{ bone, saved: new Quaternion(), closed: new Quaternion().fromArray(track.values) }]
      : [];
  });
  let applied = false;
  function restore() {
    if (!applied) return;
    hips.position.copy(savedHip);
    spine.quaternion.copy(savedSpine);
    neck.quaternion.copy(savedNeck);
    for (const entry of transforms) entry.restore();
    for (const f of fingers) f.bone.quaternion.copy(f.saved);
    applied = false;
  }
  function apply(pose: (rig: Object3D) => void, crouch = 0) {
    savedHip.copy(hips.position);
    savedSpine.copy(spine.quaternion);
    savedNeck.copy(neck.quaternion);
    // Lower the head into cover before reading the shoulder positions for weapon IK.
    if (crouch > 0) {
      spine.rotateX(0.61 * crouch);
      neck.rotateX(-0.36 * crouch);
    }
    applied = true;
    rig.updateWorldMatrix(true, false);
    worldToRig.copy(rig.matrixWorld).invert();
    // Oguri's pelvis has a tilted parent. Resolve its position in the arena
    // frame before pivoting the legs, then return to that exact parent space.
    hips.parent!.updateWorldMatrix(true, false);
    hipSpace.multiplyMatrices(worldToRig, hips.parent!.matrixWorld);
    body.position.copy(savedHip).applyMatrix4(hipSpace);
    for (const entry of transforms) entry.read();
    pose(rig);
    hips.position.copy(body.position).applyMatrix4(hipSpace.invert());
    for (const entry of transforms) entry.write();
    for (const f of fingers) {
      f.saved.copy(f.bone.quaternion);
      f.bone.quaternion.copy(f.closed);
    }
  }
  return { apply, restore };
}
