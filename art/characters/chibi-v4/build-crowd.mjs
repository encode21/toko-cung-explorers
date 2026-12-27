// node art/characters/chibi-v4/build-crowd.mjs, after rebuilding the player GLB or changing NPC looks.
import { readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { MeshoptSimplifier } from "meshoptimizer";
import { createExplorerRig, EXPLORER_URL } from "../../../src/game/avatar/explorer-rig.ts";
import { NPC_AVATARS, npcExplorerLook } from "../../../src/identity/characters.ts";

await MeshoptSimplifier.ready;
const data = await readFile("public" + EXPLORER_URL);
const asset = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), "");
const rig = createExplorerRig(asset.scene, []);
const scene = new T.Group();
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });

// Keep the player's pivots and tracks. Bind rigid accessories to their nearest animated parent.
const joints = new Set(asset.animations.flatMap((c) => c.tracks.map((t) => t.name.split(".")[0])));
function copyJoint(source) {
  const bone = new T.Bone();
  bone.name = source.name;
  bone.position.copy(source.position);
  bone.quaternion.copy(source.quaternion);
  bone.scale.copy(source.scale);
  source.children.filter((o) => joints.has(o.name)).forEach((o) => bone.add(copyJoint(o)));
  return bone;
}
const body = copyJoint(rig.scene.getObjectByName("Body"));
scene.add(body);
scene.updateMatrixWorld(true);
const bones = [];
body.traverse((o) => bones.push(o));
const skeleton = new T.Skeleton(bones);
const indexOf = (o) => bones.findIndex((b) => b.name === o.name);

function bake(id, look) {
  rig.apply(look.explorer, false, look);
  rig.scene.getObjectByName("VisualAge").scale.setScalar(1);
  rig.scene.updateMatrixWorld(true);
  const positions = [],
    colors = [],
    indices = [],
    weights = [],
    skin = [];
  const v = new T.Vector3();
  rig.scene.traverseVisible((o) => {
    if (!o.isMesh || /laces|Blush/.test(o.material.name)) return;
    const g = o.geometry;
    const vertices = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < vertices.length / 3; i++)
      o.getVertexPosition(i, v)
        .applyMatrix4(o.matrixWorld)
        .toArray(vertices, i * 3);
    const faces = g.index
      ? new Uint32Array(g.index.array)
      : Uint32Array.from({ length: vertices.length / 3 }, (_, i) => i);
    // Keep thin glasses and knotted closures continuous even at street distance.
    const ratio =
      (look.mascot || id.startsWith("npc-air-")) && o.name.startsWith("Hair") ? 0.14 : 0.018;
    const [reduced] = o.name.startsWith("Shopkeeper_")
      ? [faces]
      : MeshoptSimplifier.simplify(
          faces,
          vertices,
          3,
          Math.min(faces.length, Math.max(36, Math.floor(faces.length * ratio) * 3)),
          0.12,
          ["Permissive"],
        );
    let parent = o.parent;
    while (parent && !joints.has(parent.name)) parent = parent.parent;
    const joint = parent ? indexOf(parent) : 0;
    const remap = new Map();
    const color = new T.Color();
    const paint = o.material.vertexColors && g.attributes.color;
    for (const i of reduced) {
      if (!remap.has(i)) {
        remap.set(i, positions.length / 3);
        positions.push(...vertices.subarray(3 * i, 3 * i + 3));
        // Preserve painted irises and outfit details in the single crowd material.
        if (paint) color.fromBufferAttribute(paint, i).multiply(o.material.color);
        else color.copy(o.material.color);
        if (o.material.emissive) color.add(o.material.emissive);
        colors.push(...color.toArray().map((c) => Math.round(255 * Math.min(1, c))));
        if (o.isSkinnedMesh) {
          for (let k = 0; k < 4; k++) {
            skin.push(indexOf(o.skeleton.bones[g.attributes.skinIndex.getComponent(i, k)]));
            weights.push(g.attributes.skinWeight.getComponent(i, k));
          }
        } else {
          skin.push(joint, 0, 0, 0);
          weights.push(1, 0, 0, 0);
        }
      }
      indices.push(remap.get(i));
    }
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Uint8BufferAttribute(colors, 3, true));
  geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(skin, 4));
  geometry.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new T.SkinnedMesh(geometry, material);
  mesh.name = id;
  mesh.bind(skeleton);
  scene.add(mesh);
  console.log(id, indices.length / 3);
}
for (const [id, preset] of Object.entries(NPC_AVATARS)) {
  const look = npcExplorerLook(id) ?? preset;
  if (look.explorer) bake(id, look);
}

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const binary = await new GLTFExporter().parseAsync(scene, {
  binary: true,
  animations: asset.animations,
});
const work = await mkdtemp(join(tmpdir(), "npc-"));
try {
  const file = join(work, "crowd.glb");
  await writeFile(file, Buffer.from(binary));
  execFileSync(
    "node_modules/.bin/gltf-transform",
    ["meshopt", file, "public/assets/characters/crowd.glb", "--level", "high"],
    { stdio: "inherit" },
  );
} finally {
  await rm(work, { recursive: true });
}
