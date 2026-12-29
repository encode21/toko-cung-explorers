// Run from the project root with node --import tsx art/vehicles/traffic.mjs.
import { Logger, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import {
  clearNodeParent,
  dequantize,
  join,
  prune,
  quantize,
  weld,
  reorder,
  simplifyPrimitive,
  textureCompress,
} from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { carPath, TRAFFIC_MODELS } from "../../src/game/assets/cars/car.ts";

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.encoder": MeshoptEncoder,
  "meshopt.decoder": MeshoptDecoder,
});

for (const model of TRAFFIC_MODELS) {
  const doc = await io.read("public" + carPath(model, true).split("?")[0]);
  doc.setLogger(new Logger(Logger.Verbosity.WARN));
  const root = doc.getRoot();
  // Passing cars never use workshop parts, instruments or cabin controls.
  for (const node of root.listNodes()) {
    const name = node.getName();
    if (model === "sport" && /^r34-(kit-|instruments|steering|tach-|digital)/.test(name))
      node.dispose();
    if (
      model === "cung-rx7" &&
      /^gt-body-vs-(carrozzeria|n2o_|momo|dash_|stalk|button|gauge|indicators|cig|radio|alpine|vent|normal_|needles|stwh|shroud|airbag|cluster|tach-|speed-)/.test(
        name,
      )
    )
      node.dispose();
  }
  await doc.transform(prune(), weld());
  const parts = root.listMeshes().flatMap((mesh) => mesh.listPrimitives());
  const triangles = parts.reduce((total, part) => total + part.getIndices().getCount() / 3, 0);
  for (const part of parts) {
    const material = part.getMaterial().getName();
    const paint = material === "paint";
    if (paint && model === "cung-rx7") continue;

    const simplifier = {
      simplify(indices, positions, stride, target, error) {
        // A single R34 rim is instanced four times, with many disconnected spokes.
        if (model === "sport" && material === "rim")
          return MeshoptSimplifier.simplifySloppy(indices, positions, stride, null, 1500 * 3, 0.05);
        if (!paint) return MeshoptSimplifier.simplify(indices, positions, stride, target, error);
        // Preserve the normals that carry reflections across the bonnet and doors.
        const normals = part.getAttribute("NORMAL");
        const values = new Float32Array(normals.getCount() * 3);
        const normal = [];
        for (let i = 0; i < normals.getCount(); i++)
          values.set(normals.getElement(i, normal), i * 3);
        return MeshoptSimplifier.simplifyWithAttributes(
          indices,
          positions,
          stride,
          values,
          3,
          [0.12, 0.12, 0.12],
          null,
          target,
          0.012,
        );
      },
    };
    simplifyPrimitive(part, {
      simplifier,
      ratio: paint ? (model === "sport" ? 0.22 : 0.45) : 19500 / triangles,
      error: 0.008,
    });
  }
  // Civilian traffic never opens its doors. Batch fixed panels by material, leaving
  // moving wheels, steering calipers and their badges in their own local spaces.
  // Join keeps the first node's name, which must be the body rather than a door.
  clearNodeParent(root.listNodes().find((node) => node.getName() === "gt-body-paint"));
  for (const node of root.listNodes()) {
    if (node.getMesh() && !/^gt-(wheel|caliper)-/.test(node.getName())) clearNodeParent(node);
  }
  await doc.transform(join({ filter: (node) => !node.getParentNode(), cleanup: false }));
  // Keep the empty hinges for the shared animation rig.
  for (const node of root.listNodes()) {
    if (
      !node.getMesh()?.listPrimitives().length &&
      !node.listChildren().length &&
      !/^gt-door-\d+$/.test(node.getName())
    )
      node.dispose();
  }
  await doc.transform(
    prune({ keepLeaves: true }),
    dequantize({ pattern: /^(POSITION|NORMAL)$/ }),
    quantize({ pattern: /^(POSITION|NORMAL)$/, quantizePosition: 16, quantizeNormal: 8 }),
    textureCompress({ encoder: sharp, resize: [256, 256], targetFormat: "webp", quality: 80 }),
    reorder({ encoder: MeshoptEncoder }),
  );
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  const output = "public/assets/vehicles/fleet/traffic-" + model + ".glb";
  await io.write(output, doc);
  console.log(output);
}
