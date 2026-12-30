import { deformers, deformSurface } from "./pet-deform";
import { loadPaint, paint } from "./pet-paint";
import { bindContact } from "./ground-contact";
import { initialPetSeat } from "./pet-seat";
import {
  Group,
  Mesh,
  SkinnedMesh,
  Sphere,
  Vector3,
  type Object3D,
  type BufferGeometry,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { bakedSurfaces, poseGraph } from "./pieces";
import { petDetail, type PetLod } from "./pet-lod";
import { acquirePet } from "./pet-cache";
import { petFile } from "./pet-files";
import { eggRig, petScale, worldScale } from "./pet-scale";
import type { PetKind } from "./model";
import type { CatPose } from "./cat-rig";
import { skinnedPetRig } from "./skinned-pet";
import { dragonRig } from "./dragon";
import { celestialRig } from "./celestial";
export { positionRider } from "./pet-scale";

type Rig = {
  root: Group;
  body: Object3D;
  grip?: Object3D | undefined;
  mountPoint?: Object3D | undefined;
  saddleHeight: number;
  saddleDepth?: number | undefined;
  readonly ready?: Promise<void>;
  animate(t: number, dt: number, pose: CatPose, flying?: boolean): void;
  dispose(): void;
};
type Factory = () => Rig;
async function controller(
  kind: PetKind,
  stage: number,
  collar: boolean,
  mounted: boolean,
  size: number,
  coat: number,
): Promise<Factory> {
  const args = [stage, collar, mounted, size] as const;
  switch (kind) {
    case "gorila":
    case "panda": {
      const { safariRig } = await import("./safari");
      return () => safariRig(kind, ...args);
    }
    case "naga_merah": {
      const { redDragonRig } = await import("./red-dragon");
      return () => redDragonRig(...args);
    }
    case "pegasus": {
      const { pegasusRig } = await import("./pegasus");
      return () => pegasusRig(...args);
    }
    case "feniks": {
      const { phoenixRig } = await import("./phoenix");
      return () => phoenixRig(...args);
    }
    case "naga_mecha": {
      const { mechaRig } = await import("./mecha");
      return () => mechaRig(...args);
    }
    case "raptor": {
      const { raptorRig } = await import("./raptor");
      return () => raptorRig(...args);
    }
    case "shiba":
    case "husky": {
      const { quadrupedRig } = await import("./quadruped");
      return () => quadrupedRig(kind, ...args);
    }
    case "oyen":
    case "persia":
    case "kucing": {
      const { felineRig } = await import("./feline");
      return () => felineRig(kind, ...args, coat);
    }
    case "doberman":
    case "samoyed":
    case "poodle": {
      const { dogRig } = await import("./dog");
      return () => dogRig(kind, ...args, coat);
    }
    default:
      throw new Error("Missing pet controller " + kind);
  }
}
function entries(root: Object3D) {
  const nodes: Object3D[] = [];
  root.traverse((n) => nodes.push(n));
  return nodes;
}
function batches(scene: Object3D) {
  return entries(scene).filter((o): o is SkinnedMesh => o instanceof SkinnedMesh);
}
type Lease = ReturnType<typeof acquirePet>;
const noHit = () => {};
function hybrid(
  kind: PetKind,
  stage: number,
  collar: boolean,
  mounted: boolean,
  size: number,
  coat: number,
): Rig {
  const root = new Group(),
    seat = initialPetSeat(kind, mounted);
  root.scale.setScalar(size);
  root.userData["hybrid"] = true;
  if (kind === "kucing" || kind === "oyen" || kind === "persia") root.userData["feline"] = true;
  const mode = Number(collar) + (mounted ? 2 : 0);
  let rig: Rig | undefined,
    create: Factory | undefined,
    drivers: Object3D[] = [];
  let live: Lease | undefined, pending: Lease | undefined, detail: PetLod | undefined;
  let motion: Promise<void> | undefined, ready: Promise<void> | undefined;
  let parts: SkinnedMesh[] = [];
  let elapsed = 0,
    step = 0,
    air = false,
    pose: CatPose = { speed: 0, sit: 0, roll: 0, happy: Infinity };
  let timer: ReturnType<typeof setTimeout> | undefined;
  function update() {
    if (!rig) return;
    rig.root.scale.copy(root.scale);
    rig.root.rotation.copy(root.rotation);
    rig.animate(elapsed, step, pose, air);
  }
  const temporary = new Map<Mesh, BufferGeometry>();
  let model: Object3D | undefined;
  function attach(make: Factory) {
    rig = poseGraph(make);
    drivers = entries(rig.root);
    for (const o of drivers)
      if (o instanceof Mesh) {
        o.raycast = noHit;
        // Don't display a pair of eyes or VFX alone during the first download.
        o.layers.disableAll();
      }
    root.add(...rig.root.children);
    root.userData["fallback"] = false;
    update();
  }
  function fallback() {
    if (live || !create || temporary.size) return;
    // Borrow the source surfaces without replacing the moving hand, driver
    // transforms, gait phase or per-instance state of the live controller.
    const full = create();
    const nodes = entries(full.root);
    drivers.forEach((driver, i) => {
      if (!(driver instanceof Mesh)) return;
      driver.layers.enable(0);
      if (!bakedSurfaces.has(driver.geometry)) return;
      const slot = nodes[i] as Mesh;
      temporary.set(driver, driver.geometry);
      driver.geometry = slot.geometry;
      slot.geometry = temporary.get(driver)!;
      driver.castShadow = driver.receiveShadow = true;
      deformers.get(driver)?.();
    });
    full.dispose();
    root.userData["fallback"] = true;
  }
  function releaseFallback() {
    for (const [driver, stub] of temporary) {
      driver.geometry.dispose();
      driver.geometry = stub;
      driver.layers.disableAll();
    }
    temporary.clear();
    root.userData["fallback"] = false;
  }
  function apply(scene: Group, level: PetLod, table?: Uint16Array) {
    if (
      scene.userData["nodes"] !== drivers.length ||
      scene.userData["kind"] !== kind ||
      scene.userData["mode"] !== mode ||
      scene.userData["stage"] !== stage ||
      scene.userData["lod"] !== level
    )
      throw new Error("Stale pet rig: " + kind);
    // Validate the whole replacement before touching the model being displayed.
    const incoming = batches(scene);
    if (!incoming.length || (parts.length && parts.length !== incoming.length))
      throw new Error("Incompatible pet LOD");
    const buffers = incoming.map((mesh, i) => {
      const id = mesh.userData["slot"];
      const slot = drivers[id];
      if (
        !(slot instanceof Mesh) ||
        (mesh.userData["flex"] && !deformers.has(slot)) ||
        (parts[i] && parts[i]!.userData["slot"] !== id) ||
        mesh.skeleton.bones.some((b) => !drivers[b.userData["driver"]])
      )
        throw new Error("Missing pet driver");
      return paint(mesh.geometry, table);
    });
    if (!parts.length) {
      releaseFallback();
      for (const o of drivers)
        if (o instanceof Mesh && !bakedSurfaces.has(o.geometry)) o.layers.enable(0);
      model = clone(scene);
      model.children[0]!.scale.setScalar(1);
      parts = batches(model);
      for (const m of parts) {
        const source = drivers[m.userData["slot"]] as Mesh;
        m.material = source.material;
        m.receiveShadow = true;
        m.raycast = noHit;
        m.boundingSphere = new Sphere(new Vector3(0, 1, 0), 6);
        if (m.userData["morph"]) m.morphTargetInfluences = source.morphTargetInfluences;
        for (const bone of m.skeleton.bones) {
          const driver = drivers[bone.userData["driver"]]!;
          bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false;
          bone.matrixWorld = driver.matrixWorld;
        }
      }
      root.add(model);
    }
    for (const [index, part] of parts.entries()) {
      part.geometry = buffers[index]!;
      if (part.userData["flex"]) {
        const slot = drivers[part.userData["slot"]] as Mesh;
        deformSurface(slot, part.geometry);
        slot.castShadow = level < 2;
        part.layers.disableAll();
      } else {
        part.castShadow = level < 2;
        if (
          root.userData["feline"] ||
          kind === "husky" ||
          kind === "shiba" ||
          kind === "doberman" ||
          kind === "samoyed" ||
          kind === "poodle"
        )
          bindContact(part, drivers);
      }
    }
    delete root.userData["loadError"];
    root.userData["lod"] = level;
  }
  function request(level: PetLod) {
    if (level === detail) return;
    detail = level;
    pending?.release();
    pending = undefined;
    clearTimeout(timer);
    if (live && root.userData["lod"] === level) {
      ready = Promise.resolve();
      return;
    }
    if (!motion) {
      const init = controller(kind, stage, collar, mounted, size, coat).then((make) => {
        if (motion !== init) return;
        create = make;
        attach(make);
      });
      motion = init;
    }
    const priority = root.userData["localPet"] ? -1 : mounted ? 0 : level + 1;
    const ticket = acquirePet(petFile(kind, stage, level), priority);
    pending = ticket;
    if (!live)
      timer = setTimeout(
        () => {
          if (pending !== ticket) return;
          if (create) fallback();
          else
            void motion?.then(
              () => {
                if (pending === ticket) fallback();
              },
              () => {},
            );
        },
        mounted ? 550 : 2500,
      );
    ready = Promise.all([motion, ticket.load, loadPaint(kind, coat, priority)])
      .then(([, glb, table]) => {
        if (ticket !== pending) return;
        const scene = glb.scenes[mode];
        if (!scene) throw new Error("Missing pet mode");
        apply(scene, level, table);
        live?.release();
        live = ticket;
      })
      .catch(async (error) => {
        ticket.release();
        if (ticket !== pending) return;
        await motion?.catch(() => undefined);
        if (ticket !== pending) return;
        root.userData["loadError"] = String(error);
        fallback();
      })
      .finally(() => {
        if (ticket === pending) {
          clearTimeout(timer);
          pending = undefined;
        }
      });
  }
  return {
    root,
    get body() {
      return rig?.body ?? seat.body;
    },
    get grip() {
      return rig?.grip ?? seat.grip;
    },
    get mountPoint() {
      return rig?.mountPoint ?? seat.mountPoint;
    },
    get saddleHeight() {
      return rig?.saddleHeight ?? seat.saddleHeight;
    },
    get saddleDepth() {
      return rig?.saddleDepth;
    },
    get ready() {
      if (!ready) request(0);
      return ready!;
    },
    animate(t, dt, p, flying = false) {
      elapsed = t;
      step = dt;
      pose = p;
      air = flying;
      request(petDetail(p.distance ?? 0, detail));
      update();
    },
    dispose() {
      clearTimeout(timer);
      pending?.release();
      pending = undefined;
      live?.release();
      live = undefined;
      for (const m of parts) m.skeleton.dispose();
      if (rig) {
        model?.removeFromParent();
        model = undefined;
        releaseFallback();
        rig.root.add(...root.children);
        rig.dispose();
      }
      drivers = [];
      parts = [];
      rig = create = motion = ready = detail = undefined;
      delete root.userData["lod"];
    },
  };
}
export function companionRig(
  kind: PetKind,
  stage = 3,
  accessory = 1,
  mounted = false,
  coat = 0,
): Rig {
  const size = petScale(stage, kind),
    collar = accessory === 2;
  if (stage === 4) return eggRig(kind, size);
  switch (kind) {
    case "kirana":
    case "nila":
      return skinnedPetRig(kind, stage, collar, kind === "kirana" && mounted, size);
    case "naga":
      return dragonRig(stage, collar, mounted && stage === 3, size);
    case "celestial":
      return celestialRig(stage, collar, mounted && stage === 3, size);
    default:
      return hybrid(kind, stage, collar, mounted && stage === 3, size, coat);
  }
}
export function worldPetRig(
  kind: PetKind,
  stage: number,
  accessory: number,
  mounted = false,
  coat = 0,
) {
  return worldScale(companionRig(kind, stage, accessory, mounted, coat), kind, stage);
}
