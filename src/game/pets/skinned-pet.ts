import { BufferGeometry, Group, MathUtils, Quaternion, Vector3 } from "three";
import { createSkin, petLibrary, petLod, strideCorrection, type Template } from "./skinned-assets";
import type { CatPose } from "./cat-rig";
import { disposeParts, petHeart, Pieces } from "./pieces";
import { trickHold } from "./tricks";

type Species = "kirana" | "nila";
// Keep the feet at bind height and reuse the skin, UVs, normals and indices.
// Both juveniles have a rounder muzzle. Nila fills out at the chest and has
// shorter ears, while Kirana grows horns.
function grow(kind: Species, source: BufferGeometry, stage: number) {
  if (stage === 3) return source;
  const young = (3 - stage) / 3;
  const geometry = new BufferGeometry();
  geometry.setIndex(source.index);
  for (const [name, attr] of Object.entries(source.attributes)) geometry.setAttribute(name, attr);
  const p = source.getAttribute("position").clone();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const face = young * MathUtils.smoothstep(y, 0.52, 0.77) * MathUtils.smoothstep(z, -0.16, 0.12);
    const kitten = kind === "nila";
    const chest = kitten
      ? young *
        (1 - MathUtils.smoothstep(y, 0.43, 0.75)) *
        MathUtils.smoothstep(y, 0.07, 0.24) *
        MathUtils.smoothstep(z, -0.57, -0.29)
      : 0;
    const tip = kitten ? face * 0.3 * Math.max(0, y - 1.09) : young * 0.57 * Math.max(0, y - 1.15);
    p.setXYZ(
      i,
      x * (1 + 0.115 * face + 0.12 * chest),
      y - tip,
      z - 0.14 * face * Math.max(0, z - 0.5),
    );
  }
  geometry.setAttribute("position", p);
  return geometry;
}

const assets = {
  // The original GLBs include a red cord. Fetch the brooch-only revision on every LOD.
  kirana: petLibrary("kirana", (mesh, stage) => grow("kirana", mesh, stage), 2),
  nila: petLibrary("nila", (mesh, stage) => grow("nila", mesh, stage)),
};

const seatOffset = -0.171;

function instantiate(
  kind: Species,
  asset: Template,
  mounted: boolean,
  wearsCollar: boolean,
  body: Group,
) {
  const skin = createSkin(asset, 0.78, 1.5);
  const { model, actions, mixer } = skin;
  const lift = model.getObjectByName("Lift")!;
  const tail = model.getObjectByName("Tail0")!;
  const bindY = lift.position.z;
  const tailPose = tail.quaternion.clone();
  const head = model.getObjectByName("Head")!;
  const headPose = head.quaternion.clone();
  const adjust = strideCorrection(model);
  const facing = new Quaternion();
  const offset = new Vector3();
  const ornament = new Group();
  // Keep the original pendant. Rewards follow its joint at every LOD.
  if (wearsCollar) {
    const trim = new Pieces();
    for (const side of [-1, 1]) {
      trim.ball("#ffd076", [side * 0.081, 0.096, 0.025], [0.02, 0.02, 0.02]);
    }
    trim.attach(ornament, [0, 0, 0]);
    if (kind === "nila") {
      ornament.scale.setScalar(0.72);
      ornament.position.set(0, -0.026, -0.043);
    }
    model.getObjectByName("Charm")!.add(ornament);
  }
  let current = "",
    stride = 0,
    jump = 0,
    still = 0;
  function pose(dt: number, p: CatPose, scale: number) {
    const speed = p.speed / scale;
    const moving = speed > 0.06;
    still = moving || p.trick || p.happy < 2 ? 0 : still + dt;
    const trick = p.trick?.id;
    const hold = p.trick ? trickHold(p.trick.progress) : 0;
    const trickJump = trick === "jump";
    const rest = trick === "sit" ? p.sit * 0.68 : trick === "playDead" ? hold : 0;
    const flight = trick === "hover" ? "Fly Idle" : trick === "glide" ? "Fly Forward" : null;
    const airborne = mounted && p.jumping;
    // Physics owns mounted height. Start at take-off, hold the tucked pose
    // on longer drops, then play through the compression on touchdown.
    if (airborne) jump = Math.min(0.55, (jump === 0 || jump > 0.55 ? 0.26 : jump) + dt * 0.82);
    else if (jump > 0) {
      jump = Math.max(jump, 0.74) + dt * 1.65;
      if (jump >= 1) jump = 0;
    }
    const mode =
      jump || trickJump
        ? "Jump"
        : moving
          ? speed > (current === "Run" ? 1.55 : 1.85)
            ? "Run"
            : "Walk"
          : !mounted && p.happy < 2
            ? "Happy"
            : !mounted && !p.trick && p.sit > 0.9 && (p.idleSeconds ?? still) >= 6
              ? "Sleep"
              : "Idle";
    const first = !current;
    current = mode;
    const blend = first ? 1 : 1 - Math.exp(-dt * (mode === "Sleep" ? 4 : jump ? 28 : 14));
    const running = mode === "Run";
    let stepWeight = 0;
    const cadence = running
      ? Math.min(1.85 + speed * 0.25, 3.25)
      : Math.min(speed / 0.302, 1.26 + speed * 0.55);
    if (moving) stride = (stride + dt * cadence) % 1;
    for (const action of actions) {
      const { name, duration } = action.getClip();
      // Flight clips include lift. Fade into the clip from the grounded pose,
      // then return to it before the end of the trick.
      const target =
        rest && name === "Sleep"
          ? rest
          : name === flight
            ? hold
            : mode === name
              ? 1 - rest - (flight ? hold : 0)
              : 0;
      const weight = MathUtils.lerp(action.weight, target, blend);
      if (moving && mode === name && !jump && !trickJump) stepWeight = weight;
      action.setEffectiveWeight(weight < 0.0001 ? 0 : weight);
      if (name === "Walk" || name === "Run") action.time = stride * duration;
      else if (name === "Jump") action.time = (trickJump ? p.trick!.progress : jump) * duration;
      else if (name === "Happy") action.time = Math.min(p.happy, duration);
      else action.time = (action.time + dt) % duration;
    }
    // Three skips writes when the sampled key is unchanged. Undo our
    // offsets before sampling so a held jump cannot rotate the tail twice.
    if (mounted) tail.quaternion.copy(tailPose);
    if (kind === "nila") head.quaternion.copy(headPose);
    adjust.reset();
    mixer.update(0);
    if (kind === "nila") {
      headPose.copy(head.quaternion);
      if (trick === "look") head.rotateX(-0.43 * hold);
      if (trick === "search") head.rotateX(0.38 * hold);
    }
    facing.copy(lift.parent!.quaternion).multiply(lift.quaternion);
    adjust.apply(
      facing,
      stride,
      moving ? speed / cadence : 0,
      running ? 0 : stepWeight,
      running ? stepWeight : 0,
    );
    if (mounted) {
      if (jump) lift.position.z = Math.min(bindY, lift.position.z);
      tailPose.copy(tail.quaternion);
      tail.rotateX(-0.47);
      // Blender's Root rotates local Z to world Y. Keep the seat under the
      // rider at the same point on the animated back, independent of LOD.
      body.quaternion.copy(facing);
      body.position.set(0, 0, seatOffset).applyQuaternion(body.quaternion);
      body.position.add(offset.copy(lift.position).applyQuaternion(lift.parent!.quaternion));
    }
  }
  return {
    ...skin,
    pose,
    dispose() {
      skin.dispose();
      disposeParts(ornament);
    },
  };
}

export function skinnedPetRig(
  kind: Species,
  stage: number,
  wearsCollar: boolean,
  mounted: boolean,
  size: number,
) {
  const root = new Group(),
    pivot = new Group(),
    body = new Group();
  root.scale.setScalar(size);
  root.userData["jumpClip"] = true;
  root.userData["feline"] = kind === "nila";
  root.add(pivot, body);
  body.position.set(0, 0.308, seatOffset);
  const heart = petHeart(root, 1.52, 0.24);
  const lod = petLod(root, pivot, assets[kind], stage, (asset) =>
    instantiate(kind, asset, mounted, wearsCollar, body),
  );
  return {
    root,
    body,
    saddleHeight: 0.38,
    get ready() {
      return lod.ready;
    },
    animate(t: number, dt: number, pose: CatPose) {
      const model = lod.at(pose.distance ?? 0);
      if (!model) return;
      const dead = pose.trick?.id === "playDead" ? trickHold(pose.trick.progress) : 0;
      const angle = Math.PI * (2 * pose.roll + dead);
      model.pose(Math.min(0.1, dt), pose, root.scale.x);
      pivot.rotation.z = angle;
      const height =
        kind === "nila" && angle ? model.rollHeight(angle) : 0.66 * (1 - Math.cos(angle));
      pivot.position.set(0.66 * Math.sin(angle), height, 0);
      heart(t, pose.happy);
    },
    dispose() {
      lod.dispose();
      disposeParts(root);
    },
  };
}
