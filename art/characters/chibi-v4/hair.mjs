import * as T from "three";
import { bakedGeometry } from "./body.mjs";

// All shape, root UVs, brim cuts and motion weights come from the Blender meshes.
export function groom(cuts, head, hair) {
  const fiber = hair.clone();
  fiber.name = "HairFiber";
  fiber.roughness = 0.58;
  fiber.userData.hairFiber = true;
  const wisps = fiber.clone();
  wisps.name = "HairWisps";
  wisps.side = T.DoubleSide;

  for (const [id, cut] of Object.entries(cuts)) {
    const group = new T.Group();
    group.name = "HairStyle_" + id;
    group.userData.hairStyle = id;
    head.add(group);
    const add = (name, geometry, material) => {
      const mesh = new T.Mesh(geometry, material);
      mesh.name = name;
      group.add(mesh);
      return mesh;
    };
    for (const hat of [false, true]) {
      for (const fine of [false, true]) {
        const part = hat ? (fine ? cut.tips : cut.brim) : fine ? cut.wisps : cut.locks;
        if (!part.indices.length) continue;
        const geometry = bakedGeometry(part);
        const moving = id !== "buzz";
        if (moving) {
          const sway = [],
            trail = [];
          for (const weight of part.flow) {
            const amount = weight * (fine ? 1.18 : 1);
            sway.push(0.106 * amount, 0, 0);
            trail.push(0, 0.066 * amount, -0.146 * amount);
          }
          geometry.morphTargetsRelative = true;
          geometry.morphAttributes.position = [sway, trail].map((values, index) => {
            const attribute = new T.Float32BufferAttribute(values, 3);
            attribute.name = index ? "trail" : "sway";
            return attribute;
          });
        }
        const name = (hat ? "HairHat_" : "HairLocks_") + id + (fine ? "_Wisps" : "");
        const mesh = add(name, geometry, fine ? wisps : fiber);
        mesh.userData[hat ? "hairUnderHat" : "hairCrown"] = true;
        if (moving) mesh.userData.hairFlow = fine ? "wisps" : "locks";
      }
    }
  }
}
