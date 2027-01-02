import { Group } from "three";
import { DEFAULT_EXPLORER, equipExplorer } from "@/identity/explorer";
import { createTrialAccessories } from "@/game/avatar/trial-accessories";

export function createWing(sourceScene, id) {
  // An empty chest socket lets the normal fitting code apply the shop dye
  // and hinge pose without cloning the wearer's body or costume.
  const chest = new Group();
  chest.name = "mixamorigSpine2_04";
  const look = equipExplorer({ ...DEFAULT_EXPLORER, headwear: "none" }, "back", id);
  const accessories = createTrialAccessories(chest, "aether", sourceScene, look);
  accessories.update(0, "LOW");
  const pair = chest.getObjectByName(id);
  if (pair?.children.length !== 2 || !pair.children.every((hinge) => hinge.userData.wing))
    throw new Error("Missing wing pair for " + id);

  // Strip the animated sparks, keeping the actual feather and glow meshes.
  for (const hinge of pair.children) hinge.getObjectByName("WingAura")?.removeFromParent();
  return pair.removeFromParent();
}
