import { modelGender } from "./queue.mjs";
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
import { WARDROBE, isSeparate } from "@/identity/wardrobe";
import { isMaleCut, isPlayerItem, isPlayerItemFor } from "@/identity/player-wardrobe";
import { attachMaleHair, maleHairUrl } from "@/game/avatar/male-hair";
import { sharedAssetUrl } from "@/game/avatar/aether-hair";
import { lightCharacter } from "@/game/avatar/trial-lighting";

// Mirror the names used by ExplorerWardrobe and ExplorerLookControls. The
// six motion trails already have their own player-free effect thumbnails.
export function products() {
  const models = ["aether", "oguri"];
  const jobs = models.map((model) => ({ name: "starter-" + model, model, slot: "hair" }));
  for (const item of WARDROBE.filter(isPlayerItem)) {
    if (item.slot === "aura") continue;
    const variant = isSeparate(item) || item.setOnly;
    const defaultModel =
      item.collection === "lensa" || ["set-forest", "set-oasis"].includes(item.id)
        ? "oguri"
        : "aether";
    for (const model of variant ? models : [defaultModel]) {
      if (!isPlayerItemFor(item, modelGender(model))) continue;
      jobs.push({
        model,
        slot: item.slot,
        id: item.id,
        name: item.id + (variant ? "-" + model : ""),
        styles: [item.collection],
      });
    }
  }
  return jobs;
}

// Only the hair survives from the GLB. Close the eye and mouth openings
// with a smooth, untextured cast of the same posed head, so each fringe
// retains the exact fit without drawing the player's face or shoulders.
export function displayHair(rig, model) {
  const avatar = clone(rig.scene);
  lightCharacter(avatar, rig.scene, { value: 0 });
  const mixer = new T.AnimationMixer(avatar);
  mixer.clipAction(rig.animations.find((c) => c.name === "Idle")).play();
  mixer.setTime(0.2);
  avatar.updateMatrixWorld(true);
  const face = avatar.getObjectByName(model === "oguri" ? "Object_713" : "Object_9");
  const hair = [];
  avatar.traverse((m) => {
    if (!m.isMesh) return;
    m.visible = m.name.endsWith("_Hair") || m.name === "Object_715";
    if (m.visible) hair.push(m);
  });
  if (!face || hair.length !== 1) throw new Error("Missing head or hair for " + model);
  // Attach after the visibility pass so the starter stays hidden on this clone.
  if (rig.overlay && !attachMaleHair(avatar, rig.overlay.scene, rig.overlay.id))
    throw new Error("Cannot mount " + rig.overlay.id);
  const positions = Array.from({ length: face.geometry.attributes.position.count }, (_, i) =>
    face.getVertexPosition(i, new T.Vector3()).applyMatrix4(face.matrixWorld),
  );
  const shell = new ConvexGeometry(positions);
  // Light the blank form as a continuous oval across the original eye sockets.
  const box = new T.Box3().setFromPoints(positions);
  const center = box.getCenter(new T.Vector3());
  const span = box.getSize(new T.Vector3());
  center.z = box.min.z + span.z * 0.25;
  const { position, normal } = shell.attributes;
  const n = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    n.fromBufferAttribute(position, i).sub(center).divide(span);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  const head = new T.Mesh(shell, new T.MeshStandardMaterial({ color: "#fff3e3", roughness: 0.96 }));
  const bust = new T.Group();
  bust.add(head, avatar);
  return bust;
}
export async function hairRig(loader, rigs, model, id) {
  if (!id) return rigs[model];
  if (!isMaleCut(id)) return loader.loadAsync(sharedAssetUrl(model, id));
  const url = maleHairUrl(model, id);
  if (!url) throw new Error("Incompatible hair " + id);
  const [base, overlay] = await Promise.all([
    rigs[model] ?? loader.loadAsync(sharedAssetUrl(model)),
    loader.loadAsync(url),
  ]);
  return { ...base, overlay: { scene: overlay.scene, id } };
}
