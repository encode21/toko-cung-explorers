import {
  AnimationMixer,
  BufferGeometry,
  Group,
  MathUtils,
  Quaternion,
  SkinnedMesh,
  Sphere,
  Vector3,
  type Object3D,
} from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { CatPose } from "./cat-rig";
import { disposeParts, petHeart, Pieces } from "./pieces";
import { trickHold } from "./tricks";

type Species = "kirana" | "nila";
type Level = 0 | 1 | 2;
function detail(distance: number, previous?: Level): Level {
  // Separate the in/out thresholds so the chase camera can't thrash at a boundary.
  if (distance >= (previous === 2 ? 20 : 23)) return 2;
  if (distance >= (previous === 0 ? 10 : 8)) return 1;
  return 0;
}

function skins(model: Object3D) {
  const parts: SkinnedMesh[] = [];
  model.traverse((part) => {
    if (part instanceof SkinnedMesh) parts.push(part);
  });
  return parts;
}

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

function template(kind: Species, { scene, animations }: GLTF) {
  const parts = skins(scene);
  const ages = new Map<number, BufferGeometry[]>();
  return {
    scene,
    animations,
    parts,
    geometry(stage: number) {
      let meshes = ages.get(stage);
      if (!meshes) {
        meshes = parts.map((m) => grow(kind, m.geometry, stage));
        ages.set(stage, meshes);
      }
      return meshes;
    },
  };
}

type Template = ReturnType<typeof template>;
// A given LOD is shared across ages and players, never across skeletons.
function library(kind: Species) {
  const cache = new Map<Level, Template>();
  const loading = new Map<Level, Promise<Template>>();
  function load(level: Level) {
    let request = loading.get(level);
    if (!request) {
      request = new GLTFLoader()
        .loadAsync(`/assets/pets/${kind}/LOD${level}.glb`)
        .then((gltf) => template(kind, gltf))
        .then((asset) => {
          cache.set(level, asset);
          return asset;
        })
        .finally(() => loading.delete(level));
      loading.set(level, request);
    }
    return request;
  }
  return { cache, load };
}
const assets = { kirana: library("kirana"), nila: library("nila") };

// The baked feet travel 30.2/53.2 cm per walk/run cycle. At game speeds
// lengthen those steps across all three joints instead of overcranking the clip.
// The offsets and stance fractions below are the phases in the authored clips.
function strideCorrection(model: Object3D) {
  const axis = new Vector3(),
    inverse = new Quaternion();
  const legs = ["Fore", "Hind"].flatMap((end) =>
    ["L", "R"].map((side) => {
      const front = end === "Fore",
        left = side === "L";
      const joints = ["Arm", "Shin", "Paw"].map((name, i) => {
        const bone = model.getObjectByName(end + name + side)!;
        return { bone, original: bone.position.clone(), amount: [0.4, 0.33, 0.27][i]! };
      });
      return {
        joints,
        walk: (front ? 0 : 0.225) + (left ? 0 : 0.5),
        run: 1 - (front ? 0.418 : 0.921) - (left ? 0 : 0.059),
        orientation: new Quaternion(),
      };
    }),
  );
  let corrected = false;
  return {
    reset() {
      if (!corrected) return;
      corrected = false;
      for (const leg of legs)
        for (const { bone, original } of leg.joints) bone.position.copy(original);
    },
    apply(facing: Quaternion, stride: number, length: number, run: boolean, weight: number) {
      if (!weight) return;
      corrected = true;
      const stance = run ? 0.305 : 0.615;
      const extra = Math.min(length, 1.7) - (run ? 0.532 : 0.302);
      for (const leg of legs) {
        const phase = (stride + (run ? leg.run : leg.walk)) % 1;
        const sweep = stance / 2 - phase + MathUtils.smoothstep(phase, stance, 1);
        // Bound the extension on small pets catching up to a sprinting player.
        const reach = extra * sweep;
        const dz = MathUtils.clamp(reach, -0.104, 0.104);
        // Release the paw as it reaches extension instead of sliding on the floor.
        const dy = 0.019 * MathUtils.smoothstep(Math.abs(reach), 0.078, 0.17);
        const parent = leg.joints[0]!.bone.parent!;
        const q = leg.orientation.copy(facing).multiply(parent.quaternion);
        for (const { bone, original, amount } of leg.joints) {
          original.copy(bone.position);
          axis.set(0, dy, dz).applyQuaternion(inverse.copy(q).invert());
          bone.position.addScaledVector(axis, weight * amount);
          q.multiply(bone.quaternion);
        }
      }
    },
  };
}

// Rolling a cat about a fixed radius buries the ear tips and floats the paws.
// Cache the silhouette of the head, torso and tail independently in bind space.
// Only skin these contact points during a roll, never the full coat per frame.
const outlines = new WeakMap<BufferGeometry, number[]>();
function outline(geometry: BufferGeometry) {
  const known = outlines.get(geometry);
  if (known) return known;
  const p = geometry.getAttribute("position");
  const points = new Set<number>();
  for (let j = 0; j < 24; j++) {
    const angle = (j * Math.PI) / 12,
      dx = Math.cos(angle),
      dy = Math.sin(angle);
    const max = [-Infinity, -Infinity, -Infinity],
      indices: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const section = p.getZ(i) < -0.52 ? 0 : p.getY(i) > 0.62 ? 1 : 2;
      const d = dx * p.getX(i) + dy * p.getY(i);
      if (d > max[section]!) {
        max[section] = d;
        indices[section] = i;
      }
    }
    for (const index of indices) points.add(index);
  }
  const result = [...points];
  outlines.set(geometry, result);
  return result;
}

const seatOffset = -0.171;

function instantiate(
  kind: Species,
  asset: Template,
  mounted: boolean,
  accessory: number,
  body: Group,
) {
  const model = clone(asset.scene);
  const parts = skins(model);
  const mixer = new AnimationMixer(model);
  const lift = model.getObjectByName("Lift")!;
  const tail = model.getObjectByName("Tail0")!;
  const bindY = lift.position.z;
  const tailPose = tail.quaternion.clone();
  const head = model.getObjectByName("Head")!;
  const headPose = head.quaternion.clone();
  const adjust = strideCorrection(model);
  const facing = new Quaternion();
  const offset = new Vector3();
  const actions = asset.animations.map((clip) =>
    mixer.clipAction(clip).setEffectiveWeight(0).play(),
  );
  const ornament = new Group();
  // Keep the original pendant. Rewards follow its joint at every LOD.
  if (accessory > 1) {
    const trim = new Pieces();
    for (const side of [-1, 1]) {
      trim.ball("#ffd076", [side * 0.081, 0.096, 0.025], [0.02, 0.02, 0.02]);
      if (accessory === 3)
        trim.ball(
          "#e8433c",
          [side * 0.09, 0.15, 0.02],
          [0.028, 0.093, 0.015],
          [0, 0, -side * 0.55],
        );
    }
    trim.attach(ornament, [0, 0, 0]);
    if (kind === "nila") {
      ornament.scale.setScalar(0.72);
      ornament.position.set(0, -0.026, -0.043);
    }
    model.getObjectByName("Charm")!.add(ornament);
  }
  for (const part of parts) {
    part.raycast = () => {};
    part.receiveShadow = true;
    part.boundingSphere = new Sphere(new Vector3(0, 0.78, 0), 1.5);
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
    adjust.apply(facing, stride, moving ? speed / cadence : 0, running, stepWeight);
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
    model,
    pose,
    rollHeight(angle: number) {
      const coat = parts[0]!;
      const dx = Math.sin(angle),
        dy = Math.cos(angle);
      model.updateMatrixWorld(true);
      let lift = 0;
      for (const i of outline(coat.geometry)) {
        coat.getVertexPosition(i, offset);
        lift = Math.max(lift, -dx * offset.x - dy * offset.y);
      }
      return lift;
    },
    swap(next: Template, stage: number, level: Level) {
      const geometry = next.geometry(stage);
      parts.forEach((part, i) => {
        part.geometry = geometry[i]!;
        part.material = next.parts[i]!.material;
        part.castShadow = level !== 2;
        if (part.boundingBox) part.computeBoundingBox();
      });
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      model.removeFromParent();
      for (const skeleton of new Set(parts.map((mesh) => mesh.skeleton))) skeleton.dispose();
      disposeParts(ornament);
    },
  };
}

export function skinnedPetRig(
  kind: Species,
  stage: number,
  accessory: number,
  mounted: boolean,
  size: number,
) {
  const { cache, load } = assets[kind];
  const root = new Group(),
    pivot = new Group(),
    body = new Group();
  root.scale.setScalar(size);
  root.userData["jumpClip"] = true;
  root.userData["feline"] = kind === "nila";
  root.add(pivot, body);
  body.position.set(0, 0.308, seatOffset);
  const heart = petHeart(root, 1.52, 0.24);
  let model: ReturnType<typeof instantiate> | undefined;
  let shown: Level | undefined, desired: Level | undefined;
  let pending: Promise<void> | undefined;
  let retryAt = 0;

  function show(level: Level, asset: Template) {
    if (!model) {
      model = instantiate(kind, asset, mounted, accessory, body);
      pivot.add(model.model);
    }
    // The three files share a bind pose and joint order. Swapping geometry
    // in place keeps the mixer, skeleton, rider and pending crossfade intact.
    model.swap(asset, stage, level);
    shown = level;
    root.userData["lod"] = level;
  }

  function request(level: Level) {
    if (level === desired && (pending || shown === level || performance.now() < retryAt)) return;
    desired = level;
    retryAt = 0;
    pending = undefined;
    if (shown === level) return;
    const hit = cache.get(level);
    if (hit) return show(level, hit);
    // On remount or growth, show the closest cached mesh while the
    // requested file is in flight. A first distant spawn stays lazy.
    if (!model) {
      for (const other of [1, 0, 2] as const) {
        const available = cache.get(other);
        if (available) {
          show(other, available);
          break;
        }
      }
    }
    const job = load(level)
      .then((asset) => {
        if (pending === job) show(level, asset);
      })
      .catch(async (error: unknown) => {
        if (pending !== job) return;
        console.warn(kind, "LOD", level, error);
        retryAt = performance.now() + 10000;
        if (model) return;
        const fallback = level === 2 ? 1 : 2;
        const asset = cache.get(fallback) ?? (await load(fallback).catch(() => null));
        if (asset && pending === job) show(fallback, asset);
      })
      .finally(() => {
        if (pending === job) pending = undefined;
      });
    pending = job;
  }

  return {
    root,
    body,
    saddleHeight: 0.38,
    get ready() {
      request(desired ?? 0);
      return pending ?? Promise.resolve();
    },
    animate(t: number, dt: number, pose: CatPose) {
      request(detail(pose.distance ?? 0, desired));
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
      pending = undefined;
      desired = shown = undefined;
      model?.dispose();
      model = undefined;
      disposeParts(root);
    },
  };
}
