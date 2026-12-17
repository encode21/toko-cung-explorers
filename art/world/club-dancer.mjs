// node --experimental-strip-types art/world/club-dancer.mjs /path/to/anime_sexy_girl_03.glb
// Source and license in public/assets/characters/club-dancer.txt.
import { Document, NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
  KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import { reorder } from "@gltf-transform/functions";
import { Color, Matrix4, MathUtils, Quaternion, Vector3 } from "three";
import sharp from "sharp";
import { createDanceClips } from "../../src/game/club/dance-clips.ts";

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const source = (await io.read(process.argv[2])).getRoot();
const doc = new Document();
doc.getRoot().getAsset().copyright =
  "Adapted from Anime sexy girl 03 by doublesob, CC BY 4.0. See club-dancer.txt.";
const buffer = doc.createBuffer();
const attr = (type, values, ArrayType = Float32Array) =>
  doc.createAccessor().setBuffer(buffer).setType(type).setArray(new ArrayType(values));
const scene = doc.createScene("Cung Underground");
const mesh = doc.createMesh("Performer");
const skin = doc.createSkin("Dance");
const bones = new Map();
const inverse = [];
function joint(name, xyz, parent) {
  const here = new Vector3(...xyz);
  const offset = here.clone();
  if (parent) offset.sub(bones.get(parent).here);
  const node = doc.createNode(name).setTranslation(offset.toArray());
  (parent ? bones.get(parent).node : scene).addChild(node);
  bones.set(name, { index: bones.size, node, here });
  skin.addJoint(node);
  inverse.push(...new Matrix4().makeTranslation(...xyz).invert().elements);
}
joint("Body", [0, 0.94, 0]);
joint("Head", [0, 1.456, 0], "Body");
for (const [side, sign] of [
  ["Left", -1],
  ["Right", 1],
]) {
  joint(side + "Arm", [sign * 0.181, 1.328, 0], "Body");
  joint(side + "Elbow", [sign * 0.208, 1.045, 0.002], side + "Arm");
  joint(side + "Wrist", [sign * 0.218, 0.812, 0.018], side + "Elbow");
  // A relaxed standing pose keeps the hands outside the widest ruffled hem.
  bones
    .get(side + "Arm")
    .node.setRotation(
      new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), sign * 0.158).toArray(),
    );
  joint(side + "Leg", [sign * 0.091, 0.94, 0], "Body");
  joint(side + "Knee", [sign * 0.095, 0.51, 0.012], side + "Leg");
}
skin.setSkeleton(bones.get("Body").node).setInverseBindMatrices(attr("MAT4", inverse));
scene.addChild(doc.createNode("Dancer").setMesh(mesh).setSkin(skin));

// One batch per fabric, shared trim and details. Body space doubles as the
// dressmaking pattern so changing dress prints needs no alternate body mesh.
const batches = new Map();
function batch(name, color, texture) {
  const mat = doc
    .createMaterial(name)
    .setMetallicFactor(0)
    .setRoughnessFactor(0.76)
    .setBaseColorFactor([...new Color(color).toArray(), 1]);
  if (texture) mat.setBaseColorTexture(texture).setDoubleSided(true);
  if (name === "Trim") mat.setRoughnessFactor(0.32).setMetallicFactor(0.32);
  if (name === "Dress" || name === "Chiffon") mat.setRoughnessFactor(0.53);
  const pos = [],
    nor = [],
    uv = [],
    rgb = [],
    joints = [],
    weights = [],
    indices = [];
  const b = {
    indices,
    vertex(p, n, tex, c, j1, j2 = j1, t = 0, j3 = j1, u = 0) {
      const v = pos.length / 3;
      pos.push(...p);
      nor.push(...n);
      uv.push(...tex);
      rgb.push(...new Color(c).toArray());
      joints.push(bones.get(j1).index, bones.get(j2).index, bones.get(j3).index, 0);
      weights.push(1 - t - u, t, u, 0);
      return v;
    },
    finish() {
      mesh.addPrimitive(
        doc
          .createPrimitive()
          .setMaterial(mat)
          .setIndices(attr("SCALAR", indices, Uint16Array))
          .setAttribute("POSITION", attr("VEC3", pos))
          .setAttribute("NORMAL", attr("VEC3", nor))
          .setAttribute("COLOR_0", attr("VEC3", rgb))
          .setAttribute("TEXCOORD_0", attr("VEC2", uv))
          .setAttribute("JOINTS_0", attr("VEC4", joints, Uint8Array))
          .setAttribute("WEIGHTS_0", attr("VEC4", weights)),
      );
    },
  };
  batches.set(name, b);
}
batch("Dress", "#3d274f");
batch("Tights", "#2b2331");
batch("Trim", "#ffda8a");
batch("Details", "#ffffff");
// The game selects a silhouette by showing one of these overlays (or neither).
batch("Bolero", "#ffffff");
batch("Chiffon", "#ffffff");

// Keep the original sculpt above the collar. Discard the entire static pose,
// prop and wardrobe. Copy only the retained atlas islands with a small bleed for mipmaps.
const headTexture = doc.createTexture("Portrait");
batch("Face", "#ffffff", headTexture);
batch("Hair", "#ffffff", headTexture);
const original = source.listMeshes()[0].listPrimitives()[0];
const P = original.getAttribute("POSITION"),
  N = original.getAttribute("NORMAL");
const UV = original.getAttribute("TEXCOORD_0");
const index = original.getIndices().getArray();
const { data, info } = await sharp(source.listTextures()[0].getImage())
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const { width, height } = info;
const portrait = Buffer.alloc(data.length, 115);
const align = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -0.247);
const head = new Map();
const points = Array.from({ length: P.getCount() }, (_, i) => {
  const p = new Vector3(...P.getElement(i, []))
    .sub(new Vector3(0, 0.31, -0.116))
    .applyQuaternion(align);
  const n = new Vector3(...N.getElement(i, [])).applyQuaternion(align).normalize();
  return { p, n, tex: UV.getElement(i, []) };
});
const scale = (1.75 - 1.458) / Math.max(...points.map((v) => v.p.y));
for (let i = 0; i < index.length; i += 3) {
  const ids = [index[i], index[i + 1], index[i + 2]];
  if (ids.some((k) => P.getElement(k, [])[1] < 0.302)) continue;
  const centroid = new Vector3();
  for (const k of ids) centroid.add(points[k].p);
  const { x, y, z } = centroid.divideScalar(3);
  // The face and the braided bun share the original atlas.
  const fringe =
    (x < -0.047 && y > 0.035 && z > 0.073) ||
    (x < 0.032 && y > 0.071 && z > 0.095) ||
    (x > 0.055 && y > 0.05 && z < 0.078);
  const hair =
    y > 0.104 || z < -0.043 || (z < 0.018 && Math.abs(x) > 0.045) || Math.abs(x) > 0.066 || fringe;
  const b = batches.get(hair ? "Hair" : "Face");
  const us = ids.map((k) => points[k].tex[0] * width);
  const vs = ids.map((k) => points[k].tex[1] * height);
  const left = Math.max(0, Math.floor(Math.min(...us)) - 4);
  const right = Math.min(width, Math.ceil(Math.max(...us)) + 4);
  for (
    let row = Math.max(0, Math.floor(Math.min(...vs)) - 4);
    row < Math.min(height, Math.max(...vs) + 4);
    row++
  ) {
    const off = (row * width + left) * 3;
    data.copy(portrait, off, off, (row * width + right) * 3);
  }
  for (const k of ids) {
    const key = hair ? k : -k - 1;
    const { p, n, tex } = points[k];
    if (!head.has(key))
      head.set(
        key,
        b.vertex(
          [p.x * scale, 1.458 + p.y * scale, p.z * scale],
          n.toArray(),
          tex,
          0xffffff,
          "Head",
        ),
      );
    b.indices.push(head.get(key));
  }
}
headTexture
  .setImage(
    await sharp(portrait, { raw: info })
      .jpeg({ quality: 93, chromaSubsampling: "4:4:4" })
      .toBuffer(),
  )
  .setMimeType("image/jpeg");

// Ring profiles use [height, half width, half depth, center X, center Z].
// Blend both sides of elbows and knees. Fluted hems retain volume when the leg bends.
const white = 0xffffff,
  dark = 0x21182a,
  peach = 0xffcfae;
function loft(name, joint, rows, color = white, count = 16, folds = 0) {
  const b = batches.get(name);
  const rings = [];
  const bind = (y, x) => (typeof joint === "function" ? joint(y, x) : [joint]);
  for (let i = 0; i < rows.length; i++) {
    const [y, rx, rz, x = 0, z = 0] = rows[i];
    const prev = rows[Math.max(0, i - 1)],
      next = rows[Math.min(rows.length - 1, i + 1)];
    const ring = [];
    for (let j = 0; j <= count; j++) {
      const theta = 2 * Math.PI * (j / count - 0.5);
      const s = Math.sin(theta),
        c = Math.cos(theta);
      const dx = (next[1] - prev[1]) * s + (next[3] ?? 0) - (prev[3] ?? 0);
      const dz = (next[2] - prev[2]) * c + (next[4] ?? 0) - (prev[4] ?? 0);
      const pleat = folds * Math.cos(theta * 10) * (1 - smooth(y, 0.62, 1.02));
      const normal = new Vector3(
        s / rx,
        -((s * dx) / rx + (c * dz) / rz) / (next[0] - prev[0]),
        c / rz,
      ).normalize();
      const p = [x + (rx + pleat) * s, y, z + (rz + pleat) * c];
      if (folds)
        normal.applyAxisAngle(
          new Vector3(0, 1, 0),
          folds * 34 * Math.sin(theta * 10) * (1 - smooth(y, 0.62, 1.02)),
        );
      ring.push(b.vertex(p, normal.toArray(), [j / count, y * 2], color, ...bind(y, p[0])));
    }
    rings.push(ring);
    if (i)
      for (let j = 0; j < count; j++) {
        const last = rings[i - 1];
        b.indices.push(last[j], last[j + 1], ring[j], ring[j], last[j + 1], ring[j + 1]);
      }
  }
  for (const i of [0, rows.length - 1]) {
    const [y, , , x = 0, z = 0] = rows[i];
    const center = b.vertex([x, y, z], [0, i ? 1 : -1, 0], [0.5, 0.5], color, ...bind(y, x));
    for (let j = 0; j < count; j++)
      b.indices.push(center, rings[i][i ? j : j + 1], rings[i][i ? j + 1 : j]);
  }
}
const smooth = (y, from, to) => MathUtils.smoothstep(y, from, to);
const neck = (y) => ["Body", "Head", smooth(y, 1.414, 1.46)];
loft(
  "Details",
  neck,
  [
    [1.394, 0.048, 0.047],
    [1.446, 0.046, 0.046],
    [1.482, 0.045, 0.044],
    [1.505, 0.048, 0.046],
  ],
  peach,
);

// Cocktail dress with a high neckline, fluted skirt and gold drop pendant.
loft(
  "Dress",
  "Body",
  [
    [1.008, 0.137, 0.102],
    [1.056, 0.115, 0.092],
    [1.099, 0.116, 0.093],
    [1.16, 0.131, 0.104, 0, 0.005],
    [1.218, 0.154, 0.124, 0, 0.008],
    [1.252, 0.158, 0.123, 0, 0.009],
    [1.29, 0.164, 0.111, 0, 0.003],
    [1.331, 0.173, 0.095],
    [1.355, 0.163, 0.083],
    [1.371, 0.136, 0.075],
    [1.391, 0.079, 0.063],
    [1.41, 0.054, 0.051],
  ],
  white,
  28,
);
loft(
  "Trim",
  "Body",
  [
    [1.024, 0.135, 0.104],
    [1.038, 0.131, 0.1],
    [1.061, 0.124, 0.099],
  ],
  0xcca26b,
  32,
);
loft(
  "Trim",
  "Body",
  [
    [1.031, 0.009, 0.006, 0, 0.104],
    [1.045, 0.026, 0.011, 0, 0.104],
    [1.055, 0.012, 0.008, 0, 0.103],
  ],
  white,
  8,
);
loft(
  "Details",
  "Body",
  [
    [1.034, 0.004, 0.004, 0, 0.113],
    [1.044, 0.015, 0.006, 0, 0.113],
    [1.052, 0.005, 0.003, 0, 0.113],
  ],
  0xfff8d7,
  6,
);
for (const side of [-1, 1]) {
  loft(
    "Trim",
    "Body",
    [
      [1.293, 0.0045, 0.0045, 0, 0.117],
      [1.318, 0.0045, 0.0045, side * 0.027, 0.104],
      [1.349, 0.0045, 0.0045, side * 0.052, 0.086],
      [1.375, 0.0045, 0.0045, side * 0.064, 0.066],
      [1.397, 0.003, 0.003, side * 0.052, 0.034],
    ],
    white,
    6,
  );
}
loft(
  "Trim",
  "Body",
  [
    [1.243, 0.002, 0.002, 0, 0.135],
    [1.269, 0.017, 0.012, 0, 0.131],
    [1.299, 0.004, 0.004, 0, 0.113],
  ],
  white,
  8,
);
loft(
  "Details",
  "Body",
  [
    [1.253, 0.002, 0.002, 0, 0.143],
    [1.269, 0.011, 0.009, 0, 0.139],
    [1.288, 0.003, 0.003, 0, 0.126],
  ],
  0xfff7c2,
  6,
);
// Skirt follows the nearest thigh. Blend across the centerline so the
// continuous panels move with both legs, including the high shuffle steps.
const panel = (y, x) => {
  const hips = smooth(y, 0.75, 0.97);
  return ["LeftLeg", "Body", hips, "RightLeg", (1 - hips) * smooth(x, -0.09, 0.09)];
};
loft(
  "Dress",
  panel,
  [
    [0.621, 0.25, 0.2],
    [0.625, 0.257, 0.206],
    [0.646, 0.25, 0.198],
    [0.711, 0.225, 0.174],
    [0.772, 0.204, 0.155],
    [0.842, 0.187, 0.141],
    [0.894, 0.179, 0.135],
    [0.96, 0.161, 0.119],
    [1.021, 0.134, 0.102],
    [1.041, 0.125, 0.097],
  ],
  white,
  48,
  0.014,
);
// Embroidered diamond appliqués follow the fluted hem.
for (let i = 0; i < 24; i++) {
  const t = (i * Math.PI) / 12;
  const r = 0.014 * Math.cos(t * 10);
  const x = (0.247 + r) * Math.sin(t),
    z = (0.196 + r) * Math.cos(t);
  loft(
    "Trim",
    panel,
    [
      [0.639, 0.002, 0.002, x, z],
      [0.651, 0.005, 0.005, x, z],
      [0.664, 0.002, 0.002, x * 0.981, z * 0.98],
    ],
    white,
    6,
  );
}
// Optional evening looks use the same rig, with separate fabric batches.
// Bolero has a cropped wrap and gathered upper sleeves. The third dress
// adds a double chiffon skirt, an overskirt and matching bell cuffs.
for (const side of [-1, 1]) {
  loft(
    "Bolero",
    "Body",
    [
      [1.132, 0.008, 0.008, 0.104 * side, 0.063],
      [1.164, 0.032, 0.028, 0.105 * side, 0.047],
      [1.221, 0.042, 0.056, 0.124 * side, 0.057],
      [1.259, 0.049, 0.062, 0.125 * side, 0.052],
      [1.307, 0.052, 0.056, 0.118 * side, 0.051],
      [1.346, 0.063, 0.066, 0.113 * side, 0.041],
      [1.377, 0.056, 0.057, 0.101 * side, 0.023],
      [1.397, 0.014, 0.015, 0.059 * side, 0.031],
    ],
    white,
    16,
  );
}
loft(
  "Bolero",
  "Body",
  [
    [1.15, 0.117, 0.042, 0, -0.065],
    [1.195, 0.155, 0.064, 0, -0.064],
    [1.307, 0.172, 0.074, 0, -0.06],
    [1.37, 0.147, 0.066, 0, -0.05],
    [1.395, 0.075, 0.045, 0, -0.027],
  ],
  white,
  20,
);
loft(
  "Chiffon",
  panel,
  [
    [0.514, 0.318, 0.262],
    [0.541, 0.296, 0.243],
    [0.613, 0.278, 0.227],
    [0.697, 0.26, 0.204],
    [0.82, 0.208, 0.17],
    [0.911, 0.193, 0.149],
    [0.989, 0.158, 0.121],
    [1.026, 0.134, 0.104],
  ],
  0xe3cbec,
  48,
  0.017,
);
loft(
  "Chiffon",
  panel,
  [
    [0.684, 0.287, 0.23],
    [0.709, 0.262, 0.211],
    [0.824, 0.221, 0.178],
    [0.928, 0.192, 0.147],
    [0.987, 0.16, 0.123],
    [1.028, 0.134, 0.103],
  ],
  white,
  48,
  0.012,
);

for (const [side, s] of [
  ["Left", -1],
  ["Right", 1],
]) {
  const arm = (y) => [side + "Elbow", side + "Arm", smooth(y, 0.972, 1.109)];
  loft("Dress", arm, [
    [0.808, 0.027, 0.029, 0.218 * s, 0.018],
    [0.86, 0.032, 0.036, 0.218 * s, 0.017],
    [0.933, 0.042, 0.044, 0.215 * s, 0.01],
    [1, 0.046, 0.05, 0.21 * s, 0.005],
    [1.045, 0.045, 0.048, 0.208 * s, 0.002],
    [1.089, 0.045, 0.05, 0.205 * s],
    [1.159, 0.049, 0.053, 0.195 * s],
    [1.244, 0.052, 0.061, 0.189 * s],
    [1.315, 0.064, 0.069, 0.173 * s],
    [1.344, 0.054, 0.058, 0.169 * s],
    [1.365, 0.038, 0.04, 0.154 * s],
    [1.371, 0.022, 0.023, 0.147 * s],
  ]);
  loft(
    "Trim",
    arm,
    [
      [0.82, 0.032, 0.034, 0.218 * s, 0.018],
      [0.835, 0.033, 0.035, 0.218 * s, 0.018],
    ],
    white,
    12,
  );
  loft(
    "Bolero",
    arm,
    [
      [1.148, 0.05, 0.056, 0.193 * s],
      [1.169, 0.063, 0.067, 0.196 * s],
      [1.21, 0.078, 0.08, 0.199 * s],
      [1.27, 0.089, 0.096, 0.189 * s],
      [1.329, 0.081, 0.085, 0.176 * s],
      [1.37, 0.061, 0.071, 0.16 * s],
      [1.384, 0.029, 0.036, 0.148 * s],
    ],
    white,
    18,
  );
  loft(
    "Chiffon",
    arm,
    [
      [0.837, 0.092, 0.089, 0.218 * s, 0.018],
      [0.868, 0.072, 0.073, 0.218 * s, 0.017],
      [0.931, 0.058, 0.063, 0.215 * s, 0.012],
      [1.01, 0.05, 0.055, 0.21 * s, 0.004],
      [1.038, 0.046, 0.048, 0.208 * s, 0.002],
    ],
    white,
    24,
    0.006,
  );
  // Uncovered hands and curled fingers.
  const wrist = side + "Wrist";
  loft(
    "Details",
    wrist,
    [
      [0.741, 0.019, 0.036, 0.218 * s, 0.02],
      [0.77, 0.024, 0.043, 0.218 * s, 0.019],
      [0.817, 0.023, 0.029, 0.218 * s, 0.018],
      [0.83, 0.021, 0.026, 0.218 * s, 0.018],
    ],
    peach,
    12,
  );
  for (let j = 0; j < 4; j++) {
    const y = [0.691, 0.678, 0.68, 0.687][j],
      z = 0.019 + (j - 1.5) * 0.019;
    loft(
      "Details",
      wrist,
      [
        [y, 0.006, 0.006, s * 0.202, z],
        [y + 0.012, 0.009, 0.009, s * 0.206, z],
        [0.727, 0.011, 0.011, s * 0.218, z],
        [0.754, 0.011, 0.011, s * 0.218, z],
      ],
      peach,
      8,
    );
  }
  loft(
    "Details",
    wrist,
    [
      [0.731, 0.008, 0.009, s * 0.201, 0.074],
      [0.742, 0.012, 0.012, s * 0.206, 0.071],
      [0.767, 0.016, 0.016, s * 0.216, 0.056],
      [0.789, 0.014, 0.018, s * 0.216, 0.041],
    ],
    peach,
    8,
  );

  const leg = (y) =>
    y > 0.83
      ? [side + "Leg", "Body", smooth(y, 0.85, 0.976)]
      : [side + "Knee", side + "Leg", smooth(y, 0.429, 0.593)];
  const x = 0.097 * s;
  // Opaque tights meet fitted, block-heeled ankle boots.
  loft("Tights", leg, [
    [0.147, 0.034, 0.039, x],
    [0.205, 0.035, 0.042, x],
    [0.251, 0.04, 0.048, x, -0.004],
    [0.326, 0.048, 0.059, x, -0.011],
    [0.392, 0.053, 0.061, x, -0.006],
    [0.443, 0.049, 0.054, x, 0.002],
    [0.491, 0.05, 0.055, x, 0.011],
    [0.526, 0.052, 0.056, x, 0.01],
    [0.599, 0.058, 0.065, x, 0.006],
    [0.706, 0.071, 0.078, 0.093 * s],
    [0.786, 0.08, 0.086, 0.09 * s],
    [0.843, 0.076, 0.085, 0.087 * s],
  ]);
  loft(
    "Details",
    leg,
    [
      [0, 0.031, 0.029, x, -0.041],
      [0.043, 0.035, 0.033, x, -0.041],
      [0.064, 0.04, 0.039, x, -0.036],
    ],
    dark,
    16,
  );
  loft(
    "Details",
    leg,
    [
      [0, 0.044, 0.064, x, 0.097],
      [0.012, 0.049, 0.073, x, 0.097],
      [0.037, 0.052, 0.08, x, 0.091],
      [0.055, 0.05, 0.069, x, 0.081],
    ],
    dark,
    16,
  );
  loft(
    "Details",
    leg,
    [
      [0.036, 0.041, 0.074, x, 0.052],
      [0.049, 0.051, 0.111, x, 0.036],
      [0.062, 0.052, 0.112, x, 0.035],
      [0.083, 0.049, 0.091, x, 0.017],
      [0.107, 0.046, 0.064, x, -0.002],
      [0.14, 0.041, 0.05, x, -0.006],
      [0.19, 0.044, 0.051, x, -0.003],
      [0.198, 0.045, 0.052, x, -0.003],
    ],
    dark,
    16,
  );
  loft(
    "Trim",
    leg,
    [
      [0.165, 0.019, 0.007, x, 0.047],
      [0.181, 0.017, 0.007, x, 0.048],
    ],
    white,
    8,
  );
}
for (const b of batches.values()) b.finish();

// Transfer the live Explorer choreography without root motion. Recalculate
// support against these longer legs and narrower shoes once, off the phone.
for (const clip of createDanceClips(true)) {
  const animation = doc.createAnimation(clip.name);
  const input = attr("SCALAR", clip.tracks[0].times);
  const q = (joint, i) =>
    new Quaternion().fromArray(
      clip.tracks.find((t) => t.name === joint + ".quaternion").values,
      i * 4,
    );
  for (const track of clip.tracks) {
    const [name, key] = track.name.split(".");
    const values = track.values.slice();
    if (key === "position")
      for (let i = 0; i < track.times.length; i++) {
        const support = [];
        for (const side of ["Left", "Right"]) {
          const leg = side + "Leg",
            knee = side + "Knee";
          const v = bones.get(knee).here;
          const footQ = q(knee, i),
            thighQ = q(leg, i),
            hipsQ = q("Body", i);
          for (const [rx, rz, cz] of [
            [0.031, 0.029, -0.041],
            [0.044, 0.064, 0.097],
          ])
            for (let a = 0; a < 16; a++) {
              const theta = (a * Math.PI) / 8;
              const foot = new Vector3(
                Math.sign(v.x) * 0.097 + rx * Math.sin(theta),
                0,
                cz + rz * Math.cos(theta),
              );
              foot
                .sub(v)
                .applyQuaternion(footQ)
                .add(v)
                .sub(bones.get(leg).here)
                .applyQuaternion(thighQ)
                .add(bones.get(leg).here)
                .sub(bones.get("Body").here)
                .applyQuaternion(hipsQ);
              support.push(-foot.y);
            }
        }
        values[3 * i + 1] = Math.max(...support);
      }
    const rotation = key === "quaternion";
    const sampler = doc
      .createAnimationSampler()
      .setInput(input)
      .setOutput(attr(rotation ? "VEC4" : "VEC3", values));
    animation.addSampler(sampler).addChannel(
      doc
        .createAnimationChannel()
        .setSampler(sampler)
        .setTargetNode(bones.get(name).node)
        .setTargetPath(rotation ? "rotation" : "translation"),
    );
  }
}
await doc.transform(reorder({ encoder: MeshoptEncoder, target: "size" }));
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write("public/assets/characters/club-dancer.glb", doc);
