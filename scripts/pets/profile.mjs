// Node microbenchmark, independent from the browser frame timing suite.
import { readFile, writeFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Texture } from "three";
import sharp from "sharp";
import { kinds } from "../../src/game/pets/model.ts";

const base = process.argv.includes("--base");
const { worldPetRig } = await import(
  base ? "../../src/game/pets/companion.ts" : "../../src/game/pets/hybrid.ts"
);
const median = (s) => s.sort((a, b) => a - b)[Math.floor(s.length / 2)];
const ms = (x) => Math.round(x * 1000) / 1000;
GLTFLoader.prototype.loadAsync = async function (url) {
  const bytes = await readFile("public" + url.split("?")[0]);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => ({
    name: "local-dimensions",
    async loadTexture(i) {
      const image = parser.json.images[parser.json.textures[i].source];
      const raw = await parser.getDependency("bufferView", image.bufferView);
      const { width, height } = await sharp(Buffer.from(raw)).metadata();
      return new Texture({ width, height });
    },
  }));
  return loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
};
export function measure(root) {
  const buffers = new Set(),
    mats = new Set(),
    textures = new Set(),
    bones = new Set();
  let vertices = 0,
    triangles = 0,
    meshes = 0,
    draws = 0,
    textureBytes = 0,
    geometryBytes = 0;
  root.traverse((o) => {
    if (o.isBone) bones.add(o);
    if (!o.isMesh || !o.layers.mask) return;
    const g = o.geometry;
    vertices += g.attributes.position.count;
    triangles += (g.index ?? g.attributes.position).count / 3;
    meshes++;
    for (const a of [
      g.index,
      ...Object.values(g.attributes),
      ...Object.values(g.morphAttributes).flat(),
    ])
      if (a && !buffers.has(a.array)) {
        buffers.add(a.array);
        geometryBytes += a.array.byteLength;
      }
    for (const m of [o.material].flat()) {
      mats.add(m);
      for (const v of Object.values(m))
        if (v?.isTexture && !textures.has(v)) {
          textures.add(v);
          textureBytes +=
            (v.image?.width ?? 0) * (v.image?.height ?? 0) * 4 * (v.generateMipmaps ? 4 / 3 : 1);
        }
    }
  });
  root.traverseVisible((o) => {
    if (o.isMesh && o.layers.mask)
      draws += Array.isArray(o.material) ? o.geometry.groups.length : 1;
  });
  return {
    triangles,
    vertices,
    meshes,
    materials: mats.size,
    draws,
    bones: bones.size,
    geometryBytes,
    textureBytes: Math.round(textureBytes),
  };
}
const data = [];
for (const kind of kinds.filter((k) => !process.env.PET || k === process.env.PET)) {
  for (const distance of base ? [3] : [3, 14, 32]) {
    const pose = { distance, happy: Infinity, speed: 2.1, roll: 0, sit: 0 };
    const start = performance.now();
    const make = async () => {
      const rig = worldPetRig(kind, 3, 1);
      rig.animate(0, 0, pose);
      await rig.ready;
      rig.animate(0, 0, pose);
      return rig;
    };
    const r = await make();
    const load = ms(performance.now() - start);
    const counts = measure(r.root);
    const times = [];
    for (let i = 0; i < 7; i++) {
      const t = performance.now();
      const a = await make();
      times.push(performance.now() - t);
      a.dispose();
    }
    const cpu = [];
    for (let j = 0; j < 7; j++) {
      const t = performance.now();
      for (let i = 0; i < 100; i++) {
        r.animate((j * 100 + i) / 60, 1 / 60, pose);
        r.root.updateMatrixWorld(true);
      }
      cpu.push((performance.now() - t) / 100);
    }
    const row = {
      kind,
      distance,
      level: r.root.userData.lod ?? null,
      ...counts,
      load,
      instance: ms(median(times)),
      animation: ms(median(cpu)),
    };
    data.push(row);
    console.log(kind, distance, counts.triangles, counts.draws, row.instance, row.animation);
    r.dispose();
  }
}
await writeFile(
  process.env.PET_PROFILE ?? "docs/qa/pet-glb/models-" + (base ? "before" : "after") + ".json",
  JSON.stringify(data, null, 2) + "\n",
);
