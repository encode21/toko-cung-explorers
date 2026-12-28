// node --import tsx art/world/mall.mjs — bake the existing wardrobe into static window displays.
import { readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { MeshoptSimplifier } from "meshoptimizer";
import { displays } from "../../src/game/mall/layout.ts";
import {
  createExplorerRig,
  EXPLORER_URL,
  EXPLORER_SCALE,
} from "../../src/game/avatar/explorer-rig.ts";
import { DEFAULT_EXPLORER } from "../../src/identity/explorer.ts";
import { WARDROBE } from "../../src/identity/wardrobe.ts";

await MeshoptSimplifier.ready;
const data = await readFile("public" + EXPLORER_URL);
const asset = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), "");
const rig = createExplorerRig(asset.scene, []);
const scene = new T.Group();
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
const palette = [
  "#ff6359",
  "#2055ac",
  "#ffd46a",
  "#6b438b",
  "#12a997",
  "#ff79a3",
  "#344351",
  "#a04c30",
];
for (const [index, { x, y, z, yaw, stand, id }] of displays.entries()) {
  const slot = id.startsWith("hair:") ? "hair" : WARDROBE.find((w) => w.id === id).slot;
  const full = slot === "top" || slot === "bottom";
  const tint = palette[index % palette.length];
  const face = slot === "hair" || ["headwear", "hairDecoration", "eyewear", "audio"].includes(slot);
  const look = {
    ...DEFAULT_EXPLORER,
    back: "none",
    headwear: "none",
    top: "tshirt",
    [slot]: id,
    colors: {
      ...DEFAULT_EXPLORER.colors,
      skin: "#e6ded2",
      jacket: tint,
      trim: palette[(index + 2) % palette.length],
      backpack: tint,
      shoes: slot === "footwear" ? tint : "#293649",
      accessory: slot === "neck" ? "#ecae49" : tint,
      hair: slot === "hair" ? palette[(index + 1) % palette.length] : "#482834",
    },
  };
  rig.apply(look, false, { hair: slot === "hair" ? id.slice(5) : "short", expression: "smile" });
  rig.scene.updateMatrixWorld(true);
  const positions = [],
    colors = [],
    indices = [];
  const v = new T.Vector3(),
    color = new T.Color();
  rig.scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    const head = o.name === "Head_skin";
    const hair = o.name.startsWith("Hair");
    if (full) {
      if ((o.parent.name.startsWith("Head") && !head) || hair || /Brow|Iris|Blush|Eye/.test(o.name))
        return;
    } else if (!(
      (face && head) ||
      (slot === "hair" && hair) ||
      o.parent.name === id ||
      o.parent.userData.wardrobeId === id ||
      o.name.startsWith(id + "_")
    ))
      return;
    const g = o.geometry,
      vertices = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < vertices.length / 3; i++)
      o.getVertexPosition(i, v)
        .applyMatrix4(o.matrixWorld)
        .toArray(vertices, 3 * i);
    const faces = g.index
      ? new Uint32Array(g.index.array)
      : Uint32Array.from({ length: vertices.length / 3 }, (_, i) => i);
    const [reduced] = MeshoptSimplifier.simplify(
      faces,
      vertices,
      3,
      Math.min(faces.length, Math.max(48, Math.floor(faces.length * (full ? 0.035 : 0.07)) * 3)),
      0.09,
      ["Permissive"],
    );
    const remap = new Map();
    for (const i of reduced) {
      if (!remap.has(i)) {
        remap.set(i, positions.length / 3);
        positions.push(...vertices.subarray(i * 3, i * 3 + 3));
        color.copy(o.material.color);
        if (o.material.vertexColors && g.attributes.color)
          color.multiply(new T.Color().fromBufferAttribute(g.attributes.color, i));
        if (head) color.set("#f2e7d8");
        colors.push(...color.toArray());
      }
      indices.push(remap.get(i));
    }
  });
  if (!positions.length) throw new Error(id);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeBoundingBox();
  const bounds = g.boundingBox,
    center = bounds.getCenter(new T.Vector3());
  const scale = full
    ? EXPLORER_SCALE
    : Math.min(1.55, 0.84 / Math.max(bounds.max.y - bounds.min.y, bounds.max.x - bounds.min.x));
  g.translate(-center.x, -bounds.min.y, -center.z);
  g.scale(scale, scale, scale);
  g.rotateY(yaw + (slot === "back" ? Math.PI : 0));
  g.translate(x, y + stand, z);
  g.computeVertexNormals();
  scene.add(new T.Mesh(g, material));
}
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const binary = await new GLTFExporter().parseAsync(scene, { binary: true });
const work = await mkdtemp(join(tmpdir(), "mall-"));
try {
  const file = join(work, "mall.glb");
  await writeFile(file, Buffer.from(binary));
  const run = (args) =>
    execFileSync("node_modules/.bin/gltf-transform", args, { stdio: "inherit" });
  run(["join", file, file]);
  run(["meshopt", file, "public/assets/world/cung-mall.glb", "--level", "high"]);
} finally {
  await rm(work, { recursive: true });
}
