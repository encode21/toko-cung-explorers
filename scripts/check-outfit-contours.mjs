// node --import tsx scripts/check-outfit-contours.mjs > cuts.json
import { readFile } from "node:fs/promises";
import { MeshBasicMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { createTrialOutfit, attachStarterBody } from "../src/game/avatar/trial-outfit.ts";
import { createTrialProportions, trialScale } from "../src/game/avatar/trial-proportions.ts";

import { WARDROBE } from "../src/identity/wardrobe.ts";
import { changePiece, changeSet } from "../src/identity/player-wardrobe.ts";
import { availableStyles, modelGender, references } from "../tests/fixtures/collections/queue.mjs";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { applyOutfitPose } from "../tests/fixtures/collections/pose.mjs";
async function asset(file) {
  const bytes = await readFile(new URL("../public" + file, import.meta.url));
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register(() => ({
      name: "SkipImages",
      loadMaterial: async () => new MeshBasicMaterial(),
    }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
}
const world = (bone) => bone.getWorldPosition(new Vector3()).multiplyScalar(1000);
function components(mesh) {
  const { outfitSkin, garmentSlot, position } = mesh.geometry.attributes;
  const { array: index } = mesh.geometry.index;
  const verts = Array.from({ length: position.count }, (_, i) =>
    outfitSkin?.getX(i) || (garmentSlot && garmentSlot.getX(i) !== 1)
      ? null
      : mesh
          .getVertexPosition(i, new Vector3())
          .applyMatrix4(mesh.matrixWorld)
          .multiplyScalar(1000),
  );
  const roots = verts.map((_, i) => i);
  function find(i) {
    while (i !== roots[i]) {
      roots[i] = roots[roots[i]];
      i = roots[i];
    }
    return i;
  }
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k],
      b = index[k + 1],
      c = index[k + 2];
    if (!verts[a] || !verts[b] || !verts[c]) continue;
    roots[find(c)] = roots[find(b)] = find(a);
  }
  const panels = new Map();
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k],
      b = index[k + 1],
      c = index[k + 2];
    if (!verts[a] || !verts[b] || !verts[c]) continue;
    const i = find(a);
    if (!panels.has(i))
      panels.set(i, {
        i,
        edges: [],
        min: new Vector3(Infinity, Infinity, Infinity),
        max: new Vector3(-Infinity, -Infinity, -Infinity),
      });
    const p = panels.get(i);
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      p.min.min(verts[u]);
      p.max.max(verts[u]);
      p.edges.push([verts[u], verts[v]]);
    }
  }
  return [...panels.values()];
}
const sampleCount = 65;
const lerp = (a, b, u) => a + (b - a) * u;
// Orthographic silhouette of actual deformed triangles at equally spaced stations.
function profiles(parts, key, start, end, measure) {
  const values = Array.from({ length: sampleCount }, () => ({}));
  const step = (end - start) / (sampleCount - 1);
  if (!parts.length || !Number.isFinite(step) || step === 0) throw Error("Missing panel");
  for (const { edges } of parts)
    for (const [p, q] of edges) {
      const u = (p[key] - start) / step,
        v = (q[key] - start) / step;
      if (u === v) continue;
      const lo = Math.max(0, Math.ceil(Math.min(u, v))),
        hi = Math.min(sampleCount - 1, Math.floor(Math.max(u, v)));
      for (let k = lo; k <= hi; k++) measure(values[k], p.clone().lerp(q, (k - u) / (v - u)));
    }
  if (values.some((p) => !Object.keys(p).length))
    throw Error("Empty section within " + [key, start, end]);
  return values;
}
// Fixed least-squares quadratic trend in a centered basis on [-1,1].
// Allows a single taper or waist curve, never follows a series of ripples.
function wave(list, lo, hi) {
  const n = list.length;
  const avg = (f) => list.reduce((a, h, k) => a + f(h, (2 * k) / (n - 1) - 1), 0) / n;
  const mean = avg((v) => v),
    a = avg((_, x) => x * x);
  const linear = avg((v, x) => v * x) / a;
  const quadratic = avg((v, x) => v * (x * x - a)) / avg((_, x) => (x * x - a) ** 2);
  const residual = list.map((v, i) => {
    const x = (2 * i) / (n - 1) - 1;
    return v - mean - linear * x - quadratic * (x * x - a);
  });
  const peak = residual.reduce((j, v, i) => (Math.abs(v) > Math.abs(residual[j]) ? i : j), 0);
  const point = (i) => ({ at: lerp(lo, hi, i / (n - 1)), mm: residual[i] });
  const extrema = [];
  for (let i = 1; i < n - 1; i++)
    if ((residual[i] - residual[i - 1]) * (residual[i] - residual[i + 1]) > 0)
      extrema.push(point(i));
  // Keep every residual extremum, but also flag visible reversals on the
  // physical silhouette itself. A monotone taper or a single waist bend
  // is distinct from an alternating series of peaks and troughs.
  const turns = [];
  let pivot = 0,
    direction = 0;
  for (let i = 1; i < n; i++) {
    const shift = list[i] - list[pivot];
    if (direction * shift > 0) pivot = i;
    else if (Math.abs(shift) > 0.005 * (hi - lo)) {
      if (direction !== 0) turns.push({ at: lerp(lo, hi, pivot / (n - 1)), mm: list[pivot] });
      direction = Math.sign(shift);
      pivot = i;
    }
  }
  return {
    start: lo,
    end: hi,
    ...point(peak),
    pct: (100 * Math.abs(residual[peak])) / (hi - lo),
    extrema,
    turns,
    samples: list,
  };
}
function measure(gender, style, arms, panels) {
  const warn = [],
    check = (label, pct) => {
      if (pct > 1) warn.push([label, pct]);
      return pct;
    };
  const symmetry = (label, a, b) => check(label, (200 * Math.abs(a - b)) / (a + b));
  const y = world(arms[0].arm).y;
  // Torso panel crossing the centreline. Omit apron, belt and gathered skirt.
  const native = style === "000";
  const asymmetric = native && gender === "male";
  // Native female meshes are triangle soups with duplicated UV seams.
  // Clip their actual torso to the embroidered jacket above the skirt.
  // The native male body panel stops above the exposed midriff and cape.
  const torso =
    native && !asymmetric
      ? panels.filter(
          (p) => p.max.y > y - 230 && p.min.y < y + 70 && p.max.x > -185 && p.min.x < 185,
        )
      : panels.filter(
          (p) =>
            p.min.x < -85 &&
            p.max.x > 85 &&
            p.max.y > y - 180 &&
            p.max.y - p.min.y > 165 &&
            (!asymmetric || p.min.y > y - 250),
        );
  const bottom = native && !asymmetric ? y - 232 : Math.min(...torso.map((p) => p.min.y)),
    high = y - 108;
  const low = bottom + Math.min(67, 0.2 * (high - bottom));
  function bodySection(out, p) {
    out.left = Math.max(out.left ?? -Infinity, p.x);
    out.right = Math.max(out.right ?? -Infinity, -p.x);
  }
  const widths = profiles(torso, "y", low, high, bodySection);
  // Retain the complete side including the waist curve for review. Measure
  // the straighter side separately between the waist landmark and the chest.
  const waist = lerp(bottom + 12, high, 25 / 64);
  const upperTorso = profiles(torso, "y", waist, high, bodySection);
  const body = { waistToChest: {} };
  for (const side of ["left", "right"]) {
    body[side] = wave(
      widths.map((v) => v[side]),
      low,
      high,
    );
    check("body." + side, body[side].pct);
    body.waistToChest[side] = wave(
      upperTorso.map((v) => v[side]),
      waist,
      high,
    );
    check("waistToChest." + side, body.waistToChest[side].pct);
  }
  const actual = profiles(torso, "y", bottom + 12, high, bodySection);
  for (const [landmark, i] of [
    ["hem", 0],
    ["waist", 25],
    ["chest", 64],
  ]) {
    const { left, right } = actual[i];
    body[landmark] = {
      left,
      right,
      width: left + right,
      pct: symmetry(landmark, left, right),
      y: lerp(bottom + 12, high, i / 64),
    };
  }
  const gathered = ["oasis", "forest"].includes(style);
  const sleeves = arms.map(({ arm, elbow, wrist, side }) => {
    const a = world(arm),
      b = world(elbow),
      c = world(wrist);
    const direction = new Vector3(side, 0, 0);
    const deg = [b.clone().sub(a), c.clone().sub(b)].map(
      (v) => (v.angleTo(direction) * 180) / Math.PI,
    );
    if (Math.max(...deg) > 1) warn.push(["angle " + side, Math.max(...deg)]);
    const x0 = Math.abs(a.x);
    const sleeve = panels.filter(({ min, max, edges }) => {
      const [from, to] = side > 0 ? [min.x, max.x] : [-max.x, -min.x];
      // The cropped one-shoulder suit has a strap on one arm and gold
      // armour on the other. Keep the cape, gauntlets and bare elbow out.
      if (asymmetric)
        return (
          from > 80 &&
          from < 245 &&
          to > 180 &&
          to < 280 &&
          min.y > y - 105 &&
          max.y < y + 60 &&
          edges.length >= 75
        );
      if (native) return to > x0 - 24 && from < x0 + 462 && max.y > y - 110 && min.y < y + 72;
      if (from <= 0 || to < x0 + 40 || max.y < y - 70 || min.y > y + 70) return false;
      if (style === "gloomy") return edges.length >= 120 && max.y - min.y > 56;
      if (gathered) return to < x0 + 240 && edges.length >= 600 && max.y - min.y > 90;
      return to - from > 100 && edges.length > 360;
    });
    const length = Math.max(...sleeve.map(({ min, max }) => (side > 0 ? max.x : -min.x))) - x0;
    // The sleeve starts under the yoke. Scan both pieces together at the
    // shoulder before following the two edges of the exposed sleeve.
    const joinEnd = Math.min(85, length * 0.5);
    const joint = profiles(
      [...sleeve, ...torso],
      "x",
      side * (x0 - 18),
      side * (x0 + joinEnd),
      (r, p) => {
        r.high = Math.max(r.high ?? -Infinity, p.y - y);
      },
    );
    const shoulder = wave(
      joint.map((v) => v.high),
      -18,
      joinEnd,
    );
    const start = native
      ? asymmetric
        ? 28
        : 65
      : Math.max(0.12 * length, 35, style === "senja" ? 80 : 0);
    // Striped trim, gathered ends and the band at the wrist have deliberate
    // radius changes. Forest and Oasis get an outline, but no straight-line
    // score for their curved panels. Compare their cross-sections as usual.
    const end = native
      ? asymmetric
        ? 82
        : 320
      : length * (style === "gloomy" ? 0.5 : style === "senja" ? 0.72 : 0.83);
    const values = profiles(sleeve, "x", side * (x0 + start), side * (x0 + end), (r, p) => {
      r.high = Math.max(r.high ?? -Infinity, p.y - y);
      r.low = Math.min(r.low ?? Infinity, p.y - y);
      r.front = Math.max(r.front ?? -Infinity, p.z - a.z);
      r.back = Math.min(r.back ?? Infinity, p.z - a.z);
      r.radius = Math.max(r.radius ?? 0, Math.hypot(p.y - a.y, p.z - a.z));
    });
    const upper = wave(
        values.map((r) => r.high),
        start,
        end,
      ),
      lower = wave(
        values.map((r) => r.low),
        start,
        end,
      );
    if (!gathered) {
      check("upper." + side, upper.pct);
      check("lower." + side, lower.pct);
    }
    const sections = [0, 32, 64].map((i) => {
      const r = values[i];
      return {
        x: lerp(start, end, i / 64),
        height: r.high - r.low,
        depth: r.front - r.back,
        radius: r.radius,
        top: r.high,
        base: r.low,
      };
    });
    return { side, deg, length, sections, shoulder, upper, lower };
  });
  const [left, right] = sleeves;
  const asymmetry = { length: symmetry("length", left.length, right.length) };
  for (const k of ["height", "depth", "radius"])
    asymmetry[k] = left.sections.map((s, i) => symmetry(k + "." + i, s[k], right.sections[i][k]));
  return {
    gender,
    style,
    body,
    sleeves,
    asymmetry,
    gathered,
    asymmetric,
    warn,
  };
}
const { scene: source } = await asset("/assets/characters/chibi-v4.glb");
const report = [];
// Include new shop tops and sets. The mixed base shirt is reachable by
// wearing the plain default with just the separate shoes.
for (const model of ["aether", "oguri"]) {
  const gender = modelGender(model);
  const styles = availableStyles(gender);
  const stockLook = changeSet({ ...DEFAULT_EXPLORER, gender });
  styles.set(
    "neutral",
    changePiece(
      stockLook,
      WARDROBE.find((i) => i.id === "basic-casual-footwear"),
    ),
  );
  styles.set("000", stockLook);
  for (const ref of references)
    if (!styles.has(ref)) throw Error("Missing " + gender + " primary outfit " + ref);
  const { scene: bind } = await asset(sharedAssetUrl(model));
  for (const [style, look] of styles) {
    try {
      const scene = clone(bind);
      const stock = style === "000";
      const remove = stock
        ? attachStarterBody(scene, model, look, bind)
        : createTrialOutfit(scene, model, source, look, bind);
      const shape = createTrialProportions(scene, model);
      shape.apply(look, "T");
      scene.scale.setScalar(trialScale(model, look));
      scene.updateMatrixWorld(true);
      const arms = applyOutfitPose(scene, model);
      const panels = stock
        ? (gender === "male" ? ["Object_7"] : ["Object_710", "Object_711"]).flatMap((id) =>
            components(scene.getObjectByName(id)),
          )
        : components(scene.getObjectByName("SharedOutfit"));
      report.push(measure(gender, style, arms, panels));
      remove();
    } catch (e) {
      report.push({ gender, style, error: e.message });
      process.exitCode = 1;
    }
  }
}
// A warning always stays in the JSON. The stricter build gate applies
// to straight cuts including future shop tops. Check the small eased areas
// of authored pieces separately (see docs/standar-outfit-t-pose.md).
if (process.argv.includes("--check")) {
  for (const row of report) {
    const { style, gender, error, asymmetric, gathered, warn } = row;
    if (error) {
      console.error(gender, style, error);
      process.exitCode = 1;
      continue;
    }
    const loose = ["gloomy", "awan", "senja"].includes(style);
    const invalid = warn.filter(([key, deviation]) => {
      if (key.startsWith("angle")) return true;
      if (asymmetric) return false;
      if (key.startsWith("height.") && gathered) return deviation > 2;
      if (/^(upper|lower)\./.test(key) && loose) return deviation > 1.5;
      if (/^(body|waistToChest)\./.test(key)) {
        if (gathered) return deviation > 4;
        if (loose || style === "000") return deviation > 2.2;
      }
      return true;
    });
    if (
      !loose &&
      !gathered &&
      style !== "000" &&
      row.sleeves.some((v) => v.upper.turns.length > 1 || v.lower.turns.length > 1)
    )
      invalid.push(["repeated sleeve waves"]);
    if (invalid.length) {
      process.exitCode = 1;
      console.error(gender, style, invalid);
    }
    if (warn.length) console.log(gender, style, "manual review:", warn.length);
  }
  console.log(report.length, "outfit contours at", sampleCount, "stations");
} else
  console.log(JSON.stringify(report, (_, v) => (typeof v === "number" ? +v.toFixed(4) : v), 2));
