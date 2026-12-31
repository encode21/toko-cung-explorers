import * as T from "three";
import { hasTrialOutfit } from "../../identity/shared-look.ts";
import type { ExplorerAppearance } from "../../identity/explorer.ts";

type Model = "aether" | "oguri";
type Slot = "top" | "bottom" | "footwear";

// The shipped wardrobe includes both rigid and quantized skinned pieces. Read
// them in the source character's standing pose, not the wearer's current pose.
const wardrobeGroups = new WeakMap<T.Object3D, T.Object3D[]>();
function sourceGroups(source: T.Object3D) {
  const cached = wardrobeGroups.get(source);
  if (cached) return cached;
  source.updateMatrixWorld(true);
  const groups: T.Object3D[] = [];
  source.traverse((node) => {
    if (
      !node.parent?.userData["wardrobeSlot"] &&
      ["top", "bottom", "footwear"].includes(node.userData["wardrobeSlot"])
    )
      groups.push(node);
  });
  wardrobeGroups.set(source, groups);
  return groups;
}

const restPositions = new WeakMap<T.Mesh, Float32Array>();
function standingPositions(mesh: T.Mesh) {
  const saved = restPositions.get(mesh);
  if (saved) return saved;
  const out = new Float32Array(mesh.geometry.getAttribute("position").count * 3);
  const p = new T.Vector3();
  for (let i = 0; i < out.length; i += 3)
    mesh
      .getVertexPosition(i / 3, p)
      .applyMatrix4(mesh.matrixWorld)
      .toArray(out, i);
  restPositions.set(mesh, out);
  return out;
}

// The original suits and hands share a primitive. Retain the rigged hands,
// ears and face details while replacing the entire suit, including the cape.
const trimmed = new WeakMap<T.BufferGeometry, T.BufferGeometry>();
function cutTemplate(src: T.BufferGeometry, oguri: boolean) {
  const cached = trimmed.get(src);
  if (cached) return cached;
  const pos = src.getAttribute("position");
  const index = src.index!;
  const keep = (i: number) => {
    const x = Math.abs(pos.getX(i)),
      y = pos.getY(i);
    return oguri ? x > 0.54 || y > 1.397 : (x > 4.8 && x - (y - 12.81) * 0.57 > 5.41) || y > 16.59;
  };
  const ids: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    if (keep(a) && keep(b) && keep(c)) ids.push(a, b, c);
  }

  // Compact only the retained vertices, rather than duplicating the whole
  // body and its UV layers for each customized player.
  const remap = new Map<number, number>();
  const cut = new T.BufferGeometry();
  cut.setIndex(
    ids.map((id) => {
      if (!remap.has(id)) remap.set(id, remap.size);
      return remap.get(id)!;
    }),
  );
  for (const [name, attr] of Object.entries(src.attributes)) {
    const array =
      name === "skinIndex"
        ? new Uint16Array(remap.size * attr.itemSize)
        : new Float32Array(remap.size * attr.itemSize);
    const dest = new T.BufferAttribute(array, attr.itemSize);
    for (const [from, to] of remap)
      for (let k = 0; k < attr.itemSize; k++) dest.setComponent(to, k, attr.getComponent(from, k));
    cut.setAttribute(name, dest);
  }
  trimmed.set(src, cut);
  return cut;
}
function trimSuit(mesh: T.SkinnedMesh, oguri: boolean) {
  const src = mesh.geometry;
  const cut = cutTemplate(src, oguri).clone();
  mesh.geometry = cut;
  return () => {
    mesh.geometry = src;
    cut.dispose();
  };
}

const { smoothstep, lerp, clamp } = T.MathUtils;

// Fit a single draw to the original animation skeleton. The two files have
// different units and arm poses. Each input joint is taken from the untouched
// bind rig, so changing a garment mid-stride cannot bake the current frame.
export function createTrialOutfit(
  scene: T.Object3D,
  id: Model,
  source: T.Object3D,
  look: ExplorerAppearance,
  bindScene: T.Object3D,
) {
  if (!hasTrialOutfit(look)) return;
  const oguri = id === "oguri";
  const body = scene.getObjectByName(oguri ? "Object_710" : "Object_7");
  const rest = body && bindScene.getObjectByName(body.name);
  if (!(body instanceof T.SkinnedMesh) || !(rest instanceof T.SkinnedMesh)) return;
  function joint(a: string, o: string, side = "") {
    const name = (oguri ? o + (side ? "_" + side[0] : "") : "mixamorig" + side + a) + "_";
    const idx = restRig.bones.findIndex((b) => b.name.startsWith(name));
    if (idx < 0) throw new Error("Missing outfit joint " + name);
    return {
      idx,
      p: new T.Vector3().setFromMatrixPosition(restRig.boneInverses[idx]!.clone().invert()),
    };
  }
  const restRig = rest.skeleton;
  const hips = joint("Hips", "Hip"),
    waist = joint("Spine", "Waist"),
    spine = joint("Spine1", "Spine"),
    chest = joint("Spine2", "Chest"),
    neck = joint("Neck", "Neck");
  const limbs = ["Right", "Left"].map((side) => ({
    arm: joint("Arm", "Arm", side),
    elbow: joint("ForeArm", "Elbow", side),
    wrist: joint("Hand", "Wrist", side),
    thigh: joint("UpLeg", "Thigh", side),
    knee: joint("Leg", "Knee", side),
    ankle: joint("Foot", "Ankle_offset", side),
  }));
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [],
    weights: number[] = [],
    bones: number[] = [];
  const width = oguri ? 0.558 : 7.19;
  const q = new T.Vector3(),
    axis = new T.Vector3();
  const skin = new T.Color(oguri ? "#ffe7e2" : "#ffe6d0");
  type Joint = ReturnType<typeof joint>;
  function put(c: T.Color, a: Joint, b = a, t = 0) {
    positions.push(q.x, q.y, q.z);
    colors.push(c.r, c.g, c.b);
    bones.push(a.idx, b.idx, 0, 0);
    weights.push(1 - t, t, 0, 0);
  }
  function fit(
    x: number,
    y: number,
    z: number,
    c: T.Color,
    slot: Slot,
    sleeve: boolean,
    side = x > 0 ? 1 : -1,
  ) {
    const { arm, elbow, wrist, thigh, knee, ankle } = limbs[side > 0 ? 1 : 0]!;
    if (slot === "top" && sleeve) {
      const t = (1.5 - y) / 0.503;
      const s = clamp(t * 2, 0, 1);
      const u = Math.max(0, t * 2 - 1);
      q.lerpVectors(arm.p, elbow.p, t < 0 ? t * 1.4 : s);
      if (u > 0) q.lerpVectors(elbow.p, wrist.p, u);
      axis
        .subVectors(elbow.p, arm.p)
        .normalize()
        .lerp(forearm.subVectors(wrist.p, elbow.p).normalize(), smoothstep(t, 0.32, 0.68))
        .normalize();
      const dx = (x - side * lerp(0.288, 0.328, t)) * width * 0.91;
      q.x -= axis.y * dx;
      q.y += axis.x * dx;
      q.z += z * width * 0.91;
      if (t < 0.1) put(c, chest, arm, smoothstep(t, -0.17, 0.1));
      else if (t > 0.85) put(c, elbow, wrist, smoothstep(t, 0.85, 1.08));
      else put(c, arm, elbow, smoothstep(t, 0.36, 0.64));
    } else if (slot === "top") {
      const t = (y - 0.99) / 0.616;
      q.lerpVectors(hips.p, neck.p, t);
      q.x += x * width * (1 - 0.095 * Math.sin(Math.PI * clamp(t * 1.36, 0, 1)));
      q.z += z * width;
      if (t < 0.26) put(c, hips, waist, smoothstep(t, 0, 0.26));
      else if (t < 0.54) put(c, waist, spine, smoothstep(t, 0.26, 0.54));
      else if (t < 0.83) put(c, spine, chest, smoothstep(t, 0.54, 0.83));
      else put(c, chest, neck, smoothstep(t, 0.94, 1.17));
    } else if (slot === "footwear") {
      q.copy(ankle.p);
      q.x += (x - side * 0.126) * width * 0.91;
      q.y = (oguri ? 0 : -0.08) + (y - 0.036) * width;
      q.z += (z + 0.019) * width * 1.15;
      put(c, ankle);
    } else {
      if (y > 0.57) q.lerpVectors(knee.p, thigh.p, (y - 0.57) / 0.36);
      else {
        q.lerpVectors(ankle.p, knee.p, (y - 0.18) / 0.39);
        if (y < 0.35)
          q.y = lerp(
            (oguri ? 0.029 : 0.25) + Math.max(y - 0.092, 0) * width,
            q.y,
            smoothstep(y, 0.16, 0.35),
          );
      }
      const high = smoothstep(y, 0.78, 0.96);
      q.x = lerp(q.x + (x - side * 0.126) * width, x * width, high);
      q.z = lerp(q.z, hips.p.z, high) + z * width * 1.08;
      if (y > 0.93) q.y = lerp(thigh.p.y, hips.p.y, (y - 0.93) / 0.06);
      if (y > 0.75) put(c, thigh, hips, smoothstep(y, 0.77, 1));
      else if (y < 0.34) put(c, ankle, knee, smoothstep(y, 0.15, 0.31));
      else put(c, knee, thigh, smoothstep(y, 0.48, 0.66));
    }
  }
  const forearm = new T.Vector3();
  sourceGroups(source).forEach((group) => {
    const data = group.userData;
    const slot = data["wardrobeSlot"] as Slot;

    if (data["wardrobeId"] !== look[slot] && !data["wardrobeVariants"]?.includes(look[slot]))
      return;
    if (data["builtinNeck"] && look.neck !== "none") return;
    const sleeve = /Arm|Elbow/.test(group.name);
    group.traverse((mesh) => {
      if (!(mesh instanceof T.Mesh) || Array.isArray(mesh.material)) return;
      // The skirt group shares leggings across cuts. Its inner pleats
      // belong only to the original skirt, never layer them on variants.
      if (mesh.userData["wardrobeId"] && mesh.userData["wardrobeId"] !== look[slot]) return;
      const mat = mesh.material;
      const color =
        mat.name === "skin"
          ? skin
          : new T.Color(
              look.colors[(mat.userData["dye"] ?? mat.name) as keyof typeof look.colors] ??
                mat.color,
            );
      const coords = standingPositions(mesh);
      const start = positions.length / 3;
      // A flared cuff can cross the centre line. Keep those vertices on
      // their own leg throughout a stride, using the source bone as a guide.
      const skinIndex = mesh.geometry.getAttribute("skinIndex");
      const sock = /^(Left|Right)Sock/.test(mesh.name);
      const print = mesh.name.endsWith("_SkullPrint");
      for (let i = 0; i < coords.length; i += 3) {
        let side;
        if (slot === "bottom" && mesh instanceof T.SkinnedMesh && coords[i + 1]! < 0.78) {
          const jointName = mesh.skeleton.bones[skinIndex.getX(i / 3)]?.name;
          if (jointName?.startsWith("Left")) side = -1;
          else if (jointName?.startsWith("Right")) side = 1;
        }
        let y = coords[i + 1]!;
        if (data["builtinNeck"]) y = 1.52 + 0.6 * (y - 1.52);
        let z = coords[i + 2]!;
        if (print) z += 0.012;
        if (sock) {
          const cx = coords[i]! < 0 ? -0.126 : 0.126;
          fit(cx + (coords[i]! - cx) * 1.08, y, z * 1.1, color, slot, sleeve, side);
        } else fit(coords[i]!, y, z, color, slot, sleeve, side);
      }
      const idx = mesh.geometry.index;
      for (let i = 0; i < (idx?.count ?? coords.length / 3); i++)
        indices.push(start + (idx ? idx.getX(i) : i));
    });
  });
  // Original sleeves end before the hand pivot. Bridge that small gap,
  // sharing weight with the hand so bent wrists remain continuous.
  for (const side of [-1, 1]) {
    const offset = positions.length / 3;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 12; j++) {
        const y = 1.058 - i * 0.053;
        const angle = (j * Math.PI) / 6;
        const radius = i === 2 ? 0.039 : 0.055;
        fit(
          side * (0.328 + (1 - y) * 0.08) + Math.cos(angle) * radius,
          y,
          Math.sin(angle) * radius,
          skin,
          "top",
          true,
        );
        if (i > 0) {
          const a = offset + (i - 1) * 12 + j,
            b = offset + (i - 1) * 12 + ((j + 1) % 12);
          indices.push(a, b, a + 12, b, b + 12, a + 12);
        }
      }
  }
  // Bridge the standing collar to the head with a short flexible neck.
  const base = positions.length / 3;
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 16; j++) {
      const angle = (j * Math.PI) / 8,
        radius = width * (i === 0 ? 0.1 : 0.082);
      q.copy(neck.p);
      q.x += Math.cos(angle) * radius;
      q.z += Math.sin(angle) * radius;
      q.y += width * (i * 0.13 - 0.115);
      put(skin, chest, neck, i === 0 ? 0.3 : 1);
      if (i > 0) {
        const a = base + (i - 1) * 16 + j,
          b = base + (i - 1) * 16 + ((j + 1) % 16);
        indices.push(a, a + 16, b, b, a + 16, b + 16);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(bones, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const garment = new T.SkinnedMesh(g, material);
  garment.name = "SharedOutfit";
  garment.bind(body.skeleton, body.bindMatrix);
  garment.castShadow = true;
  garment.frustumCulled = false;
  body.parent!.add(garment);
  const restore = [trimSuit(body, oguri)];
  const second = oguri && scene.getObjectByName("Object_711");
  if (second instanceof T.SkinnedMesh) restore.push(trimSuit(second, oguri));
  return () => {
    garment.removeFromParent();
    g.dispose();
    material.dispose();
    restore.forEach((fn) => fn());
  };
}
