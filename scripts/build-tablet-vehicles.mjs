// Run with node --import tsx scripts/build-tablet-vehicles.mjs after changing a source GLB.
import { mkdir } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { simplifyPrimitive, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from "meshoptimizer";
import { CAR_ASSETS, carPath, ENGKEL_BAK } from "../src/game/assets/cars/car.ts";
import { BRAKE_KITS, FULL_KITS, RIMS, brakePath, rimPath } from "../src/game/vehicles/tuning.ts";
import { tabletGlbUrl } from "../src/game/vehicles/glb-url.ts";

const files = [
  ...Object.keys(CAR_ASSETS)
    .filter((model) => model !== "angkot")
    .map((model) => carPath(model, true)),
  ENGKEL_BAK,
  ...Object.entries(FULL_KITS).map(([model, kit]) => carPath(model, true, kit.bit)),
  ...RIMS.filter(({ id }) => id !== "stock").map(({ id }) => rimPath(id)),
  ...BRAKE_KITS.filter(({ id }) => id !== "stock").map(({ id }) => brakePath(id)),
  "/assets/bromo/rubicon.glb",
  "/assets/bromo/rubicon-wheel.glb",
];

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder,
  "meshopt.encoder": MeshoptEncoder,
});
await mkdir("public/assets/vehicles/tablet", { recursive: true });

// Allow joins across hard normal splits on metal parts. Preserve texture seams on painted panels.
const metal = {
  simplify: (indices, positions, stride, count, error) =>
    MeshoptSimplifier.simplify(indices, positions, stride, count, error, ["Permissive"]),
};
for (const url of files) {
  const path = url.split("?")[0];
  const part = /\/(rims|brakes)\//.test(path);
  const doc = await io.read("public" + path);
  await doc.transform(weld({ overwrite: false }));
  // Keep every named node, pivot and material slot used by doors, tuning, gauges and lights.
  for (const mesh of doc.getRoot().listMeshes()) {
    if (/steer|gauge|tach|dial|instrument|speedo|needle|cluster/i.test(mesh.getName())) continue;
    for (const p of mesh.listPrimitives()) {
      if ((p.getIndices()?.getCount() ?? 0) <= 3 * (part ? 160 : 420)) continue;
      const textured = p.getMaterial()?.getBaseColorTexture();
      simplifyPrimitive(p, {
        simplifier: part || !textured ? metal : MeshoptSimplifier,
        ratio: part ? 0.16 : 0.29,
        error: part ? 0.005 : 0.002,
      });
    }
  }
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({
    method: EXTMeshoptCompression.EncoderMethod.QUANTIZE,
  });
  await io.write("public" + tabletGlbUrl(path), doc);
}
