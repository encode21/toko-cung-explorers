import { fall } from "./hem.mjs";
import { folds } from "./folds.mjs";
import { counts, ends, lengthSteps, chart, stations, basePoint, step } from "./comb.mjs";
// Only takes a game Aether as input. All geometry and hair color are generated here.
import {
  V,
  bones,
  rad,
  roots,
  locks,
  accents,
  dome,
  mix,
  ease,
  max,
  min,
  pow,
  sin,
  cos,
} from "./form.mjs";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, unlinkSync, rmdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { makeAtlas, mainUV, liningUV, accentUV } from "./paint.mjs";
import { writeGLB } from "./write-glb.mjs";
import { BufferGeometry, Float32BufferAttribute } from "three";
import assert from "node:assert/strict";
const position = [],
  indices = [],
  uv = [],
  normal = [],
  joints = [],
  weights = [],
  soft = [],
  chartVertices = new Map();
const center = V(0, 18.53, 0.18);
const regions = [];
const pt = (p, coord, id = 0, w = 0, blend = 0.75, region = null) => {
  // Re-use common chart edges in the exported index buffer. Keep both sides
  // of UV splits, the combed part and undersides independent for shading.
  const key = [...p.toArray(), ...coord, id, w, blend].map(Math.fround).join("/");
  if (chartVertices.has(key)) return chartVertices.get(key);
  const i = position.length / 3;
  chartVertices.set(key, i);
  position.push(...p.toArray());
  uv.push(...coord);
  weights.push(1 - w, w, 0, 0);
  joints.push(0, id, 0, 0);
  soft.push(blend);
  regions.push(region);
  return i;
};
const tri = (a, b, c) => {
  if (a !== b && a !== c && b !== c) indices.push(a, b, c);
};
function stitch(A, B, flip = false) {
  for (let x = 0; x < A.length - 1; x++) {
    const a = A[x],
      b = B[x],
      c = A[x + 1],
      d = B[x + 1];
    if (flip) {
      tri(a, c, b);
      tri(b, c, d);
    } else {
      tri(a, b, c);
      tri(b, d, c);
    }
  }
}
function spline(vectors, t) {
  const top = vectors.length - 1,
    q = t * top,
    i = min(top - 1, Math.floor(q)),
    s = q - i;
  if (t === 0 || t === 1) return vectors[t * top].clone();
  const p = vectors[i],
    q1 = vectors[i + 1];
  return p
    .clone()
    .multiplyScalar(1 - 3 * s * s + 2 * s * s * s)
    .addScaledVector(q1, 3 * s * s - 2 * s * s * s)
    .addScaledVector(q1.clone().sub(vectors[max(0, i - 1)]), s * (1 - s) * (1 - s) * 0.5)
    .addScaledVector(vectors[min(top, i + 2)].clone().sub(p), -0.5 * s * s * (1 - s));
}
// Join neighbouring flow lines by advancing the one with the nearer sample.
// There is no fan over the crown. The two banks share the entire part.
const guideData = {};
function signed(a, b, c) {
  const [i, j, k] = [2 * a, 2 * b, 2 * c];
  return (uv[j] - uv[i]) * (uv[k + 1] - uv[i + 1]) - (uv[k] - uv[i]) * (uv[j + 1] - uv[i + 1]);
}
// Shortest monotone stitch in the UV plane. Interior rail edges are
// constraints. Do not allow a diagonal to turn a triangle inside out.
function zipper(A, B) {
  const m = A.length,
    n = B.length;
  const cost = Array.from({ length: m }, () => Array(n).fill(Infinity));
  const pred = cost.map((c) => c.slice());
  cost[0][0] = 0;
  const distance = (a, b) =>
    Math.hypot((uv[2 * a] - uv[2 * b]) / 3.15, (uv[2 * a + 1] - uv[2 * b + 1]) / 2.42);
  for (let i = 0; i < m; i++)
    for (let j = 0; j < n; j++) {
      const a = A[i],
        b = B[j],
        len = distance(a, b);
      for (const d of [0, 1]) {
        if ((d === 0 && !i) || (d === 1 && !j)) continue;
        const l = d === 0 ? i - 1 : i,
          h = d === 1 ? j - 1 : j;
        const x = d === 0 ? A[l] : B[h];
        const det = -signed(x, a, b);
        if (det < 1e-11) continue;
        const cand =
          cost[l][h] +
          len ** 2 +
          (0.000002 * (len ** 2 + distance(x, b) ** 2 + distance(x, a) ** 2)) / det;
        if (cand < cost[i][j]) {
          cost[i][j] = cand;
          pred[i][j] = d;
        }
      }
    }
  let i = m - 1,
    j = n - 1;
  assert(Number.isFinite(cost[i][j]), "UV stitch " + JSON.stringify(guideData[A.at(-1)]));
  while (i || j) {
    const a = A[i],
      b = B[j];
    if (pred[i][j] === 0) tri(A[--i], a, b);
    else tri(B[--j], a, b);
  }
}
const panels = [];
function combCrown(k, count) {
  const panel = { lines: [], tips: [] };
  panels.push(panel);
  let before = null,
    ends = [];
  for (let j = 0; j <= count; j++) {
    const u = j / count,
      n = stations(k, u);
    const line = [];
    for (let i = 0; i <= n; i++) {
      const v = i === n ? 1 : step(k, u, i / n);
      const [a, l] = chart(k, u, v);
      const index = pt(dome(a, l), mainUV(a, l), 0, 0, 0.61, ["crown", a, l]);
      if (!guideData[index]) guideData[index] = [k, u, v, ...basePoint(k, u, v)];
      line.push(index);
    }
    panel.lines.push(line);
    if (before) zipper(before, line, j + k);
    before = line;
    ends.push(line.at(-1));
  }
  return ends;
}

const endpoints = ends;
for (const [k, [joint, ...cross]] of locks.entries()) {
  const [az0, l0] = roots[k],
    [az1, l1] = roots[k + 1];
  const count = counts[k],
    steps = lengthSteps[k];
  const root = (u, v = 1) => dome(mix(az0, az1, u), mix(l0, l1, u) * v);
  const row = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n, i));
  let previous = combCrown(k, count);
  // The roots continue through the very same edge indices into the free tips.
  const ray = (p) =>
    p
      .clone()
      .sub(center)
      .multiply(V(1, 0.38, 1))
      .normalize();
  const bind = (u) => root(u);

  const last = cross.at(-1);
  const path = (u) => [
    bind(u),
    ...cross.slice(0, -1).map((q) => V(...q.slice(0, 3)).lerp(V(...q.slice(3)), u)),
    V(...last),
  ];
  const section = (t, u, lining = false) => {
    const p = spline(path(u), t);
    if (k >= 12) {
      const neck = ease(17.7, 16.98, p.y);
      p.z += neck * (k === 16 ? 0.088 : k >= 14 && k <= 17 ? 0.167 : 0.179);
      p.x *= 1 - 0.044 * neck;
    }
    const bump = 4 * u * (1 - u) * sin(Math.PI * pow(t, 0.86));
    const depth = k === 4 || k === 5 ? 0.083 : k > 11 ? 0.066 : 0.057;
    p.addScaledVector(ray(p), depth * bump);
    if (lining) {
      const taper = mix(0.106, 0.043, ease(0, 0.6, t)) * (1 - t);
      const band = mix(1, 4 * u * (1 - u), ease(0, 1 / steps, t));
      p.addScaledVector(ray(p), -taper * band);
    }
    return p;
  };
  const power = k >= 13 ? 0.83 : k === 4 || k === 5 ? 0.98 : 0.82;
  const bend = (t) => ease(k >= 12 ? 0.1 : 0.12, 1, t) * power;
  // The folded inner rim ends inside the face/neck. It only spans the underside.
  const inward = row(count, (u) => {
    const p = section(0, u, true);
    const f = cos(mix(az0, az1, u) * rad);
    const rear = ease(0.4, -0.68, f),
      face = ease(0.6, 0.85, f);
    p.x *= mix(0.67, 0.43, rear);
    p.y -= mix(0.114, 0.405, rear) + 0.074 * face;
    p.z = mix(p.z, 0.22, 0.236 + rear * 0.31);
    return pt(p, liningUV(mix(az0, az1, u), 0), 0, 0, -0.5, [
      "inside",
      mix(az0, az1, u),
      mix(l0, l1, u),
    ]);
  });
  let lining = row(count, (u) =>
    pt(section(0, u, true), liningUV(mix(az0, az1, u), 0.37), 0, 0, -0.55, [
      "crown",
      mix(az0, az1, u),
      mix(l0, l1, u),
    ]),
  );
  if (k === 5 || k === 6) {
    // Fold the underside into a hollow arch. Share the boundary with its
    // neighbours at both ends, and use a common, stationary root weight.
    const fold = row(count, (u, j) => {
      const a = mix(az0, az1, u);
      if (a <= -16.2 || a >= 9) return inward[j];
      const p = V()
        .fromArray(position, 3 * inward[j])
        .lerp(V().fromArray(position, 3 * lining[j]), 0.44);
      return pt(p, liningUV(a, 0.092), 0, 0, -0.28, ["fold", a]);
    });
    stitch(inward, fold, true);
    stitch(fold, lining, true);
  } else stitch(inward, lining, true);
  const layout = (t, u) => mainUV(mix(az0, az1, u), mix(mix(l0, l1, u), endpoints[k], t));
  for (let j = 1; j <= steps; j++) {
    // Concentrate a few sections at the arch without adding a second cap.
    const t0 = j / steps,
      t = k === 5 || k === 6 ? t0 - 0.52 * t0 * (1 - t0) ** 4 : t0,
      tip = j === steps;
    const make = (u, inside) =>
      pt(
        section(t, u, inside),
        inside ? liningUV(mix(az0, az1, u), 0.37 + 0.6 * t) : layout(fall(k, u, t), u),
        joint,
        bend(t),
        inside ? -0.54 : 0.5 - 0.14 * t,
        ["end", k, t, u, mix(az0, az1, u), mix(l0, l1, u)],
      );
    const end = tip ? make(0.5, false) : -1;
    const top = row(count, (u) => (tip ? end : make(u, false)));
    panels[k].tips.push(top);
    stitch(previous, top);
    // A narrower underside avoids a second outer silhouette. Side coordinates
    // and motion weights coincide exactly across the UV split.
    const end2 = tip ? make(0.5, true) : -1;
    const back = row(count, (u) => (tip ? end2 : make(u, true)));
    if (j === 1) {
      // Fan the two gussets into the lining chart instead of running their
      // UVs across the entire painted face of the curl.
      for (const edge of [0, count]) {
        const id = previous[edge],
          a = edge === 0 ? az0 : az1;
        const under = pt(
          V(...position.slice(id * 3, id * 3 + 3)),
          liningUV(a, 0.32),
          0,
          0,
          -0.47,
          regions[id],
        );
        if (guideData[id]) guideData[under] = guideData[id];
        const sec = pt(
          section(t, edge / count),
          liningUV(a + (edge ? -3 : 3), 0.47),
          joint,
          bend(t),
          -0.56,
          regions[top[edge]],
        );
        if (edge === 0) tri(under, lining[0], sec);
        else tri(under, sec, lining[count]);
      }
    }
    stitch(lining, back, true);
    previous = top;
    lining = back;
  }
}
// Small unshared contours. Form a flattened blade in the image plane;
// the z coordinate carries it over the crown towards the visible edge.
for (const [k, [joint, points]] of accents.entries()) {
  if (k === 1 || k === 3) continue;
  const rows = [24, 0, 19, 0, 18][k],
    cols = 3;
  const path = points.map((q) => V(...q.slice(0, 3))),
    widths = points.map((q) => V(q[3], 0, 0));
  let prev;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      p = spline(path, t),
      d = spline(path, min(1, t + 0.001))
        .sub(spline(path, max(0, t - 0.001)))
        .normalize();
    const right = V(-d.y, d.x, 0).normalize();
    const width = spline(widths, t).x;
    const ring = [];
    for (let j = 0; j <= cols; j++) {
      if (i === rows && j) {
        ring.push(ring[0]);
        continue;
      }
      const u = i === rows ? 0.5 : j / cols;
      const v = p.clone().addScaledVector(right, (2 * u - 1) * width);
      v.z += 0.024 * (1 - t) * (1 - (2 * u - 1) ** 2);
      ring.push(
        pt(v, accentUV(k, t, u), joint, ease(0.18, 1, t) * 0.69, 0.64, ["accent", k, t, u]),
      );
    }
    if (prev) stitch(prev, ring);
    prev = ring;
  }
}
// Two small turned tips behind the visible ear. The first few stations are
// tucked inside the scalp. Only the free ends receive lateral motion.
for (const k of [0, 1]) {
  const joint = locks[13 + k][0];
  let prev;
  for (let j = 0; j <= 13; j++) {
    const t = j / 13,
      tip = j === 13,
      row = [];
    for (let i = 0; i <= 3; i++) {
      if (tip && i) {
        row.push(row[0]);
        continue;
      }
      const u = tip ? 0.5 : i / 3;
      const v = V(1.26 - 0.36 * k, 18.79 - 1.55 * t, -0.26 - 0.52 * k - 0.21 * u);
      const uvw = accentUV(4, t, u);
      // Move into a reserved strip of the silver palette in the atlas.
      uvw[0] += 508 / 1024;
      row.push(pt(v, uvw, joint, ease(0.38, 1, t) * 0.56, 0.38, ["sideTurn", k, t, u]));
    }
    if (prev) stitch(prev, row);
    prev = row;
  }
}

// Sculpt in Blender's coordinates. Transfer only the new positions to the
// original skin / animation writer so no Aether channels get resampled.
const scratch = mkdtempSync(join(tmpdir(), "embun26-"));
const input = join(scratch, "basis.json"),
  output = join(scratch, "hasil.json");
assert(regions.every(Boolean));
writeFileSync(
  input,
  JSON.stringify({
    position,
    indices,
    regions,
    uv,
    guideData,
    panels,
    wingJoints: accents.map((a) => a[0]),
    folds,
    weights,
    joints,
    soft,
    fall: regions.map(([kind, k, t, u]) =>
      kind === "end" ? [fall(k, u, t), Math.round(t * lengthSteps[k])] : null,
    ),
  }),
);
try {
  const blender = process.env.BLENDER || "/Applications/Blender.app/Contents/MacOS/Blender";
  execFileSync(
    blender,
    [
      "-b",
      "-t",
      "4",
      "--factory-startup",
      "--disable-autoexec",
      "--python-exit-code",
      "1",
      "--python",
      fileURLToPath(new URL("./sculpt.py", import.meta.url)),
      "--",
      input,
      output,
    ],
    { stdio: "inherit" },
  );
  const final = JSON.parse(readFileSync(output));
  // Blender returns the remeshed scalp and the unmodified attachment attributes.
  for (const [name, arr] of Object.entries({
    position,
    indices,
    regions,
    uv,
    weights,
    joints,
    soft,
  }))
    arr.splice(0, arr.length, ...final[name]);
  assert(
    position.length === regions.length * 3 &&
      uv.length === regions.length * 2 &&
      position.every(Number.isFinite),
  );
  if (process.env.EMBUN_QA)
    writeFileSync(
      process.env.EMBUN_QA,
      JSON.stringify({
        position,
        indices,
        regions,
        uv,
        guideData: final.guideData,
        folds: final.folds,
        panels: final.panels,
        groups: final.groups,
      }),
    );
} finally {
  for (const file of [input, output])
    try {
      unlinkSync(file);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
  rmdirSync(scratch);
}
const geometry = new BufferGeometry();
geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
geometry.setIndex(indices);
geometry.computeVertexNormals();
for (let i = 0; i < soft.length; i++) {
  const outward = V(...position.slice(i * 3, i * 3 + 3))
    .sub(center)
    .multiply(V(1, 0.66, 0.76))
    .normalize();
  const n = V().fromBufferAttribute(geometry.attributes.normal, i);
  if (soft[i] < 0) outward.negate();
  if (n.dot(outward) < -0.15) n.negate();
  n.lerp(outward, Math.abs(soft[i])).normalize();
  // Soft ambient occlusion on the sheltered lip in solid shading.
  const [zone, az] = regions[i];
  if (zone === "fold") n.copy(V(-0.06 + az * 0.024, -0.15, 0.991)).normalize();
  if (zone === "crown" && uv[i * 2 + 1] > 0.8 && az >= -12.16 && az <= 6.01)
    n.copy(V(0.16 - az * 0.033, -0.71, 0.705)).normalize();
  normal.push(...n.toArray());
}
assert(indices.length / 3 < 7000);
const texture = await makeAtlas();
writeGLB(process.argv[2], process.argv[3], {
  position,
  indices,
  weights,
  joints,
  normal,
  uv,
  texture,
  bones,
});
console.log({
  triangles: indices.length / 3,
  vertices: position.length / 3,
  atlas: texture.length,
  joints: bones.length,
});
