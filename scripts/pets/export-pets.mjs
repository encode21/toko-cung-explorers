import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Document, NodeIO } from "@gltf-transform/core";
import {
  EXTMeshoptCompression,
  KHRMaterialsUnlit,
  KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import { Matrix4, Vector3, Quaternion } from "three";
import { companionRig } from "../../src/game/pets/companion.ts";
import { mountType } from "../../src/game/pets/ride.ts";
import { bakedSurfaces } from "../../src/game/pets/pieces.ts";
import { prepare, optimizeGeometry, sourceIndices } from "./geometry.mjs";
import { dogCoats } from "../../src/game/pets/dogCoats.ts";
import { catCoats } from "../../src/game/pets/catCoats.ts";
import { deformers } from "../../src/game/pets/pet-deform.ts";
import { converted, petFile, coatFile } from "../../src/game/pets/pet-files.ts";

const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMaterialsUnlit, KHRMeshQuantization])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const identity = new Matrix4();
const quant = (n, scale) => Math.round(n * scale) / scale;
const getNodes = (root) => {
  const a = [];
  root.traverse((o) => a.push(o));
  return a;
};
const signature = (g) => {
  const hash = createHash("sha256");
  for (const a of [
    g.index,
    ...Object.values(g.attributes),
    ...Object.values(g.morphAttributes).flat(),
  ])
    if (a) hash.update(a.array);
  return hash.digest("hex");
};

// Model configurations share the same buffers. A collar or a different gripping
// hand splits only the affected batch. Each scene has its own joint mapping.
function collect(kind, stage, palette) {
  const coats = kind === "kucing" ? catCoats : dogCoats[kind];
  const count = stage === 3 && mountType(kind) ? 4 : 2;
  const unique = new Map(),
    modes = [];
  for (let mode = 0; mode < count; mode++) {
    const make = (coat) => companionRig(kind, stage, (mode % 2) + 1, mode >= 2, coat);
    const rig = make(0);
    rig.root.updateMatrixWorld(true);
    const nodes = getNodes(rig.root);
    const alts = coats?.slice(1).map((_, i) => make(i + 1)) ?? [];
    const surfaces = alts.map((r) => getNodes(r.root));
    const scale = rig.root.scale.x;
    const parts = [];
    const occurrences = new Map();
    for (const [index, mesh] of nodes.entries()) {
      if (!mesh.isMesh || !bakedSurfaces.has(mesh.geometry)) continue;
      let visible = true;
      for (let parent = mesh; parent; parent = parent.parent) visible &&= parent.visible;
      if (!visible) continue;
      const flex = deformers.has(mesh);
      const geometry = flex ? mesh.geometry.clone() : mesh.geometry;
      const shades = surfaces.map((list) => list[index].geometry);
      for (const g of shades)
        if (
          !geometry.attributes.position.array.every((x, j) => x === g.attributes.position.array[j])
        )
          throw new Error("Coat topology mismatch");
      const mirrored = mesh.matrixWorld.determinant() < 0;
      const key = [mirrored, ...[geometry, ...shades].map(signature)].join("-");
      const n = occurrences.get(key) ?? 0;
      occurrences.set(key, n + 1);
      const id = key + "-" + n;
      const drivers = mesh.isSkinnedMesh
        ? mesh.skeleton.bones.map((b) => nodes.indexOf(b))
        : [index];
      const inverse = mesh.isSkinnedMesh
        ? mesh.skeleton.boneInverses.map((m) => m.clone().multiply(mesh.bindMatrix))
        : [identity];
      if (drivers.includes(-1)) throw new Error("Unattached joint");
      let part = unique.get(id);
      if (!part) {
        const paint = [];
        if (shades.length) {
          const rgb = (a, i) =>
            [0, 1, 2].map((k) =>
              Math.round(65535 * Math.min(1, Math.max(0, a.getComponent(i, k)))),
            );
          for (let v = 0; v < geometry.attributes.position.count; v++) {
            const colors = shades.map((g) => rgb(g.attributes.color, v));
            const base = rgb(geometry.attributes.color, v);
            if (colors.every((c) => c.every((x, k) => x === base[k]))) {
              paint.push(0);
              continue;
            }
            const row = colors.flat().join(",");
            let id = palette.get(row);
            if (!id) {
              id = palette.size + 1;
              if (id > 65535) throw new Error("Coat palette overflow");
              palette.set(row, id);
            }
            paint.push(id);
          }
        }
        part = {
          geometry,
          mirrored,
          material: mesh.material,
          drivers: new Map(),
          inverse,
          flex,
          paint,
          morph: !!geometry.morphAttributes.position,
        };
        unique.set(id, part);
      }
      part.drivers.set(mode, { drivers, index });
      parts.push(part);
    }
    for (const alt of alts) alt.dispose();
    rig.animate(0, 0, { speed: 0, happy: Infinity, roll: 0, sit: 0 });
    rig.root.scale.setScalar(1);
    rig.root.updateMatrixWorld(true);
    modes.push({ rig, nodes, scale, parts });
  }
  const groups = new Map();
  let i = 0;
  for (const part of unique.values()) {
    const key =
      [...part.drivers.keys()].join(",") +
      "-" +
      part.material.uuid +
      (part.morph || part.flex ? "-stream" + i : "");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(part);
    i++;
  }
  return { modes, groups: [...groups.values()] };
}

function compile(kind, stage, { groups, modes }, lod) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  const unlit = doc.createExtension(KHRMaterialsUnlit);
  const accessor = (type, data, norm = false) =>
    doc.createAccessor().setType(type).setArray(data).setNormalized(norm).setBuffer(buffer);
  const mats = new Map();
  const batches = groups.map((group, i) => {
    const { material: surface, morph, flex } = group[0];
    let mat = mats.get(surface);
    if (!mat) {
      mat = doc
        .createMaterial("Fur" + mats.size)
        .setRoughnessFactor(surface.roughness ?? 1)
        .setMetallicFactor(surface.metalness ?? 0);
      if (surface.isMeshBasicMaterial) mat.setExtension("KHR_materials_unlit", unlit.createUnlit());
      mats.set(surface, mat);
    }
    const primitive = doc.createPrimitive().setMaterial(mat);
    const positions = [],
      normals = [],
      colors = [],
      joints = [],
      weights = [],
      indices = [],
      inverses = [];
    const offsets = [],
      tilts = [],
      paint = [],
      uv = [];
    const ratio = (
      ["pegasus", "oyen", "persia", "kucing"].includes(kind)
        ? [0.66, 0.25, 0.085]
        : kind === "gorila"
          ? [0.78, 0.29, 0.095]
          : [0.84, 0.34, 0.115]
    )[lod];
    for (const part of group) {
      const geo = optimizeGeometry(
        part.geometry,
        part.geometry.attributes.uv && lod === 0 ? 0.98 : ratio,
      );
      if (geo.attributes.uv) {
        const { data, width, height } = surface.map.image;
        const attr = geo.attributes.uv;
        for (let j = 0; j < attr.count; j++) {
          const u = attr.getX(j),
            v = attr.getY(j);
          uv.push(u, v);
          // A standalone GLB viewer can use the painted approximation. The game
          // restores the original, shared high-resolution DataTexture on these UVs.
          const px =
            (Math.min(width - 1, Math.floor(u * width)) +
              width * Math.min(height - 1, Math.floor(v * height))) *
            4;
          for (let k = 0; k < 3; k++) {
            const s = data[px + k] / 255;
            geo.attributes.color.setComponent(
              j,
              k,
              s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4,
            );
          }
        }
      }
      if (part.paint.length) for (const v of sourceIndices(geo)) paint.push(part.paint[v]);
      const { position, normal, color, skinIndex, skinWeight } = geo.attributes;
      const base = positions.length / 3,
        first = inverses.length;
      for (let j = 0; j < position.count; j++) {
        for (let k = 0; k < 3; k++) {
          positions.push(quant(position.getComponent(j, k), 131072));
          normals.push(Math.round(127 * normal.getComponent(j, k)));
          colors.push(Math.round(65535 * Math.min(1, Math.max(0, color.getComponent(j, k)))));
        }
        let total = 0,
          max = 0;
        for (let k = 0; k < 4; k++) {
          const w = skinWeight ? skinWeight.getComponent(j, k) : Number(!k);
          joints.push(first + (skinIndex?.getComponent(j, k) ?? 0));
          const n = Math.round(w * 65535);
          weights.push(n);
          total += n;
          if (n > weights[4 * (base + j) + max]) max = k;
        }
        weights[4 * (base + j) + max] += 65535 - total;
      }
      // Mirrored wings used to have their own negative object scale. WebGL
      // only flips front faces per draw, so restore that winding inside the batch.
      const faces = geo.index.array;
      for (let i = 0; i < faces.length; i += 3) {
        indices.push(
          base + faces[i],
          base + faces[i + (part.mirrored ? 2 : 1)],
          base + faces[i + (part.mirrored ? 1 : 2)],
        );
      }
      for (const m of part.inverse) inverses.push(m);
      for (const target of geo.morphAttributes.position ?? []) offsets.push(target.array);
      for (const target of geo.morphAttributes.normal ?? []) tilts.push(target.array);
    }
    primitive
      .setIndices(accessor("SCALAR", new Uint16Array(indices)))
      .setAttribute("POSITION", accessor("VEC3", new Float32Array(positions)))
      .setAttribute("NORMAL", accessor("VEC3", new Int8Array(normals), true))
      .setAttribute("COLOR_0", accessor("VEC3", new Uint16Array(colors), true))
      .setAttribute("JOINTS_0", accessor("VEC4", new Uint8Array(joints)))
      .setAttribute("WEIGHTS_0", accessor("VEC4", new Uint16Array(weights), true));
    if (uv.length) primitive.setAttribute("TEXCOORD_0", accessor("VEC2", new Float32Array(uv)));
    if (paint.some(Boolean))
      primitive.setAttribute("_PAINT", accessor("SCALAR", new Uint16Array(paint)));
    if (positions.length > 65535 * 3 || inverses.length > 255)
      throw new Error("Pet batch overflow");
    offsets.forEach((d, n) => {
      const target = doc.createPrimitiveTarget().setAttribute("POSITION", accessor("VEC3", d));
      if (tilts[n]) target.setAttribute("NORMAL", accessor("VEC3", tilts[n]));
      primitive.addTarget(target);
    });
    const mesh = doc.createMesh("Coat" + i).addPrimitive(primitive);
    if (offsets.length) mesh.setWeights(offsets.map(() => 0));
    const binds = accessor("MAT4", Float32Array.from(inverses.flatMap((m) => m.elements)));
    return { mesh, group, binds, morph, flex };
  });
  for (const [mode, { rig, nodes, scale }] of modes.entries()) {
    const scene = doc.createScene(["Follow", "Collar", "Mounted", "MountedCollar"][mode]);
    if (!mode) doc.getRoot().setDefaultScene(scene);
    const root = doc.createNode(kind).setScale([scale, scale, scale]);
    scene.addChild(root);
    const bones = new Map();
    const joint = (id) => {
      if (bones.has(id)) return bones.get(id);
      const driver = nodes[id],
        p = new Vector3(),
        q = new Quaternion(),
        s = new Vector3();
      driver.matrixWorld.decompose(p, q, s);
      const name = driver.name || driver.parent?.name || "Joint";
      const bone = doc
        .createNode(name + "_" + id)
        .setTranslation(p.toArray())
        .setScale(s.toArray())
        .setRotation(q.normalize().toArray())
        .setExtras({ driver: id });
      root.addChild(bone);
      bones.set(id, bone);
      return bone;
    };
    for (const { mesh, group, binds, morph, flex } of batches) {
      if (!group[0].drivers.has(mode)) continue;
      const skin = doc.createSkin().setInverseBindMatrices(binds);
      const ids = group.flatMap((p) => p.drivers.get(mode).drivers);
      for (const id of ids) skin.addJoint(joint(id));
      const slot = group[0].drivers.get(mode).index;
      root.addChild(
        doc.createNode(mesh.getName()).setMesh(mesh).setSkin(skin).setExtras({ slot, morph, flex }),
      );
    }
    const sockets = {};
    for (const key of ["body", "grip", "mountPoint"])
      if (rig[key]) {
        const index = nodes.indexOf(rig[key]);
        if (index >= 0) {
          sockets[key] = index;
          joint(index);
        }
      }
    scene.setExtras({ kind, stage, mode, lod, sockets, nodes: nodes.length });
  }
  return doc;
}

const requested = process.argv.slice(2);
await prepare();
for (const kind of requested.length ? requested : converted) {
  if (!converted.includes(kind)) throw new Error("Unknown procedural pet " + kind);
  const palette = new Map();
  for (const stage of [3, 0, 1, 2]) {
    const source = collect(kind, stage, palette);
    for (const lod of [0, 1, 2]) {
      const path = "public" + petFile(kind, stage, lod);
      await mkdir(path.slice(0, path.lastIndexOf("/")), { recursive: true });
      const doc = compile(kind, stage, source, lod);
      const bytes = await io.writeBinary(doc);
      await writeFile(path, bytes);
      console.log(path, bytes.length);
    }
    for (const { rig } of source.modes) rig.dispose();
  }
  if (palette.size) {
    const rows = [...palette.keys()].map((s) => s.split(",").map(Number));
    for (let i = 0; i < rows[0].length; i += 3) {
      const file = "public" + coatFile(kind, 1 + i / 3);
      await mkdir(file.slice(0, file.lastIndexOf("/")), { recursive: true });
      const data = new Uint16Array(rows.flatMap((row) => row.slice(i, i + 3)));
      await writeFile(file, data);
    }
    console.log(kind, palette.size, "swatches");
  }
}
