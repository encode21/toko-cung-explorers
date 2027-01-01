import { senjaFit } from "./senja-outfit";
import { createSkirt, outerSkirt } from "./trial-skirt.ts";
import { applyPrints, designFor, drawCollection, type Fabrics } from "./collection-mesh";
import { appendPlayerBody } from "./player-body.ts";
import * as T from "three";
import { lightCharacterMaterial } from "./trial-lighting";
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

// The suit, ears and old hands share primitives. Keep the face details
// for both layers, but retain the sewn-in costume only in starter mode.
const trimmed = [
  new WeakMap<T.BufferGeometry, T.BufferGeometry>(),
  new WeakMap<T.BufferGeometry, T.BufferGeometry>(),
];
function cutTemplate(src: T.BufferGeometry, oguri: boolean, stock: boolean) {
  const cache = trimmed[stock ? 1 : 0]!;
  const cached = cache.get(src);
  if (cached) return cached;
  const pos = src.getAttribute("position");
  const index = src.index!;
  const keep = (i: number) => {
    const x = Math.abs(pos.getX(i)),
      y = pos.getY(i);
    if (!stock) return y > (oguri ? 1.397 : 16.59);
    return !(oguri ? x > 0.54 : x > 4.8 && x - (y - 12.81) * 0.57 > 5.41);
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
  if (stock) fitStarter(cut, oguri);
  cache.set(src, cut);
  return cut;
}
// In the starter suit even the midriff shares the cloth atlas. Morph
// contiguous triangles in bind space, keeping the collar, shoe soles and
// wrists pinned. Distances below are metres in the standing reference.
function fitStarter(geometry: T.BufferGeometry, female: boolean) {
  const pos = geometry.getAttribute("position");
  const unit = female ? 1.11755 : 0.0916;
  const axis = female ? -0.043 : 0.028;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * unit,
      y = pos.getY(i) * unit,
      z = pos.getZ(i) * unit - axis;
    const core =
      (1 - smoothstep(Math.abs(x), 0.142, 0.225)) *
      smoothstep(y, 0.78, 1) *
      (1 - smoothstep(y, 1.39, 1.475));
    const waist = 1 - smoothstep(Math.abs(y - 1.185), 0.02, 0.156);
    const hips = 1 - smoothstep(y, 1.045, 1.188);
    const widen = female ? lerp(0.055, 0.092, hips) : lerp(0.07, 0.012, hips);
    const scale = core * lerp(widen, female ? 0.05 : 0.145, waist);
    pos.setX(i, (x * (1 + scale)) / unit);
    pos.setZ(i, (axis + z * (1 + scale * 0.55)) / unit);
  }
}
// The replacement geometry contains only immutable bind attributes. All
// clones of the same asset can share one GPU buffer until the last unmount.
const cutUsers = new WeakMap<T.BufferGeometry, number>();
function trimSuit(mesh: T.SkinnedMesh, oguri: boolean, stock: boolean) {
  const src = mesh.geometry;
  const cut = cutTemplate(src, oguri, stock);
  cutUsers.set(cut, (cutUsers.get(cut) ?? 0) + 1);
  mesh.geometry = cut;
  return () => {
    mesh.geometry = src;
    const remaining = (cutUsers.get(cut) ?? 1) - 1;
    cutUsers.set(cut, remaining);
    if (!remaining) cut.dispose();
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
  night = { value: 0 },
  fabrics: Fabrics = {},
) {
  if (!hasTrialOutfit(look)) return;
  return dress(scene, id, source, look, bindScene, night, fabrics);
}
export function attachStarterBody(
  scene: T.Object3D,
  id: Model,
  look: ExplorerAppearance,
  bindScene: T.Object3D,
  night = { value: 0 },
) {
  if (hasTrialOutfit(look)) return;
  return dress(scene, id, null, look, bindScene, night);
}
function dress(
  scene: T.Object3D,
  id: Model,
  source: T.Object3D | null,
  look: ExplorerAppearance,
  bindScene: T.Object3D,
  night: { value: number },
  fabrics: Fabrics = {},
) {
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
    skinMask: number[] = [],
    indices: number[] = [],
    weights: number[] = [],
    bones: number[] = [];
  const width = oguri ? 0.558 : 7.19;
  // Apply each profile to all layers, including embroidery and prints.
  // The waist and shoulders follow the studio model, with ease for sleeves.
  const hipWidth = oguri ? 1.13 : 1.04;
  const hipDepth = oguri ? 1.1 : 1.06;
  const midi = look.bottom === "senja-bottom";
  const skirt = createSkirt(hips, limbs, width, midi);
  const q = new T.Vector3(),
    axis = new T.Vector3();
  const skin = new T.Color(look.colors.skin);
  type Joint = ReturnType<typeof joint>;
  function put(c: T.Color, a: Joint, b = a, t = 0, shade = 1) {
    positions.push(q.x, q.y, q.z);
    colors.push(c.r * shade, c.g * shade, c.b * shade);
    skinMask.push(c === skin ? 1 : 0);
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
    outer = oguri &&
      slot === "bottom" &&
      y > 0.55 &&
      (look.bottom === "toko-cung-starter-bottom" || look.bottom === "mampang-65-bottom"),
  ) {
    const { arm, elbow, wrist, thigh, knee, ankle } = limbs[side > 0 ? 1 : 0]!;
    if (slot === "top" && look.top === "senja-top")
      return senja!.blouse(x, y, z, c, arm, elbow, wrist);
    if (slot === "footwear" && look.footwear === "senja-footwear")
      return senja!.boot(x, y, z, c, knee, ankle);
    if (slot === "top" && sleeve) {
      // Ease just the striped cuff back from the base of the thumb.
      if (!oguri && look.top === "gloomy-hoodie" && c !== skin)
        y += 0.04 * smoothstep(1.2 - y, 0, 0.18);
      // Bias the outer seam down and the inner seam into the clavicle.
      // Shape just the cap; preserve the cuff position and the print UV.
      const lateral = side * x - 0.288;
      const shoulder = smoothstep(y, 1.412, 1.545);
      if (look.top !== "forest-dress") {
        const drop = tailored
          ? oguri
            ? 0.02
            : 0.004
          : look.top === "oasis-bodice"
            ? 0.024
            : 0.032;
        y -= shoulder * (drop + Math.max(0, lateral) * (tailored ? 0.09 : 0.19));
        x -= side * shoulder * (tailored ? 0.008 : 0.016);
      }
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
      const draped = look.top === "forest-dress" || look.top === "oasis-bodice";
      const ease = draped
        ? smoothstep(y, 1.16, 1.32)
        : tailored
          ? 0.75 * smoothstep(y, 1.15, 1.27)
          : 0;
      const radius = width * (tailored ? 1 : 0.91 + ease * 0.13);
      const dx =
        (x - side * lerp(0.288, 0.328, t) + side * ease * (oguri ? 0.036 : 0.026)) * radius;
      if (tailored) {
        // Keep the cuff round even when the forearm points forward.
        cross.set(-axis.y, axis.x, 0).normalize();
        depth.crossVectors(axis, cross).normalize();
        q.addScaledVector(cross, dx).addScaledVector(depth, z * radius);
      } else {
        q.x -= axis.y * dx;
        q.y += axis.x * dx;
        q.z += z * radius;
      }
      if (t < 0.1) put(c, chest, arm, smoothstep(t, -0.17, 0.1));
      else if (t > 0.85) put(c, elbow, wrist, smoothstep(t, 0.85, tailored ? 1.05 : 1.08));
      else put(c, arm, elbow, smoothstep(t, 0.36, 0.64));
    } else if (slot === "top") {
      const t = (y - 0.99) / 0.616;
      q.lerpVectors(hips.p, neck.p, t);
      const waistMix = smoothstep(t, 0, 0.32),
        chestMix = smoothstep(t, 0.32, 0.68);
      const across = lerp(
        lerp(hipWidth, oguri ? 0.84 : 0.9, waistMix),
        oguri ? 0.98 : 1.075,
        chestMix,
      );
      const deep = lerp(
        lerp(hipDepth, oguri ? 0.9 : 0.94, waistMix),
        oguri ? 1.08 : 1.06,
        chestMix,
      );
      // The collection already has a shaped waist. Applying the original
      // dress taper here would pinch tees in the middle a second time.
      const shoulderMix = smoothstep(t, 0.8, 1);
      const ease = tailored ? smoothstep(t, 0.14, 0.38) : 0;
      q.x += x * width * lerp(across, 1, Math.max(ease, shoulderMix));
      q.z += z * width * lerp(deep, 1, Math.max(ease, shoulderMix));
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
      const high = tailored ? smoothstep(y, 0.73, 0.8) : smoothstep(y, 0.78, 0.96);
      const sx = lerp(1, hipWidth, smoothstep(y, 0.59, 0.94));
      const sz = lerp(1, hipDepth, smoothstep(y, 0.59, 0.94));
      q.x = lerp(q.x + (x - side * 0.126) * width * sx, x * width * sx, high);
      q.z = lerp(q.z, hips.p.z, high) + z * width * 1.08 * sz;
      if (y > 0.93) q.y = lerp(thigh.p.y, hips.p.y, (y - 0.93) / 0.06);
      if (look.footwear === "senja-footwear" && y < 0.41 && !outer && !midi) {
        const tuck = 1 - smoothstep(y, 0.312, 0.41);
        const mid = (q.y - ankle.p.y) / (knee.p.y - ankle.p.y);
        const belt = lerp(ankle.p.z, knee.p.z, mid);
        q.x = lerp(q.x, lerp(ankle.p.x, knee.p.x, mid), tuck * 0.5);
        q.z = lerp(q.z, belt, tuck * 0.52);
      }
      if (outer || midi) {
        q.x = x * width * sx;
        q.z = hips.p.z + z * width * 1.08 * sz;
        skirt.add(positions.length / 3, x, y, z);
        put(c, hips);
        return;
      }
      if (y > 0.75) {
        // Matching points along the fly and the back seam must move with
        // the same bone, even as the two thighs move in opposite directions.
        const seam = tailored
          ? (1 - smoothstep(Math.abs(x), 0, 0.075)) * smoothstep(y, 0.73, 0.8)
          : 0;
        put(c, thigh, hips, Math.max(seam, smoothstep(y, 0.77, 1)));
      } else if (y < 0.34) put(c, ankle, knee, smoothstep(y, 0.15, 0.31));
      else put(c, knee, thigh, smoothstep(y, 0.48, 0.66));
    }
  }
  const forearm = new T.Vector3(),
    cross = new T.Vector3(),
    depth = new T.Vector3();
  const tailored =
    !!source &&
    !!(designFor(look, "top") || designFor(look, "bottom") || designFor(look, "footwear"));
  const senja =
    look.top === "senja-top" || look.footwear === "senja-footwear"
      ? senjaFit(oguri, width, q, put, hips, waist, spine, chest, neck)
      : undefined;
  const fabricUV: number[] = [],
    slots: number[] = [];
  const collection = source && drawCollection(look, oguri, skin, fit, indices, fabricUV, slots);
  if (source && !collection)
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
        const outer = slot === "bottom" && outerSkirt(mesh.name);
        const mat = mesh.material;
        if (mat.name === "skin" && (slot === "top" || mesh.name.endsWith("Knee_skin"))) return;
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
          } else fit(coords[i]!, y, z, color, slot, sleeve, side, outer);
        }
        const idx = mesh.geometry.index;
        for (let i = 0; i < (idx?.count ?? coords.length / 3); i++)
          indices.push(start + (idx ? idx.getX(i) : i));
      });
    });
  const lining = new T.Color("#262237");
  appendPlayerBody(
    restRig,
    oguri,
    source ? look : null,
    indices,
    !!collection,
    (x, y, z, a, b, t, shade, height, sock, lined) => {
      // Taper the hidden end of the calf into the sock. Centre the taper on
      // the shin so wide builds and bent knees keep the same cuff alignment.
      if (sock > 0) {
        const { ankle, knee } = limbs[x > 0 ? 1 : 0]!;
        const inset = sock === 180 ? 265 : sock === 278 ? 378 : sock === 165 ? 270 : 164;
        const keep = lerp(0.6, 1, smoothstep(height, inset - 64, inset + 18));
        const u = clamp((y - ankle.p.y) / (knee.p.y - ankle.p.y), 0, 1);
        x = lerp(lerp(ankle.p.x, knee.p.x, u), x, keep);
        z = lerp(lerp(ankle.p.z, knee.p.z, u), z, keep);
      }
      if (collection && height >= 1480)
        z = lerp(neck.p.z, z, Math.min(1, 0.58 + (height - 1480) / 78));
      if (lined) {
        const taper = smoothstep(height, 720, 936);
        x *= 1 - (midi ? 0.34 : 0.17) * taper;
        z = lerp(hips.p.z, z, 0.92 - (midi ? 0.26 : 0.19) * taper);
      }
      const i = positions.length / 3;
      positions.push(x, y, z);
      const tone = lined ? lining : skin;
      colors.push(tone.r * shade, tone.g * shade, tone.b * shade);
      skinMask.push(lined ? 0 : 1);
      bones.push(a, b, 0, 0);
      weights.push(1 - t, t, 0, 0);
      return i;
    },
  );
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(bones, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setAttribute("outfitSkin", new T.Uint8BufferAttribute(skinMask, 1));
  if (collection) {
    // Head, neck and hands share this draw but are never printed or sold.
    const uv = new Float32Array(positions.length);
    uv.set(fabricUV);
    const tags = new Uint8Array(skinMask.length);
    tags.set(slots);
    g.setAttribute("fabricUV", new T.BufferAttribute(uv, 3));
    g.setAttribute("garmentSlot", new T.BufferAttribute(tags, 1));
  }
  g.setIndex(indices);
  g.computeVertexNormals();
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  lightCharacterMaterial(material, night);
  if (collection) applyPrints(material, fabrics);
  const garment = new T.SkinnedMesh(g, material);
  garment.name = "SharedOutfit";
  garment.bind(body.skeleton, body.bindMatrix);
  skirt.attach(garment);
  garment.castShadow = true;
  garment.frustumCulled = false;
  body.parent!.add(garment);
  const restore = [trimSuit(body, oguri, !source)];
  const second = oguri && scene.getObjectByName("Object_711");
  if (second instanceof T.SkinnedMesh) restore.push(trimSuit(second, oguri, !source));
  return () => {
    garment.removeFromParent();
    g.dispose();
    material.dispose();
    restore.forEach((fn) => fn());
  };
}
