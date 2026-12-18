import type * as T from "three";
import type { RiderStyle } from "./rider-gear";
import { disposeGear, gearModel, jacketParts } from "./racing-gear";

/** Attach each moving section to its own joint, keeping the hand and grip IK unchanged. */
export function attachRiderGear(scene: T.Object3D, key: string, explorer = false) {
  if (!key) return;
  const { helmet, jacket } = JSON.parse(key) as RiderStyle;
  const head = scene.getObjectByName("Head"),
    torso = scene.getObjectByName(explorer ? "Body" : "Chest");
  if (!head || !torso) return;
  const scale = explorer ? 2.45 / 1.74 : 1;
  const added: T.Object3D[] = [],
    hidden: T.Object3D[] = [];
  const hide = (object?: T.Object3D) => {
    if (object?.visible) {
      object.visible = false;
      hidden.push(object);
    }
  };
  function attach(parent: T.Object3D | undefined, part: T.Group, name: string, y = 0) {
    if (!parent) {
      disposeGear(part);
      return;
    }
    part.name = name;
    part.scale.multiplyScalar(scale);
    part.position.y = y;
    parent.add(part);
    added.push(part);
  }
  if (helmet) {
    if (helmet.shape === "full") head.children.forEach(hide);
    else {
      hide(scene.getObjectByName("Socket_headwear"));
      hide(scene.getObjectByName("MountainOutfitHat"));
    }
    const helmetMesh = gearModel("helmet", helmet);
    if (explorer && helmet.shape === "full") {
      // The chibi head already has an age-dependent scale. Leave room for the sport screen.
      helmetMesh.scale.multiplyScalar(0.93);
      helmetMesh.position.z = -0.036 * scale;
    }
    attach(head, helmetMesh, "RiderHelmet", (helmet.shape === "full" ? 0.14 : 0.2) * scale);
  }
  if (jacket) {
    torso.traverse((o) => {
      if (
        o.userData["wardrobeSlot"] === "top" ||
        ["Socket_back", "Socket_neck", "MountainOutfitVest"].includes(o.name)
      )
        hide(o);
    });
    const { body, sleeves } = jacketParts(jacket);
    attach(torso, body, "RiderJacket", explorer ? 1.31 : -0.075);
    for (const { side, upper, lower } of sleeves) {
      attach(
        scene.getObjectByName(side + (explorer ? "Arm" : "UpperArm")),
        upper,
        "RiderSleeve" + side,
      );
      attach(
        scene.getObjectByName(side + (explorer ? "Elbow" : "LowerArm")),
        lower,
        "RiderCuff" + side,
      );
      if (!explorer) {
        upper.scale.y = 1.17;
        lower.scale.y = 1.13;
      }
    }
  }
  return () => {
    added.forEach(disposeGear);
    hidden.forEach((o) => {
      o.visible = true;
    });
  };
}
