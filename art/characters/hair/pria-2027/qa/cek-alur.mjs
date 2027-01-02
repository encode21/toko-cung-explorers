// node ./cek-alur.mjs glb [--json] [--limit=8] [--filter=teal] [--detail]
// Read only. Head space in millimetres. +X = right on a front image, +Y up, +Z forward.
// Audit the hair-only GLBs produced by Blender's custom ekspor.py, in bind pose.
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const root = process.env.GAME_ROOT || process.cwd();
const require = createRequire(resolve(root, "package.json"));
const {
  BufferGeometry,
  BufferAttribute,
  Vector3,
  Line3,
  Matrix4,
  Ray,
  DoubleSide,
} = require("three");
const { MeshBVH } = require("three-mesh-bvh");
const args = process.argv.slice(2);
const option = (key) =>
  args.find((s) => s.startsWith("--" + key + "="))?.split("=")[1];
const limit = Number(option("limit") ?? 6);
const filter = option("filter") || "";
const dir = resolve(args.find((a) => !a.startsWith("--")) || "glb");
const round = (n, precision = 2) => Number(n.toFixed(precision));
const mm = (point) => point.toArray().map((v) => round(v));
const smooth = (lo, hi, x) => {
  const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};
const lock = (u) => u >= Math.fround(0.32) && u < Math.fround(0.957);
// Exact scalar coefficient in male-hair.ts without headwear. A hat multiplies this
// by the same 1-tuck on both sides of the seam. Nape depends on position only.
const weight = (u, v) => (lock(u) ? smooth(0.42, 1, v) : 0);

function readGlb(file) {
  const buf = readFileSync(file);
  assert.equal(buf.toString("ascii", 0, 4), "glTF");
  assert.equal(buf.readUInt32LE(4), 2);
  const end = 20 + buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.toString("utf8", 20, end));
  assert.equal(gltf.meshes.length, 1);
  assert.equal(gltf.meshes[0].primitives.length, 1);
  const prim = gltf.meshes[0].primitives[0];
  assert.equal(prim.mode ?? 4, 4);
  const attribute = (id, size) => {
    const a = gltf.accessors[id],
      view = gltf.bufferViews[a.bufferView];
    const T = {
      5121: Uint8Array,
      5123: Uint16Array,
      5125: Uint32Array,
      5126: Float32Array,
    }[a.componentType];
    assert(
      T && !a.sparse && !a.normalized && !view.buffer,
      "Expected uncompressed native GLB",
    );
    assert.equal(
      view.byteStride || size * T.BYTES_PER_ELEMENT,
      size * T.BYTES_PER_ELEMENT,
    );
    const offset =
      buf.byteOffset + end + 8 + (view.byteOffset || 0) + (a.byteOffset || 0);
    return new T(buf.buffer, offset, size * a.count);
  };
  return {
    // Keep exact float32 position equality, including at split UVs. Use float64
    // for all subsequent computations so scaling to mm cannot weld two vertices.
    xyz: Float64Array.from(
      attribute(prim.attributes.POSITION, 3),
      (n) => n * 1000,
    ),
    uv: attribute(prim.attributes.TEXCOORD_0, 2),
    faces: attribute(prim.indices, 1),
  };
}

function topology({ xyz, uv, faces }) {
  const n = faces.length / 3,
    unique = new Map(),
    edges = new Map();
  const v = [],
    parent = Int32Array.from({ length: n }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let i = 0; i < xyz.length / 3; i++) {
    const p = new Vector3().fromArray(xyz, i * 3);
    const key = p.toArray().join(",");
    if (!unique.has(key)) unique.set(key, { id: i, p, indices: [] });
    const rec = unique.get(key);
    rec.indices.push(i);
    v.push(rec.id);
  }
  const welded = Int32Array.from(faces, (i) => v[i]);
  let degenerate = 0;
  for (let i = 0; i < n; i++) {
    for (let e = 0; e < 3; e++) {
      const a = welded[3 * i + e],
        b = welded[3 * i + ((e + 1) % 3)];
      if (a === b) {
        degenerate++;
        continue;
      }
      const key = Math.min(a, b) * v.length + Math.max(a, b);
      const edge = edges.get(key);
      if (edge) {
        parent[find(i)] = find(edge.tri);
        edge.count++;
        edge.winding += Math.sign(b - a);
      } else edges.set(key, { tri: i, count: 1, winding: Math.sign(b - a) });
    }
  }
  const sizes = new Map();
  for (let i = 0; i < n; i++) sizes.set(find(i), (sizes.get(find(i)) || 0) + 1);
  const components = [...sizes].sort((a, b) => b[1] - a[1]);
  const ranks = new Map(components.map(([id], i) => [id, i]));
  const part = Int32Array.from(parent, (i) => ranks.get(find(i)));
  const split = [...unique.values()].filter((rec) => rec.indices.length > 1);
  const gaps = [];
  let maxGapMM = 0;
  for (const { p, indices } of split) {
    const weights = indices.map((k) => weight(uv[2 * k], uv[2 * k + 1]));
    const diff = Math.max(...weights) - Math.min(...weights);
    if (diff <= 1e-6) continue;
    // Unit amplitude for BOTH shader spring inputs, not an in-game maximum.
    const gap = Math.hypot(0.068 * p.z, 4, 9) * diff;
    maxGapMM = Math.max(maxGapMM, gap);
    gaps.push({
      xyz: mm(p),
      weights: weights.map((w) => round(w, 6)),
      gapMM: round(gap, 5),
      uv: indices.map((k) => [round(uv[2 * k], 5), round(uv[2 * k + 1], 5)]),
    });
  }
  const edgeList = [...edges.values()];
  return {
    part,
    welded,
    report: {
      triangles: n,
      vertices: v.length,
      uniquePositions: unique.size,
      components: components.length,
      primaryTriangles: components[0][1],
      primaryPercent: round((100 * components[0][1]) / n, 1),
      openEdges: edgeList.filter((e) => e.count === 1).length,
      nonManifoldEdges: edgeList.filter((e) => e.count > 2).length,
      badWinding: edgeList.filter((e) => e.count === 2 && e.winding !== 0)
        .length,
      collapsedEdges: degenerate,
      seamPositions: split.length,
      seamWeightMismatches: gaps.length,
      maxSplitMMAtUnitMotion: round(maxGapMM, 5),
      seamExamples: gaps.sort((a, b) => b.gapMM - a.gapMM).slice(0, limit),
    },
  };
}

const directions = [new Vector3(0, 1, 0)];
for (const el of [0, Math.PI / 4, -Math.PI / 6]) {
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    directions.push(
      new Vector3(
        Math.sin(a) * Math.cos(el),
        Math.sin(el),
        Math.cos(a) * Math.cos(el),
      ),
    );
  }
}
function region({ x, y, z }) {
  if (y > 254) return "atas";
  if (Math.abs(x) > Math.abs(z) * 1.05) return x < 0 ? "sisi-X" : "sisi+X";
  if (z > 0) return "depan";
  return y < 95 ? "tengkuk" : "belakang";
}

function intersections({ xyz, uv, faces }, { part, welded }) {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(xyz, 3));
  geo.setIndex(new BufferAttribute(faces, 1));
  const tree = new MeshBVH(geo, { indirect: true, maxLeafTris: 5 });
  const segment = new Line3(),
    bary = new Vector3(),
    hits = [];
  let coplanarOrPoint = 0;
  const interpolate = (i, t, c) => {
    t.getBarycoord(c, bary);
    const [a, b, d] = faces.subarray(i * 3, i * 3 + 3);
    return [0, 1].map(
      (j) =>
        bary.x * uv[2 * a + j] +
        bary.y * uv[2 * b + j] +
        bary.z * uv[2 * d + j],
    );
  };
  const touches = (i, j) => {
    for (let x = 3 * i; x < 3 * i + 3; x++)
      for (let y = 3 * j; y < 3 * j + 3; y++)
        if (welded[x] === welded[y]) return true;
    return false;
  };
  tree.bvhcast(tree, new Matrix4(), {
    intersectsTriangles(a, b, ia, ib) {
      const i = tree.resolveTriangleIndex(ia),
        j = tree.resolveTriangleIndex(ib);
      // Skip all neighbours sharing at least one XYZ position, even across UV seams.
      if (i >= j || touches(i, j) || !a.intersectsTriangle(b, segment, true))
        return false;
      const length = segment.distance();
      // three-mesh-bvh returns a zero-length result for coplanar contacts.
      if (length < 0.001) {
        coplanarOrPoint++;
        return false;
      }
      const c = segment.getCenter(new Vector3());
      const pair = [interpolate(i, a, c), interpolate(j, b, c)];
      const outer = pair.every(([u]) => lock(u));
      const same = part[i] === part[j];
      const type = same
        ? part[i] === 0
          ? outer
            ? "mainHair"
            : "mainOther"
          : "otherSelf"
        : outer
          ? "betweenHair"
          : "betweenOther";
      hits.push({
        c,
        length,
        type,
        tri: [i, j],
        parts: [part[i], part[j]],
        uv: pair.map((v) => v.map((x) => round(x, 4))),
      });
      return false;
    },
  });
  // Probe only after bvhcast, since traversal state in three-mesh-bvh is reused.
  // Exposure means at least one test ray reaches the middle of the intersection
  // through HAIR ALONE. It does not imply a visible defect on the dressed avatar.
  const ray = new Ray();
  const groups = new Map();
  const stats = {
    mainHair: 0,
    mainOther: 0,
    otherSelf: 0,
    betweenHair: 0,
    betweenOther: 0,
  };
  const exposed = { ...stats };
  for (const h of hits) {
    const { type, c } = h;
    const d = directions.find((dir) => {
      ray.origin.copy(c).addScaledVector(dir, 700);
      ray.direction.copy(dir).negate();
      const first = tree.raycastFirst(ray, DoubleSide, 0, 700.005);
      return first && Math.abs(first.distance - 700) < 0.005;
    });
    h.view = d ? mm(d) : null;
    stats[type]++;
    if (d) exposed[type]++;
    const key = [
      type,
      region(c),
      ...c.toArray().map((v) => Math.round(v / 30)),
    ].join(":");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(h);
  }
  const hotspots = {};
  for (const type of Object.keys(stats)) {
    const clusters = [];
    for (const list of groups.values()) {
      if (list[0].type !== type) continue;
      const visible = list.filter((x) => x.view);
      const sample = (visible.length ? visible : list).reduce((a, b) =>
        b.length > a.length ? b : a,
      );
      clusters.push({
        region: region(sample.c),
        pairs: list.length,
        exposed: visible.length,
        xyz: mm(sample.c),
        segmentMM: round(sample.length, 3),
        tri: sample.tri,
        parts: sample.parts,
        uv: sample.uv,
        view: sample.view,
      });
    }
    if (clusters.length)
      hotspots[type] = clusters
        .sort(
          (a, b) =>
            b.exposed - a.exposed ||
            b.pairs - a.pairs ||
            b.segmentMM - a.segmentMM,
        )
        .slice(0, limit);
  }
  // Separate shells must be anchored, even when only their roots
  // intersect. Trace the actual contact graph from the main crown.
  const neighbours = Array.from(new Set(part), () => new Set());
  for (const {
    parts: [a, b],
  } of hits) {
    neighbours[a].add(b);
    neighbours[b].add(a);
  }
  const attached = new Set([0]);
  for (const a of attached) for (const b of neighbours[a]) attached.add(b);
  geo.dispose();
  return {
    detachedComponents: neighbours.length - attached.size,
    pairs: stats,
    exposed,
    coplanarOrPoint,
    hotspots,
    ...(args.includes("--detail")
      ? {
          contacts: hits.map(({ c, length, ...row }) => ({
            ...row,
            xyz: mm(c),
            segmentMM: round(length, 4),
          })),
        }
      : {}),
  };
}

export { readGlb, topology };
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const files = readdirSync(dir)
    .filter(
      (f) => f.startsWith("salon-") && f.endsWith(".glb") && f.includes(filter),
    )
    .sort();
  assert(files.length, "No matching salon GLB files in " + dir);
  const results = files.map((file) => {
    const data = readGlb(resolve(dir, file)),
      analysis = topology(data);
    return { file, ...analysis.report, ...intersections(data, analysis) };
  });
  if (args.includes("--check")) {
    for (const r of results) {
      assert(r.triangles <= 6000, r.file + " exceeds the hair budget");
      for (const key of [
        "detachedComponents",
        "openEdges",
        "nonManifoldEdges",
        "badWinding",
        "collapsedEdges",
        "seamWeightMismatches",
      ]) {
        assert.equal(r[key], 0, r.file + " " + key);
      }
      for (const key of ["mainHair", "mainOther", "otherSelf"]) {
        assert.equal(r.pairs[key], 0, r.file + " self-intersection " + key);
      }
    }
  }
  if (args.includes("--json")) console.log(JSON.stringify(results, null, 2));
  else {
    console.log(
      "Head mm (+Z front), T = GLB triangle indices, island 0 = largest by number of edge-connected triangles.",
    );
    console.log(
      "Hair U in [.32,.957), pairs = non-adjacent triangle contacts >=0.001 mm (exposed/total, sampled from 25 directions through hair only).",
    );
    for (const r of results) {
      console.log(
        "\n" + r.file,
        r.triangles + " tris,",
        r.components + " islands,",
        r.primaryPercent + "% primary,",
        r.detachedComponents + " detached,",
        r.openEdges + " open,",
        r.nonManifoldEdges + " non-manifold,",
        r.badWinding + " reversed,",
        r.seamWeightMismatches +
          "/" +
          r.seamPositions +
          " motion gaps, max " +
          r.maxSplitMMAtUnitMotion +
          " mm (unit motion).",
      );
      console.log(
        Object.keys(r.pairs)
          .map((k) => k + " " + r.exposed[k] + "/" + r.pairs[k])
          .join(" | "),
        "| point/coplanar/short",
        r.coplanarOrPoint,
      );
      for (const g of r.seamExamples.slice(0, 2))
        console.log("  seam", g.xyz.join(","), g.weights.join("/"), g.uv);
      for (const [type, samples] of Object.entries(r.hotspots)) {
        if (type !== "mainHair" && !args.includes("--detail")) continue;
        for (const h of samples)
          console.log(
            "  " + type,
            h.region,
            h.xyz.join(","),
            h.exposed + "/" + h.pairs,
            "T" + h.tri.join("/"),
            "UV " + h.uv.map((p) => p.join(",")).join(" vs "),
          );
      }
    }
  }
}
