import { Vector3, type Object3D, type SkinnedMesh, type MeshStandardMaterial } from "three";
import { anchors } from "./celestial-config";

// The four LODs share inverse binds. Convert a measured model-space point
// to a joint-local point once, even when the first frame is mid-stride.
export function sockets(root: Object3D, stage: number) {
  const parts = root.getObjectsByProperty("isSkinnedMesh", true) as SkinnedMesh[];
  const skeleton = parts[0]?.skeleton;
  if (!skeleton) return;
  function socket(name: string, at?: readonly number[], side = 1) {
    const i = skeleton!.bones.findIndex((b) => b.name === name);
    const bone = skeleton!.bones[i] ?? root;
    const point = new Vector3();
    if (at && i >= 0)
      point
        .fromArray(at)
        .setX(at[0]! * side)
        .applyMatrix4(skeleton!.boneInverses[i]!);
    const world = new Vector3();
    return {
      bone,
      world,
      project(p: Vector3) {
        if (i >= 0) p.applyMatrix4(skeleton!.boneInverses[i]!);
        return p.applyMatrix4(bone.matrixWorld);
      },
      read() {
        return world.copy(point).applyMatrix4(bone.matrixWorld);
      },
    };
  }
  const young = stage < 2;
  const brow = socket("Head", young ? anchors.youngBrow[stage] : anchors.brow);
  const heart = young ? brow : socket("Chest", anchors.heart);
  const wings = ["L", "R"].map((s, i) =>
    socket("WingTip" + s, young ? anchors.youngWing : anchors.wing, i ? -1 : 1),
  );
  const feet = (
    young ? ["HindPawL", "HindPawR"] : ["HindPawL", "HindPawR", "ForePawL", "ForePawR"]
  ).map((n) => socket(n));
  const halo = socket("Halo", anchors.halo);
  const tail = socket(young ? "Tail6" : "Tail7", young ? anchors.youngTail[stage] : anchors.tail);
  const horns = socket("Head", anchors.horns);
  const eye = socket("EyeL").bone;
  // Keep texture handles shared. Only isolate emissive factors for selected
  // actors, and rebind when the loader swaps the underlying LOD materials.
  const shaders = parts.map((part) => ({
    part,
    base: part.material as MeshStandardMaterial,
    copy: null as MeshStandardMaterial | null,
  }));
  function light(
    blink: number,
    sleep: number,
    pulse: number,
    night: number,
    charge: number,
    rain: number,
  ) {
    for (const entry of shaders) {
      const { part } = entry;
      if (part.material !== entry.copy) {
        entry.copy?.dispose();
        entry.copy = null;
        const base = (entry.base = part.material as MeshStandardMaterial);
        if (!base.emissiveMap) continue;
        part.material = entry.copy = base.clone();
      }
      const mat = entry.copy;
      const base = entry.base;
      const name = base.name;
      const gain =
        name === "04 Iris"
          ? (1 - blink) * (1 - 0.92 * sleep)
          : name === "05 Orbital"
            ? (1 + 0.4 * charge) * (1 - 0.8 * sleep)
            : name === "03 Regalia"
              ? 1 + 0.13 * pulse + 0.75 * charge
              : name === "06 Pinion" || name === "02 Plumage"
                ? 1 + night * 0.48 + 0.4 * charge + 0.08 * pulse
                : 1;
      mat.emissiveIntensity = base.emissiveIntensity * gain;
      mat.roughness = base.roughness * (1 - 0.1 * rain);
    }
  }
  function dispose() {
    for (const m of shaders) {
      if (m.part.material === m.copy) m.part.material = m.base;
      m.copy?.dispose();
      m.copy = null;
    }
  }
  return { root, eye, brow, heart, wings, halo, tail, horns, feet, light, dispose };
}
