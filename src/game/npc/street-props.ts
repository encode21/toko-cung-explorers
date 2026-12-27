import { BoxGeometry, Mesh, MeshStandardMaterial, type Group } from "three";
import { mergeParts } from "../assets/merge-parts.ts";
import { createCartonGrip } from "../avatar/carton-grip.ts";
import { createDrinkCup, updateDrinkCup } from "../avatar/drink-cup.ts";

// One shared geometry per prop. Only the prop in use is submitted for drawing.
const box = new BoxGeometry();
const surface = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
const parcel = mergeParts(
  [
    { p: [0, 0.16, 0], s: [1, 0.32, 0.42], color: "#bf8856" },
    { p: [0, 0.16, 0], s: [0.16, 0.326, 0.428], color: "#ebc486" },
    { p: [0.26, 0.2, 0.212], s: [0.25, 0.11, 0.008], color: "#f9ead2" },
  ],
  () => box,
);
const handset = mergeParts(
  [
    { p: [0, 0, 0], s: [0.14, 0.24, 0.032], color: "#253e50" },
    { p: [0, 0, -0.017], s: [0.117, 0.204, 0.004], color: "#8cdad6" },
    { p: [0.038, 0.083, 0.017], s: [0.042, 0.042, 0.008], color: "#090f17" },
  ],
  () => box,
);

export function streetProps(scene: Group) {
  const hand = scene.getObjectByName("RightWrist")!;
  const phone = new Mesh(handset, surface);
  const cup = createDrinkCup(true, false);
  const carton = new Mesh(parcel, surface);
  const grip = createCartonGrip();
  phone.visible = carton.visible = false;
  hand.add(cup, phone);
  scene.add(carton);
  return (action: string, time: number) => {
    carton.visible = action.startsWith("Carry") && grip(carton);
    if (action === "Drink" || cup.visible) updateDrinkCup(cup, scene, action, time, true);
    phone.visible = action === "UsePhone";
    if (phone.visible) {
      // Wrist rotation is authored for an empty palm. Tilt the screen toward the face.
      phone.quaternion.identity();
      for (let bone = phone.parent; bone && bone !== scene; bone = bone.parent)
        phone.quaternion.premultiply(bone.quaternion);
      phone.quaternion.invert();
      phone.position.set(-0.06, 0.065, 0.045).applyQuaternion(phone.quaternion);
      phone.rotateX(0.48);
      phone.rotateY(0.36);
    }
  };
}
