import { forest } from "./forest.mjs";
import { forestFlowers } from "./forest-crown.mjs";
import { gloomy } from "./gloomy.mjs";
import { oasis } from "./oasis.mjs";
import { oasisVeil } from "./oasis-veil.mjs";
import * as T from "three";
export function bakedGeometry({ vertices, indices, colors, uv }) {
  const geometry = new T.BufferGeometry()
    .setAttribute("position", new T.Float32BufferAttribute(vertices, 3))
    .setIndex(indices);
  if (colors) geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  if (uv) geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

const { smoothstep } = T.MathUtils;
function mirrored(data, sign) {
  const geometry = bakedGeometry(data);
  if (sign < 0) {
    geometry.scale(-1, 1, 1);
    geometry.index.array.reverse();
  }
  return geometry;
}

export function dress(scene, materials, body, hand) {
  scene.updateMatrixWorld(true);
  const find = (name) => scene.getObjectByName(name);
  const skeleton = find("Wardrobe_bottom_jeans_Body_V3Trousers").skeleton;
  const bone = (name) => skeleton.bones.indexOf(find(name));
  const fabric = new T.MeshStandardMaterial({
    name: "ShoeDetails",
    vertexColors: true,
    roughness: 0.78,
  });
  for (const name of ["hem", "laces", "accessory", "glow"]) {
    materials.set(name, new T.MeshStandardMaterial({ name, roughness: 0.57 }));
  }
  materials.get("glow").userData.dye = "accessory"; // Crystal pendant
  const spine = bone("Body");
  const head = bone("Head");

  // Positions in the Blender bake are already in bind space. Weight the
  // transition over several loops instead of rotating rigid limb pieces.
  function skin(g, weights) {
    const p = g.attributes.position;
    const indices = [],
      values = [];
    for (let i = 0; i < p.count; i++) {
      const [a, b, c, u, v] = weights(p.getX(i), p.getY(i), p.getZ(i));
      indices.push(a, b, c, 0);
      values.push(u, v, Math.max(0, 1 - u - v), 0);
    }
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(values, 4));
    return g;
  }
  function garment(parent, name, g, m) {
    const mesh = new T.SkinnedMesh(g, m);
    mesh.name = name;
    mesh.bind(skeleton, new T.Matrix4());
    scene.add(mesh);
    parent.attach(mesh);
    return mesh;
  }
  const scarf = new T.Group();
  scarf.name = "HairStyle_hijab";
  scarf.userData.hairStyle = "hijab";
  find("Head").add(scarf);
  const cloth = bakedGeometry(body.hijab).translate(0, 1.9, 0);
  skin(cloth, (_, y) => {
    const follow = smoothstep(y, 1.54, 1.682);
    return [head, spine, 0, follow, 1 - follow];
  });
  garment(scarf, "HairCrown_hijab", cloth, materials.get("hair"));

  // Tuck the standing collar under the drape even at the widest chest setting.
  const panel = find("Wardrobe_top_explorer-jacket_Body_shirt").geometry;
  const p = panel.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, p.getZ(i) - 0.048 * smoothstep(p.getY(i), 1.505, 1.584));
  }
  panel.computeVertexNormals();

  const feet = [];
  const joints = {};
  function legWeights(x, y, z) {
    const { leg, knee } = x < 0 ? joints.Left : joints.Right;
    const thigh = smoothstep(y, 0.49 - z * 0.24, 0.65 + z * 0.24);
    return [leg, knee, 0, thigh, 1 - thigh];
  }
  for (const [side, sign] of [
    ["Left", -1],
    ["Right", 1],
  ]) {
    const arm = bone(side + "Arm"),
      elbow = bone(side + "Elbow");
    const leg = bone(side + "Leg"),
      knee = bone(side + "Knee");
    joints[side] = { leg, knee };
    const sleeveWeights = (x, y, z) => {
      const lower = 1 - smoothstep(y, 1.166 + z * 0.22, 1.29 - z * 0.22);
      const shoulder = (1 - smoothstep(Math.abs(x), 0.165, 0.289)) * smoothstep(y, 1.38, 1.53);
      return [elbow, spine, arm, lower, shoulder];
    };
    const sleeve = skin(mirrored(body.sleeve, sign), sleeveWeights);
    for (const group of find(side + "Arm").children.filter(
      (o) => o.userData.wardrobeSlot === "top",
    )) {
      if (group.userData.wardrobeId === "tshirt") {
        group.clear();
        garment(
          group,
          group.name + "_Sleeve",
          skin(mirrored(body.tee, sign), sleeveWeights),
          materials.get("jacket"),
        );
        garment(
          group,
          side + "Arm_skin",
          skin(mirrored(body.arm, sign), sleeveWeights),
          materials.get("skin"),
        );
      } else {
        find(group.name + "_V3Sleeve").geometry = sleeve;
      }
    }
    find(side + "Elbow_skin").removeFromParent();
    const palm = mirrored(hand, sign);
    palm.scale(0.99, 1.03, 0.99);
    find(side + "Wrist_skin").geometry = palm;
    for (const group of find(side + "Elbow").children) {
      const cuff = group.children.find((o) => o.name.endsWith("_SculptedCuff"));
      if (cuff)
        cuff.geometry = mirrored(body.cuff, sign).applyMatrix4(cuff.matrixWorld.clone().invert());
    }
    const shorts = find("Wardrobe_bottom_shorts_" + side + "Leg");
    shorts.clear();
    const calf = find("Wardrobe_bottom_shorts_" + side + "Knee");
    calf.clear();
    garment(
      calf,
      side + "Knee_skin",
      skin(mirrored(body.calf, sign), legWeights),
      materials.get("skin"),
    );
    const sock = skin(mirrored(body.sock, sign), legWeights);
    garment(calf, side + "Sock", sock, fabric);
    garment(find("Wardrobe_bottom_skirt-leggings_Body"), side + "SockSkirt", sock, fabric);

    const shin = find(side + "Knee");
    const ankle = new T.Group();
    ankle.name = side + "Foot";
    ankle.position.y = -0.345;
    shin.add(ankle);
    for (const group of [...shin.children]) {
      if (group.userData.wardrobeSlot !== "footwear") continue;
      const id = group.userData.wardrobeId;
      ankle.attach(group);
      group.clear();
      group.updateWorldMatrix(true, false);
      for (const layer of ["upper", "detail", "laces"]) {
        const shape = mirrored(body[id][layer], sign).applyMatrix4(
          group.matrixWorld.clone().invert(),
        );
        const mesh = new T.Mesh(
          shape,
          layer === "detail" ? fabric : materials.get(layer === "upper" ? "shoes" : "laces"),
        );
        mesh.name = group.name + "_" + layer;
        group.add(mesh);
        if (id === "sneakers" && layer === "detail") feet.push(mesh);
      }
    }
  }
  for (const id of ["tshirt", "varsity", "overshirt", "explorer-jacket"]) {
    const torso = find("Wardrobe_top_" + id + "_Body_TailoredTorso");
    torso.geometry = bakedGeometry(body.torso);
    // Lay the pocket flaps, buttons and patches on the contoured chest.
    const ray = new T.Raycaster();
    for (const piece of torso.parent.children) {
      if (piece === torso || id === "explorer-jacket" || piece.name === "RibbedHem") continue;
      const p = piece.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (id === "varsity" && y < 1.083 && Math.abs(x) > 0.05) {
          p.setXYZ(i, x * 0.78, y, z * 0.75);
        } else if (z > 0.16 && y < 1.558) {
          ray.set(new T.Vector3(x, y, 1), new T.Vector3(0, 0, -1));
          const hit = ray.intersectObject(torso, false)[0];
          if (hit) p.setZ(i, hit.point.z + (z - 0.185) * 0.65);
        }
      }
      piece.geometry.computeVertexNormals();
    }
  }
  for (const id of ["shorts", "jeans", "cargo", "skirt-leggings"]) {
    const part = id === "shorts" ? "shorts" : id === "skirt-leggings" ? "tights" : "trousers";
    const g = skin(bakedGeometry(body[part]), (x, y, z) => {
      if (y < 0.812) return legWeights(x, y, z);
      const hip = smoothstep(y, 0.85, 1.016);
      const right = smoothstep(x, -0.08, 0.08);
      return [spine, joints.Left.leg, joints.Right.leg, hip, (1 - hip) * (1 - right)];
    });
    const group = find("Wardrobe_bottom_" + id + "_Body");
    const name = group.name + "_V3Trousers";
    if (id === "shorts") {
      group.clear();
      garment(group, name, g, materials.get("pants"));
    } else find(name).geometry = g;
  }
  // Additional cuts share the existing sleeves, underlayers and ankle pivots.
  // Only the new panels are exported, so outfits do not duplicate a skeleton.
  for (const slot of ["hairDecoration", "neck", "headwear", "eyewear", "audio", "back"]) {
    find("Socket_" + slot).traverse((o) => {
      if (o.isMesh && o.material.name === "trim") o.material = materials.get("accessory");
    });
  }
  // Replace the legacy pair in-place so existing owners keep the same item ID.
  find("Socket_back").getObjectByName("small-wings").removeFromParent();
  for (const [name, dye] of [
    ["WingDye", "backpack"],
    ["WingSilk", null],
    ["WingGlow", "backpack"],
  ]) {
    const feather = new T.MeshStandardMaterial({ name, vertexColors: true, roughness: 0.69 });
    if (dye) feather.userData.dye = dye;
    materials.set(name, feather);
  }
  const baseGroups = [];
  scene.traverse((o) => {
    if (o.userData.wardrobeSlot) baseGroups.push(o);
  });
  // Keep the original pleat layer independent from the leggings below it.
  const pleat = find("PleatedSkirt");
  pleat.userData.wardrobeSlot = "bottom";
  pleat.userData.wardrobeId = "skirt-leggings";
  find("Body").userData.wardrobeVersion = 4;
  for (const [id, { slot, base, layers }] of Object.entries(body.fashion)) {
    const reusable = base === "tights" ? "skirt-leggings" : base === "trousers" ? "jeans" : base;
    for (const o of baseGroups) {
      if (o.userData.wardrobeSlot !== slot || o.userData.wardrobeId !== reusable) continue;
      if (slot === "top" && o.parent.name === "Body") continue;
      (o.userData.wardrobeVariants ??= []).push(id);
    }
    const clothing = slot === "top" || slot === "bottom" || slot === "footwear";
    const wings = slot === "back";
    const group = new T.Group();
    if (clothing) {
      group.userData = { wardrobeId: id, wardrobeSlot: slot };
      group.name = "Wardrobe_" + slot + "_" + id + "_Body";
      if (slot !== "footwear") find("Body").add(group);
    } else {
      group.name = id;
      find("Socket_" + slot).add(group);
    }
    for (const sign of wings || slot === "footwear" ? [-1, 1] : [1]) {
      let parent = group;
      if (wings) {
        parent = new T.Group();
        parent.name = id + (sign < 0 ? "_Left" : "_Right");
        parent.userData.wing = sign;
        parent.position.set(0.079 * sign, 1.346, -0.242);
        parent.rotation.y = sign * 0.13;
        group.add(parent);
      }
      if (slot === "footwear") {
        const side = sign < 0 ? "Left" : "Right";
        parent = group.clone();
        parent.name = "Wardrobe_footwear_" + id + "_" + side + "Foot";
        find(side + "Foot").add(parent);
        parent.updateWorldMatrix(true, false);
      }
      for (const [mat, data] of Object.entries(layers)) {
        const geo = mirrored(data, sign);
        if (wings) {
          // Keep the roots fixed, flex every layer by the same amount at the tips.
          const p = geo.attributes.position;
          const flex = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
          flex.name = "wingFlex";
          for (let i = 0; i < p.count; i++) {
            const f = smoothstep(Math.abs(p.getX(i)), 0.52, 2.1);
            flex.setXYZ(i, 0, -0.115 * f, 0.155 * f);
          }
          geo.morphTargetsRelative = true;
          geo.morphAttributes.position = [flex];
        }
        const name = parent.name + "_" + mat;
        if (slot === "bottom") {
          skin(geo, (x, y, z) => {
            if (base !== "tights") return legWeights(x, y, z);
            const swing = 0.62 * (1 - smoothstep(y, 0.73, 1.02));
            return [
              spine,
              joints.Left.leg,
              joints.Right.leg,
              1 - swing,
              swing * (1 - smoothstep(x, -0.16, 0.16)),
            ];
          });
          garment(parent, name, geo, materials.get(mat));
        } else {
          if (slot === "footwear") geo.applyMatrix4(parent.matrixWorld.clone().invert());
          const mesh = new T.Mesh(geo, materials.get(mat));
          mesh.name = name;
          if (wings) mesh.userData.effect = slot;
          parent.add(mesh);
        }
      }
    }
  }
  const kit = { scene, materials, find, skin, garment, bone, spine, joints, legWeights };
  gloomy(kit);
  oasis(kit);
  oasisVeil(kit);
  forest(kit);
  forestFlowers(kit);
  return feet;
}
