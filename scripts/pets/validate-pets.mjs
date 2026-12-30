import assert from "node:assert/strict";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Box3, Matrix4, Quaternion, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { companionRig } from "../../src/game/pets/companion.ts";
import { mountType } from "../../src/game/pets/ride.ts";
import { bakedSurfaces } from "../../src/game/pets/pieces.ts";
import { deformers } from "../../src/game/pets/pet-deform.ts";
import { dogCoats } from "../../src/game/pets/dogCoats.ts";
import { catCoats } from "../../src/game/pets/catCoats.ts";
import { converted, petFile, coatFile } from "../../src/game/pets/pet-files.ts";

const base = new URL("../../public/assets/pets/", import.meta.url);
const modes = ["Follow", "Collar", "Mounted", "MountedCollar"];
const labels = ["Bayi", "Junior", "Remaja", "Dewasa"];
const idle = { speed: 0, happy: Infinity, roll: 0, sit: 0 };
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const count = (mesh) => mesh.geometry.attributes.position.count;

function bounds(meshes) {
  const box = new Box3(),
    p = new Vector3();
  for (const m of meshes)
    for (let i = 0; i < count(m); i++)
      box.expandByPoint(m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld));
  assert.ok(
    !box.isEmpty() && Number.isFinite(box.min.lengthSq() + box.max.lengthSq()),
    "Empty or invalid skinned bounds",
  );
  return box;
}

// Use the procedural source rather than a previous export as the reference.
// Every driver number is an index into the original hierarchy in traversal order.
function reference(kind, stage, mode) {
  const rig = companionRig(kind, stage, 1 + (mode % 2), mode >= 2, 0);
  try {
    const nodes = [],
      meshes = [];
    rig.root.traverse((o) => nodes.push(o));
    rig.root.traverseVisible((o) => {
      if (o.isMesh && bakedSurfaces.has(o.geometry)) meshes.push(o);
    });
    rig.animate(0, 0, idle);
    rig.root.updateMatrixWorld(true);
    const box = bounds(meshes);
    const scale = rig.root.scale.x;
    rig.root.scale.setScalar(1);
    rig.root.updateMatrixWorld(true);
    const sockets = {};
    for (const k of ["body", "grip", "mountPoint"]) if (rig[k]) sockets[k] = nodes.indexOf(rig[k]);
    const drivers = new Map();
    const slots = new Map(),
      flex = new Set();
    for (const mesh of meshes) {
      const targets = mesh.geometry.morphAttributes.position?.length ?? 0;
      slots.set(nodes.indexOf(mesh), targets);
      if (deformers.has(mesh)) flex.add(nodes.indexOf(mesh));
      if (mesh.isSkinnedMesh)
        mesh.skeleton.bones.forEach((bone, i) =>
          drivers.set(
            nodes.indexOf(bone),
            mesh.skeleton.boneInverses[i].clone().multiply(mesh.bindMatrix),
          ),
        );
      else drivers.set(nodes.indexOf(mesh), new Matrix4());
    }
    const transforms = new Map();
    for (const id of [...drivers.keys(), ...Object.values(sockets)]) {
      const p = new Vector3(),
        q = new Quaternion(),
        s = new Vector3();
      nodes[id].matrixWorld.decompose(p, q, s);
      transforms.set(id, new Matrix4().compose(p, q.normalize(), s));
    }
    return { box, sockets, scale, drivers, flex, slots, transforms, nodes: nodes.length };
  } finally {
    rig.dispose();
  }
}

function sameMatrix(a, b) {
  return a.elements.every((v, i) => Math.abs(v - b.elements[i]) < 2e-5);
}

function checkMesh(mesh, expected) {
  assert.ok(mesh.isSkinnedMesh && mesh.material.vertexColors, "Expected a painted skin");
  const g = mesh.geometry,
    n = count(mesh);
  assert.ok(n > 0 && g.index?.count > 0 && g.index.count % 3 === 0, "Invalid triangle stream");
  for (const i of g.index.array) if (i >= n) throw new Error("Out-of-range vertex");
  for (const [name, size] of Object.entries({
    position: 3,
    normal: 3,
    color: 3,
    skinIndex: 4,
    skinWeight: 4,
  })) {
    const a = g.getAttribute(name);
    assert.ok(a?.itemSize === size && a.count === n, name);
    for (const x of a.array) if (!Number.isFinite(x)) throw new Error("Nonfinite " + name);
  }
  const { skinIndex, skinWeight } = g.attributes;
  const { bones, boneInverses } = mesh.skeleton;
  assert.ok(bones.length > 0 && bones.length === boneInverses.length);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      const id = skinIndex.getComponent(i, k),
        w = skinWeight.getComponent(i, k);
      if (!Number.isInteger(id) || !bones[id] || w < 0 || w > 1)
        throw new Error("Invalid joint or influence");
      sum += w;
    }
    if (Math.abs(sum - 1) > 1e-5) throw new Error("Unnormalized skin weights");
  }
  const { slot, morph, flex = false } = mesh.userData;
  const paint = g.attributes._paint;
  if (paint) {
    assert.ok(
      paint.itemSize === 1 && paint.count === n && !paint.normalized,
      "Invalid paint stream",
    );
    for (let i = 0; i < n; i++) {
      const id = paint.getX(i);
      if (!Number.isInteger(id) || id < 0 || id > expected.swatches)
        throw new Error("Invalid palette index " + id);
      if (id) expected.painted = true;
    }
  }
  assert.equal(flex, expected.flex.has(slot), "Deformation slot " + slot);
  if (flex) {
    assert.equal(bones.length, 1);
    assert.equal(bones[0].userData.driver, slot);
  }
  const targets = expected.slots.get(slot);
  assert.equal(g.morphAttributes.position?.length ?? 0, targets, "Morph count for slot " + slot);
  assert.equal(morph, !!targets);
  for (const a of Object.values(g.morphAttributes).flat()) {
    assert.equal(a.count, n);
    for (const x of a.array) if (!Number.isFinite(x)) throw new Error("Invalid morph");
  }
  const ids = bones.map((b, i) => {
    const id = b.userData.driver,
      inverse = expected.drivers.get(id);
    assert.ok(inverse && sameMatrix(inverse, boneInverses[i]), "Invalid inverse bind at " + id);
    return id;
  });
  return { slot, targets, flex, ids };
}

function checkMode(scene, kind, stage, mode, lod, expected) {
  const root = scene.children[0];
  assert.equal(scene.name, modes[mode]);
  const meta = { kind, stage, mode, lod, nodes: expected.nodes, sockets: expected.sockets };
  for (const [key, value] of Object.entries(meta))
    assert.deepEqual(scene.userData[key], value, key);
  assert.deepEqual(root.scale.toArray(), Array(3).fill(expected.scale));
  scene.updateMatrixWorld(true);
  const meshes = root.children.filter((o) => o.isMesh);
  const joints = root.children.filter((o) => o.userData.driver !== undefined);
  assert.equal(joints.length, expected.transforms.size);
  const byId = new Map(joints.map((j) => [j.userData.driver, j]));
  for (const [id, transform] of expected.transforms)
    assert.ok(
      byId.has(id) && sameMatrix(byId.get(id).matrix, transform),
      "Missing or misplaced joint " + id,
    );
  expected.painted = false;
  const layout = meshes.map((m) => checkMesh(m, expected));
  assert.equal(expected.painted, expected.swatches > 0, "Missing paint indices");
  assert.deepEqual(
    new Set(layout.flatMap((b) => b.ids)),
    new Set(expected.drivers.keys()),
    "Driver coverage",
  );
  const box = bounds(meshes),
    size = expected.box.getSize(new Vector3());
  const drift = Math.max(
    box.min.distanceTo(expected.box.min),
    box.max.distanceTo(expected.box.max),
  );
  assert.ok(drift < size.length() * [0.015, 0.035, 0.075][lod], "Bounds drift " + drift);
  const stats = {
    vertices: meshes.reduce((s, m) => s + count(m), 0),
    triangles: meshes.reduce((s, m) => s + m.geometry.index.count / 3, 0),
    meshes: meshes.length,
    materials: new Set(meshes.map((m) => m.material)).size,
    bones: expected.drivers.size,
  };
  return { layout, stats };
}

// Palette zero means use the embedded COLOR_0. Other rows are linear
// RGB16 and have the same offset across every age and detail level.
async function readPalettes(kind) {
  const variants = kind === "kucing" ? catCoats : dogCoats[kind];
  const palettes = [];
  for (let i = 1; i < (variants?.length ?? 0); i++) {
    const path = coatFile(kind, i).slice("/assets/pets/".length);
    const data = await readFile(new URL(path, base));
    assert.ok(data.length > 0 && data.length % 6 === 0, path + " invalid RGB16 stream");
    if (i > 1) assert.equal(data.length, palettes[0].bytes, path + " mismatched palette length");
    palettes.push({ path, bytes: data.length, colors: data.length / 6 });
  }
  return palettes;
}

export async function validatePet(kind) {
  assert.ok(converted.includes(kind), "Unknown converted pet " + kind);
  await MeshoptDecoder.ready;
  const rows = [];
  const palettes = await readPalettes(kind);
  for (const stage of [0, 1, 2, 3]) {
    const refs = Array.from({ length: stage === 3 && mountType(kind) ? 4 : 2 }, (_, mode) =>
      reference(kind, stage, mode),
    );
    for (const ref of refs) ref.swatches = palettes[0]?.colors ?? 0;
    let previous;
    for (const lod of [0, 1, 2]) {
      const path = petFile(kind, stage, lod).slice("/assets/pets/".length);
      try {
        const data = await readFile(new URL(path, base));
        const bytes = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
        const { scene, scenes, parser } = await loader.parseAsync(bytes, "");
        assert.equal(scenes.length, refs.length);
        assert.equal(scene, scenes[0]);
        assert.ok(parser.json.extensionsRequired.includes("EXT_meshopt_compression"));
        const checks = scenes.map((s, i) => checkMode(s, kind, stage, i, lod, refs[i]));
        if (previous)
          for (const [i, now] of checks.entries()) {
            assert.deepEqual(now.layout, previous[i].layout, "LOD joint mapping");
            assert.ok(now.stats.triangles < previous[i].stats.triangles, "LOD triangle count");
            assert.ok(now.stats.vertices <= previous[i].stats.vertices, "LOD vertex count");
          }
        previous = checks;
        rows.push({
          path,
          stage,
          lod,
          bytes: data.length,
          modes: scenes.length,
          ...checks[0].stats,
        });
      } catch (e) {
        e.message = path + ": " + e.message;
        throw e;
      }
    }
  }
  return { rows, palettes };
}

// Existing Blender assets use their own clip and LOD layouts. Read their
// scene inventories without loading textures into the Node test process.
async function authored() {
  const archives = new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register(() => ({ name: "EXT_texture_webp", loadTexture: async () => new Texture() }));
  const rows = [];
  for (const path of (await readdir(base, { recursive: true })).sort()) {
    if (!path.endsWith(".glb") || converted.includes(path.split("/")[0])) continue;
    const data = await readFile(new URL(path, base));
    const { scene, animations, parser } = await archives.parseAsync(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
      "",
    );
    const meshes = scene.getObjectsByProperty("isMesh", true);
    rows.push({
      path,
      bytes: data.length,
      vertices: meshes.reduce((s, m) => s + count(m), 0),
      triangles: meshes.reduce((s, m) => s + (m.geometry.index?.count ?? count(m)) / 3, 0),
      meshes: meshes.length,
      materials: new Set(meshes.map((m) => m.material)).size,
      bones: new Set(meshes.flatMap((m) => m.skeleton?.bones ?? [])).size,
      clips: animations.length,
      images: parser.json.images?.length ?? 0,
    });
  }
  return rows;
}

function table(rows, columns) {
  const lines = [
    "| " + Object.values(columns).join(" | ") + " |",
    "| " +
      Object.keys(columns)
        .map((k) => (k === "path" || k === "stage" ? "---" : "---:"))
        .join(" | ") +
      " |",
  ];
  for (const row of rows)
    lines.push(
      "| " +
        Object.keys(columns)
          .map((k) =>
            k === "stage" ? labels[row.stage] : k === "path" ? "`" + row.path + "`" : row[k],
          )
          .join(" | ") +
        " |",
    );
  return lines.join("\n");
}

async function inventory(rows, palettes) {
  const existing = await authored();
  const values = {
    bytes: "Byte",
    vertices: "Vertex",
    triangles: "Segitiga",
    meshes: "Mesh",
    materials: "Material",
    bones: "Tulang",
  };
  const size = (list) => list.reduce((sum, row) => sum + row.bytes, 0).toLocaleString("id-ID");
  const lines = [
    "# Inventaris GLB pet",
    "Jalankan `npm run pets:validate` untuk memeriksa seluruh berkas dan memperbarui tabel ini. Untuk memeriksa satu jenis tanpa menulis ulang inventaris, jalankan `npm run pets:validate -- gorila`. Semua jalur relatif terhadap `public/assets/pets/`.",
    "## Hasil konversi",
    `Terdapat ${rows.length} berkas untuk ${converted.length} jenis pet dengan ukuran total ${size(rows)} byte. Ukuran setiap berkas mencakup semua mode. Jumlah vertex, segitiga, mesh, material dan tulang dihitung pada mode \`Follow\` tanpa aksesori. Jumlah tulang mencakup sendi unik yang terikat pada mesh. Efek permainan yang dibuat terpisah tidak ikut dihitung.`,
    "Setiap tahap memiliki mode pendamping biasa dan mode aksesori. Pet dewasa yang mendukung tunggangan atau gendongan memiliki dua mode tambahan. Animasi memakai pengendali gerak di dalam game. GLB menyimpan geometri, material, bobot kulit dan hubungan sendi.",
    "Validasi membaca GLB dengan dekoder yang digunakan game dan membandingkan setiap mode dengan model sumber saat diam. Pemeriksaan meliputi geometri, indeks, bobot, matriks sendi, titik pemasangan, batas tubuh dan konsistensi saat berganti LOD.",
    table(rows, { path: "Berkas", stage: "Usia", lod: "LOD", modes: "Mode", ...values }),
    ...(palettes.length
      ? [
          "## Palet warna tambahan",
          `Terdapat ${palettes.length} palet dengan ukuran total ${size(palettes)} byte. Setiap berkas berisi warna RGB 16 bit per kanal untuk satu varian bulu. Setiap jenis pet menggunakan palet yang sama pada semua tahap usia dan LOD. Varian dasar sudah tersimpan di GLB.`,
          table(palettes, { path: "Berkas", bytes: "Byte", colors: "Warna" }),
        ]
      : []),
    "## Aset GLB sebelumnya",
    `Inventaris terpisah ini mencakup ${existing.length} berkas dengan ukuran total ${size(existing)} byte. Kolom geometri mengikuti adegan utama. Jumlah gambar dan klip mengikuti isi berkas. Jumlah LOD dan tahap usia mengikuti susunan tiap aset.`,
    "Kirana dan Nila menggunakan aset bersama untuk semua usia. Celestial Dragon berbagi aset remaja dan dewasa. Berkas `oyen.glb` lama tercatat terpisah dari hasil konversi di folder `oyen/`.",
    table(existing, { path: "Berkas", ...values, clips: "Klip", images: "Gambar" }),
  ];
  const { format } = await import("prettier");
  await writeFile(
    new URL("../../docs/pet-glb-inventory.md", import.meta.url),
    await format(lines.join("\n\n"), { parser: "markdown" }),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const rows = [],
    palettes = [];
  for (const kind of args.length ? args : converted) {
    const { rows: result, palettes: paints } = await validatePet(kind);
    palettes.push(...paints);
    console.log(
      kind,
      result.length,
      "GLB",
      result.reduce((n, r) => n + r.modes, 0),
      "scenes OK",
    );
    rows.push(...result);
  }
  if (!args.length) await inventory(rows, palettes);
}
