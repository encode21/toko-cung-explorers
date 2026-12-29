import {
  AnimationMixer,
  Group,
  MathUtils,
  Quaternion,
  SkinnedMesh,
  Sphere,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

type Level = 0 | 1 | 2 | 3;
function detail(distance: number, previous?: Level, last: Level = 2): Level {
  if (last === 3 && distance >= (previous === 3 ? 31 : 35)) return 3;
  // Separate the in/out thresholds so the chase camera can't thrash at a boundary.
  if (distance >= (previous !== undefined && previous >= 2 ? 20 : 23)) return 2;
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

type Growth = (source: BufferGeometry, stage: number) => BufferGeometry;
function template({ scene, animations }: GLTF, grow?: Growth) {
  const parts = skins(scene);
  const ages = new Map<number, BufferGeometry[]>();
  return {
    scene,
    animations,
    parts,
    geometry(stage: number) {
      let meshes = ages.get(stage);
      if (!meshes) {
        meshes = parts.map((m) => (grow ? grow(m.geometry, stage) : m.geometry));
        ages.set(stage, meshes);
      }
      return meshes;
    },
  };
}

export type Template = ReturnType<typeof template>;
// Cache the geometry and clips per file, never the live player skeleton.
export function petLibrary(folder: string, grow?: Growth, revision?: number, last: 2 | 3 = 2) {
  const suffix = revision ? `?v=${revision}` : "";
  const cache = new Map<Level, Template>();
  const loading = new Map<Level, Promise<Template>>();
  function load(level: Level) {
    let request = loading.get(level);
    if (!request) {
      request = new GLTFLoader()
        .loadAsync(`/assets/pets/${folder}/LOD${level}.glb${suffix}`)
        .then((gltf) => template(gltf, grow))
        .then((asset) => {
          cache.set(level, asset);
          return asset;
        })
        .finally(() => loading.delete(level));
      loading.set(level, request);
    }
    return request;
  }
  return { folder, cache, load, last };
}

// A fixed roll radius buries pointed ears and floats the paws.
// Sample the silhouette with wings folded. The extended bind pose would
// miss the trailing edge of the membrane as the animal tips onto its side.
// Only skin these contact points during a roll, never the full coat per frame.
const outlines = new WeakMap<BufferGeometry, number[]>();
function outline(part: SkinnedMesh) {
  const { geometry } = part;
  const known = outlines.get(geometry);
  if (known) return known;
  const p = geometry.getAttribute("position").clone();
  const point = new Vector3();
  for (let i = 0; i < p.count; i++) {
    part.getVertexPosition(i, point);
    p.setXYZ(i, point.x, point.y, point.z);
  }
  const joints = geometry.getAttribute("skinIndex");
  const points = new Set<number>();
  for (let j = 0; j < 24; j++) {
    const angle = (j * Math.PI) / 12,
      dx = Math.cos(angle),
      dy = Math.sin(angle);
    const max: number[] = [],
      indices: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const section = joints.getX(i);
      const d = dx * p.getX(i) + dy * p.getY(i);
      if (d > (max[section] ?? -Infinity)) {
        max[section] = d;
        indices[section] = i;
      }
    }
    for (const index of indices) if (index !== undefined) points.add(index);
  }
  const result = [...points];
  outlines.set(geometry, result);
  return result;
}

export function createSkin(asset: Template, center: number, radius: number) {
  const model = clone(asset.scene);
  const parts = skins(model);
  const mixer = new AnimationMixer(model);
  const contact = new Vector3();
  const actions = asset.animations.map((clip) =>
    mixer.clipAction(clip).setEffectiveWeight(0).play(),
  );
  for (const part of parts) {
    part.raycast = () => {};
    part.receiveShadow = true;
    part.boundingSphere = new Sphere(new Vector3(0, center, 0), radius);
  }

  return {
    model,
    parts,
    mixer,
    actions,
    rollHeight(angle: number) {
      const dx = Math.sin(angle),
        dy = Math.cos(angle);
      model.updateMatrixWorld(true);
      let lift = -Infinity;
      for (const part of parts) {
        for (const index of outline(part)) {
          part.getVertexPosition(index, contact);
          lift = Math.max(lift, -dx * contact.x - dy * contact.y);
        }
      }
      return lift;
    },
    swap(next: Template, stage: number, level: Level) {
      const geometry = next.geometry(stage);
      parts.forEach((part, i) => {
        part.geometry = geometry[i]!;
        part.material = next.parts[i]!.material;
        part.castShadow = level < 2;
        if (part.boundingBox) part.computeBoundingBox();
      });
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      model.removeFromParent();
      for (const skeleton of new Set(parts.map((mesh) => mesh.skeleton))) skeleton.dispose();
    },
  };
}

type Skin = Pick<ReturnType<typeof createSkin>, "model" | "swap" | "dispose">;

export function petLod<T extends Skin>(
  root: Group,
  pivot: Group,
  { folder, cache, load, last }: ReturnType<typeof petLibrary>,
  stage: number,
  instantiate: (asset: Template) => T,
  lightweightFirst = false,
) {
  let model: T | undefined;
  let shown: Level | undefined, desired: Level | undefined;
  let pending: Promise<void> | undefined;
  let retryAt = 0;

  function show(level: Level, asset: Template) {
    if (!model) {
      model = instantiate(asset);
      pivot.add(model.model);
    }
    // The files share a bind pose and joint order. Swapping geometry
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
      for (const other of [1, 0, 2, 3] as const) {
        const available = cache.get(other);
        if (available) {
          show(other, available);
          break;
        }
      }
    }
    // On a cold mount, put the lightweight mesh under the rider first.
    // If it fails, continue to the requested file. A cached rider or
    // distant spawn never needs an additional request.
    const preview = lightweightFirst && !model && level !== last;
    async function fetchDetail() {
      if (preview) {
        const small = await load(last).catch(() => null);
        if (pending !== job) return;
        if (small) show(last, small);
      }
      const asset = cache.get(level) ?? (await load(level));
      if (pending === job) show(level, asset);
    }
    const job = fetchDetail()
      .catch(async (error: unknown) => {
        if (pending !== job) return;
        console.warn(folder, "LOD", level, error);
        retryAt = performance.now() + 10000;
        if (model) return;
        const fallback = level === last ? 1 : preview ? (level === 1 ? 0 : 1) : last;
        const asset = cache.get(fallback) ?? (await load(fallback).catch(() => null));
        if (asset && pending === job) show(fallback, asset);
      })
      .finally(() => {
        if (pending === job) pending = undefined;
      });
    pending = job;
  }

  return {
    get ready() {
      request(desired ?? 0);
      return pending ?? Promise.resolve();
    },
    at(distance: number) {
      request(detail(distance, desired, last));
      return model;
    },
    dispose() {
      pending = undefined;
      desired = shown = undefined;
      model?.dispose();
      model = undefined;
    },
  };
}

// At game speeds lengthen the authored steps across all three joints instead
// of overcranking the clip. Hatchling dragons walk on their hind legs only.
export function strideCorrection(
  model: Object3D,
  {
    walkLength = 0.302,
    runLength = 0.532,
    biped = false,
    stanceSpread = 0,
    runLead = 0,
    maxStride = 1.7,
    reachLimit = 0.104,
  } = {},
) {
  const axis = new Vector3(),
    inverse = new Quaternion();
  const legs = (biped ? ["Hind"] : ["Fore", "Hind"]).flatMap((end) =>
    ["L", "R"].map((side) => {
      const front = end === "Fore",
        left = side === "L";
      const joints = ["Arm", "Shin", "Paw"].map((name, i) => {
        const bone = model.getObjectByName(end + name + side)!;
        return { bone, original: bone.position.clone(), amount: [0.4, 0.33, 0.27][i]! };
      });
      return {
        joints,
        bias: front ? stanceSpread : -stanceSpread,
        walk: (front || biped ? 0 : 0.225) + (left ? 0 : 0.5),
        run: biped
          ? left
            ? 0
            : 0.5
          : 1 - (front ? 0.418 : 0.921) + (left ? runLead : -runLead - 0.059),
        orientation: new Quaternion(),
      };
    }),
  );
  // Walk and Run have different footfalls. Blend their corrections with
  // the clip weights so neither pair of paws snaps at a gait change.
  function extension(phase: number, stance: number, extra: number, bias: number) {
    const sweep = stance / 2 - phase + MathUtils.smoothstep(phase, stance, 1);
    return extra * (sweep + bias);
  }
  let corrected = false;
  return {
    reset() {
      if (!corrected) return;
      corrected = false;
      for (const leg of legs)
        for (const { bone, original } of leg.joints) bone.position.copy(original);
    },
    apply(
      facing: Quaternion,
      stride: number,
      length: number,
      walkWeight: number,
      runWeight: number,
    ) {
      const weight = walkWeight + runWeight;
      if (!weight) return;
      const limit = weight * reachLimit;
      corrected = true;
      const step = Math.min(length, maxStride);
      for (const leg of legs) {
        const walk = walkWeight
          ? extension(
              (stride + leg.walk) % 1,
              biped ? 0.61 : 0.615,
              step - walkLength,
              leg.bias * 0.5,
            )
          : 0;
        const phase = (stride + leg.run + 1) % 1;
        let extra = step - runLength;
        let lift = 0;
        if (biped && runWeight) {
          // Mid-stance is halfway through the authored 38% contact interval.
          // Preserve the full ground velocity here, even on a tiny hatchling.
          // Once the toes lift, ease back to a leg-sized recovery swing.
          const offset = Math.abs(phase - 0.19);
          const distance = Math.min(offset, 1 - offset);
          const release = MathUtils.smoothstep((distance * extra) / reachLimit, 0.55, 1.12);
          const arc =
            MathUtils.smoothstep(distance, 0.03, 0.24) * MathUtils.smoothstep(extra, 0.3, 1.65);
          lift = runWeight * (0.015 * release + 0.043 * arc);
          extra = MathUtils.lerp(
            extra,
            Math.min(extra, 0.85),
            MathUtils.smoothstep(distance, 0.085, 0.27),
          );
        }
        const run = runWeight ? extension(phase, biped ? 0.38 : 0.305, extra, leg.bias) : 0;
        const reach = walkWeight * walk + runWeight * run;
        const dz = MathUtils.clamp(reach, -limit, limit);
        const dy =
          biped && runWeight
            ? lift
            : weight * 0.019 * MathUtils.smoothstep(Math.abs(reach) / limit, 0.75, 1.64);
        const parent = leg.joints[0]!.bone.parent!;
        const q = leg.orientation.copy(facing).multiply(parent.quaternion);
        for (const { bone, original, amount } of leg.joints) {
          original.copy(bone.position);
          axis.set(0, dy, dz).applyQuaternion(inverse.copy(q).invert());
          bone.position.addScaledVector(axis, amount);
          q.multiply(bone.quaternion);
        }
      }
    },
  };
}
