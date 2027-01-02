// node ./ujung.mjs glb [--filter=teal] [--json] [--directions=512] [--after=0.4] [--quick]
// Audit centre and side rails on every outer UV island. Head-local mm, +Z forward.
import { readGlb, topology } from "./cek-alur.mjs";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(
  resolve(process.env.GAME_ROOT || process.cwd(), "package.json"),
);
const {
  BufferGeometry,
  BufferAttribute,
  Vector3: V,
  Ray,
  DoubleSide,
} = require("three");
const { MeshBVH } = require("three-mesh-bvh");
const args = process.argv.slice(2);
const option = (k) =>
  args.find((a) => a.startsWith("--" + k + "="))?.split("=")[1];
const dir = resolve(args.find((a) => !a.startsWith("--")) || "glb");
const filter = option("filter") || "";
const n = +(option("directions") || 384);
const after = +(option("after") || 0);
// Quick mode stops probing each centre/edge sample as soon as it has one
// unobstructed direction. Endpoints are always tested against the whole set.
const quick = args.includes("--quick");
const eps = 0.001; // mm
const rounded = (v, d = 2) => +v.toFixed(d);
const coord = (p) => p.toArray().map((x) => rounded(x));
const dirs = [
  new V(0, 0, 1),
  new V(-1, 0, 0),
  new V(0, 1, 0),
  new V(0, 0, -1),
  new V(1, 0, 0),
  new V(0, -1, 0),
];
for (let i = 0; i < n; i++) {
  const a = i * Math.PI * (3 - Math.sqrt(5)),
    y = ((i + 0.5) / n) * 2 - 1,
    r = Math.sqrt(1 - y * y);
  dirs.push(new V(Math.cos(a) * r, y, Math.sin(a) * r));
}

function inspect(file) {
  const g = readGlb(resolve(dir, file)),
    { xyz, uv, faces } = g;
  const { part } = topology(g);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(xyz, 3));
  geo.setIndex(new BufferAttribute(faces, 1));
  const bvh = new MeshBVH(geo, { indirect: true, maxLeafTris: 5 });
  const pos = (i) => new V().fromArray(xyz, i * 3);
  const u = (i) => uv[i * 2],
    v = (i) => uv[i * 2 + 1];
  const vertexCount = xyz.length / 3,
    triCount = faces.length / 3;
  const groups = new Map(),
    edges = new Map(),
    roots = Int32Array.from({ length: triCount }, (_, i) => i);
  const root = (i) => {
    while (i !== roots[i]) i = roots[i] = roots[roots[i]];
    return i;
  };
  for (let f = 0; f < triCount; f++) {
    for (let k = 0; k < 3; k++) {
      const a = faces[f * 3 + k],
        b = faces[f * 3 + ((k + 1) % 3)];
      const key = Math.min(a, b) * vertexCount + Math.max(a, b);
      if (edges.has(key)) roots[root(f)] = root(edges.get(key));
      else edges.set(key, f);
    }
  }
  for (let f = 0; f < triCount; f++) {
    const id = root(f);
    if (!groups.has(id))
      groups.set(id, { faces: [], vertices: new Set(), part: part[f] });
    const island = groups.get(id);
    island.faces.push(f);
    for (const i of faces.subarray(f * 3, f * 3 + 3)) island.vertices.add(i);
  }
  const locks = [],
    label = [];
  let main = 0,
    accent = 0,
    lining = 0;
  for (const a of groups.values()) {
    const ids = [...a.vertices];
    const u0 = Math.min(...ids.map(u)),
      v1 = Math.max(...ids.map(v));
    const code = (p, n) => p + String(n).padStart(2, "0");
    if (u0 < 0.31999) a.name = "dasar";
    else if (u0 >= 0.957) a.name = "ikat";
    else if (v1 < 0.99) a.name = "cepol";
    else if (!a.part && u0 > 0.82) a.name = code("lapis", ++lining);
    else {
      a.name = !a.part ? code("A", ++main) : code("B", ++accent);
      locks.push(a);
    }
    for (const f of a.faces) label[f] = a.name;
  }
  const ray = new Ray(),
    blockers = (p, early = false, estimate = true) => {
      const hitCounts = new Map();
      let visible = 0,
        axes = "";
      ray.origin.copy(p);
      for (let k = 0; k < dirs.length; k++) {
        ray.direction.copy(dirs[k]);
        const hit = bvh.raycastFirst(ray, DoubleSide, eps, 1000);
        if (!hit) {
          visible++;
          if (k < 6) axes += "DSABKb"[k];
          if (early) break;
          continue;
        }
        const id = label[hit.faceIndex];
        const info = hitCounts.get(id) || {
          id,
          count: 0,
          mm: Infinity,
          tri: null,
        };
        info.count++;
        if (hit.distance < info.mm) {
          info.mm = rounded(hit.distance, 3);
          info.tri = hit.faceIndex;
        }
        hitCounts.set(id, info);
      }
      // Estimate an escape vector only for completely occluded probes. Reverse
      // the ray so the first hit is the OUTERMOST surface in the tested direction.
      // This is a distance to daylight, not a prescribed displacement.
      let nearest = null;
      if (!visible && estimate)
        for (const d of dirs) {
          ray.origin.copy(p).addScaledVector(d, 700);
          ray.direction.copy(d).negate();
          const hit = bvh.raycastFirst(ray, DoubleSide, 0, 700 - eps);
          if (hit && (!nearest || nearest.mm > 700 - hit.distance))
            nearest = {
              id: label[hit.faceIndex],
              mm: 700 - hit.distance,
              delta: coord(hit.point.clone().sub(p)),
            };
        }
      if (nearest) nearest.mm = rounded(nearest.mm, 3);
      return {
        visible,
        axes,
        nearest,
        blockers: [...hitCounts.values()]
          .sort((a, b) => b.count - a.count)
          .slice(0, 4),
      };
    };
  const rows = [];
  for (const lock of locks) {
    const ids = [...lock.vertices],
      Umin = Math.min(...ids.map(u)),
      Umax = Math.max(...ids.map(u));
    const tipIds = ids.filter((i) => v(i) > 0.9919);
    assert(
      tipIds.length === 1,
      file + " " + lock.name + " tips " + tipIds.length,
    );
    const tip = pos(tipIds[0]);
    const result = blockers(tip);
    const levels = new Map();
    for (const i of ids) {
      if (!levels.has(v(i))) levels.set(v(i), []);
      levels.get(v(i)).push(i);
    }
    const all = [...levels.keys()].sort((a, b) => a - b);
    const connections = new Set();
    for (const f of lock.faces) {
      const [a, b, c] = faces.subarray(3 * f, 3 * f + 3);
      for (const [x, y] of [
        [a, b],
        [b, c],
        [c, a],
      ])
        connections.add(Math.min(x, y) * vertexCount + Math.max(x, y));
    }
    const joined = (a, b) =>
      connections.has(Math.min(a, b) * vertexCount + Math.max(a, b));
    const upper = [];
    for (const t of all) {
      const row = levels.get(t).sort((a, b) => u(a) - u(b));
      // The sweep has one lower rail. Its two edges connect to both lateral
      // extremities of this V station. The upper arc contains two or three rails.
      const section =
        lock.part && row.length >= 5
          ? row.filter(
              (i, k) =>
                !k ||
                k === row.length - 1 ||
                !joined(i, row[0]) ||
                !joined(i, row.at(-1)),
            )
          : row;
      upper.push(section);
    }
    const broken = [];
    let path = new Set(upper[0]);
    for (let k = 1; k < all.length; k++) {
      const next = new Set(
        upper[k].filter((i) => [...path].some((j) => joined(i, j))),
      );
      if (!next.size) broken.push(all[k]);
      path = next;
    }
    const continuous = all[0] < 0.0081 && path.has(tipIds[0]);
    const sampled = [];
    let emerged = false;
    for (let j = 1; j < all.length - 1; j++) {
      const t = all[j],
        row = upper[j];
      if (row.length < 2) continue;
      const probes = [];
      for (const r of [0.5, 0.23, 0.77]) {
        const target = Umin + r * (Umax - Umin);
        const hi = row.findIndex((i) => u(i) >= target);
        if (hi <= 0 || !joined(row[hi - 1], row[hi])) continue;
        const a = row[hi - 1],
          b = row[hi];
        const p = pos(a).lerp(pos(b), (target - u(a)) / (u(b) - u(a)));
        probes.push({ xyz: coord(p), ...blockers(p, quick, !quick) });
        if (quick && probes.at(-1).visible) break;
      }
      assert(probes.length > 0, lock.name + " missing UV station " + t);
      const visible = probes.some((p) => p.visible);
      const interrupted = !visible && emerged && t >= after;
      if (interrupted && quick)
        probes[0].nearest = blockers(new V(...probes[0].xyz)).nearest;
      if (visible) emerged = true;
      sampled.push({ t: rounded(t, 4), visible, interrupted, probes });
    }
    rows.push({
      name: lock.name,
      continuous,
      broken,
      xyz: coord(tip),
      ...result,
      gap: sampled.filter((sample) => sample.interrupted).map((d) => d.t),
      firstVisible: sampled.find((sample) => sample.visible)?.t ?? null,
      stations: sampled.length,
      samples: sampled,
    });
  }
  geo.dispose();
  return {
    file,
    directions: dirs.length,
    main,
    accent,
    lining,
    quick,
    after,
    hidden: rows.filter((r) => !r.visible).length,
    brokenUV: rows.filter((r) => !r.continuous).length,
    gap: rows.filter((r) => r.gap.length).length,
    rows,
  };
}
const files = readdirSync(dir)
  .filter(
    (f) => f.startsWith("salon-") && f.endsWith(".glb") && f.includes(filter),
  )
  .sort();
assert(files.length);
const results = files.map(inspect);
if (args.includes("--json")) console.log(JSON.stringify(results, null, 2));
else
  for (const m of results) {
    console.log(
      m.file,
      m.main +
        " alur utama (A), " +
        m.accent +
        " aksen (B), " +
        m.lining +
        " lapis. UV putus " +
        m.brokenUV +
        ", ujung tersembunyi " +
        m.hidden +
        ", alur hilang sesudah muncul (v>=" +
        after +
        ") " +
        m.gap +
        ".",
    );
    for (const row of m.rows) {
      if (
        !row.visible ||
        !row.continuous ||
        row.gap.length ||
        args.includes("--detail")
      ) {
        const blocks = (b) =>
          b.map((h) => h.id + "@" + h.mm + "mm(T" + h.tri + ")").join("/");
        console.log(
          " ",
          row.name,
          row.xyz.join(","),
          row.visible + "/" + m.directions,
          row.axes || "-",
          row.visible
            ? ""
            : blocks(row.blockers) + " to sky " + row.nearest?.delta.join(","),
          "mulai",
          row.firstVisible,
          row.continuous ? "" : "UV PUTUS",
        );
        for (const s of row.samples.filter((s) => s.interrupted))
          console.log(
            "   hilang",
            s.t,
            s.probes[0]?.xyz.join(","),
            blocks(s.probes[0]?.blockers || []),
            "to sky",
            s.probes[0]?.nearest?.delta.join(","),
          );
      }
    }
  }

if (args.includes("--check")) {
  assert.equal(after, 0, "Check the entire strand");
  assert(n >= 384, "Use at least 384 sample directions");
  for (const r of results) {
    assert(r.main > 0 && r.main === r.lining, r.file + " crown and lining");
    for (const key of ["brokenUV", "hidden", "gap"])
      assert.equal(r[key], 0, r.file + " " + key);
  }
}
