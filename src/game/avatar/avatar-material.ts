import type { Mesh, MeshStandardMaterial } from "three";
import { DEFAULT_BROW_COLOR } from "../../identity/avatar.ts";

/**
 * Keep each rig's palette private, even where exported meshes share materials.
 * V2/V4 brows borrow Hair/hair. Collection brows borrow the eye illustration
 * material and carry a constant RGB tint in the geometry's color attribute.
 */
export function avatarMaterial(materials: Map<string, MeshStandardMaterial>, mesh: Mesh) {
  const original = mesh.material as MeshStandardMaterial;
  const brow = mesh.name === "Brow_1" || mesh.name === "Brow_-1" || mesh.name === "Brows";
  const illustrated = mesh.name.startsWith("face-") && mesh.name.endsWith("-brows");
  const slot = brow ? "brows" : illustrated ? "illustratedBrows" : original.name;
  const existing = materials.get(slot);
  if (existing) return existing;

  const copy = original.clone();
  if (brow || illustrated) {
    copy.name = slot;
    copy.vertexColors = false;
    copy.userData = { brow: true };
    copy.color.set(DEFAULT_BROW_COLOR);
  }
  materials.set(slot, copy);
  return copy;
}
