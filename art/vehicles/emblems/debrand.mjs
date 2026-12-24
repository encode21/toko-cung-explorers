// Replaces every maker's emblem and lettering in the vehicle GLBs with our own parody brands.
// Reads the originals from git (BASE) so it can be re-run: node art/vehicles/emblems/debrand.mjs [name ...]
// A new model is not in BASE yet: FROM=<dir with the raw file> node art/vehicles/emblems/debrand.mjs <name>
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { CARS, MARKS } from "./brands.mjs";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const BASE = "70a8808f"; // last commit with the makers' own marks
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a) => a.map((v) => v / Math.hypot(...a));
const along = (p, d, k) => p.map((v, i) => v + d[i] * k);
const apply = (m, p) =>
  [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);
function invert(m) {
  const c = [m.slice(0, 3), m.slice(4, 7), m.slice(8, 11)];
  const r = [cross(c[1], c[2]), cross(c[2], c[0]), cross(c[0], c[1])];
  const det = dot(c[0], r[0]);
  const at = (i) => -dot(r[i], m.slice(12, 15)) / det;
  return [0, 1, 2]
    .flatMap((i) => [r[0][i] / det, r[1][i] / det, r[2][i] / det, 0])
    .concat([at(0), at(1), at(2), 1]);
}

const FONT =
  "font-family='Arial Black, Helvetica Neue, Arial' font-weight='900' font-style='italic'";
/** One word or emblem fitted into a w x h box. */
function art({ mark, word, color = "#e8ebee", back }, w, h) {
  if (word) {
    const text = `<svg x='0' y='0' width='${w}' height='${h}' viewBox='0 0 ${word.length * 74 + 64} 100' preserveAspectRatio='none'><text x='48%' y='86' text-anchor='middle' textLength='${word.length * 74}' lengthAdjust='spacingAndGlyphs' font-size='104' ${FONT} fill='${color}'>${word}</text></svg>`;
    return (
      (back ? `<rect width='${w}' height='${h}' rx='${h * 0.18}' fill='${back}'/>` : "") + text
    );
  }
  const s = Math.min(w, h);
  const inner = `<svg x='${(w - s) / 2}' y='${(h - s) / 2}' width='${s}' height='${s}' viewBox='-2 -2 104 104'>${MARKS[mark]}</svg>`;
  if (back === "round")
    return `<circle cx='${w / 2}' cy='${h / 2}' r='${s / 2}' fill='#c3c9cf'/><circle cx='${w / 2}' cy='${h / 2}' r='${s * 0.45}' fill='#171b20'/><svg x='${(w - s * 0.66) / 2}' y='${(h - s * 0.66) / 2}' width='${s * 0.66}' height='${s * 0.66}' viewBox='-2 -2 104 104'>${MARKS[mark]}</svg>`;
  return (back ? `<rect width='${w}' height='${h}' rx='${h * 0.12}' fill='${back}'/>` : "") + inner;
}

/** Paints over logos inside a texture. Rect fractions; fill null clears the alpha, "auto" samples the corner. */
async function paint(texture, rects) {
  const mime = texture.getMimeType();
  const source = sharp(texture.getImage()).ensureAlpha();
  const { width: W, height: H } = await source.metadata();
  const { data } = await source.clone().raw().toBuffer({ resolveWithObject: true });
  const layers = [];
  for (const [x0, y0, x1, y1, fill, o = {}] of rects) {
    const left = Math.floor(x0 * W),
      top = Math.floor(y0 * H);
    const w = Math.max(1, Math.min(W, Math.ceil(x1 * W)) - left),
      h = Math.max(1, Math.min(H, Math.ceil(y1 * H)) - top);
    let shade = fill;
    if (fill === "auto") {
      const i = (top * W + left) * 4;
      shade = `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`;
    }
    const box = (body) =>
      Buffer.from(
        `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`,
      );
    if (fill !== undefined)
      layers.push({
        input: box(`<rect width='${w}' height='${h}' fill='${shade ?? "#000"}'/>`),
        left,
        top,
        blend: fill === null ? "dest-out" : "over",
      });
    if (o.mark || o.word) {
      const [aw, ah] = o.turn ? [h, w] : [w, h];
      const turn = o.turn
        ? `translate(${w / 2} ${h / 2}) rotate(${o.turn}) translate(${-aw / 2} ${-ah / 2})`
        : "";
      const pad = `translate(${aw * 0.04} ${ah * 0.08}) scale(.92 .84)`;
      layers.push({
        input: box(
          `<g transform='${o.flip ? `translate(0 ${h}) scale(1 -1)` : ""} ${turn} ${pad}'>${art(o, aw, ah)}</g>`,
        ),
        left,
        top,
      });
    }
  }
  const out = sharp(await source.composite(layers).png().toBuffer());
  texture.setImage(
    new Uint8Array(
      await (
        mime === "image/webp"
          ? out.webp({ quality: 88 })
          : mime === "image/jpeg"
            ? out.flatten().jpeg({ quality: 88 })
            : out.png({ compressionLevel: 9 })
      ).toBuffer(),
    ),
  );
}

function* meshes(doc) {
  for (const node of doc.getRoot().listNodes())
    for (const prim of node.getMesh()?.listPrimitives() ?? [])
      if (prim.getIndices())
        yield { node, prim, name: `${node.getName()}|${prim.getMaterial()?.getName()}` };
}

/** World positions and the welded piece each vertex belongs to. */
function weld({ node, prim }) {
  const P = prim.getAttribute("POSITION"),
    ix = prim.getIndices().getArray(),
    m = node.getWorldMatrix(),
    W = [],
    rep = [],
    seen = new Map();
  for (let i = 0; i < P.getCount(); i++) {
    W.push(apply(m, P.getElement(i, [])));
    const k = W[i].map((v) => Math.round(v * 5000)).join();
    if (!seen.has(k)) seen.set(k, i);
    rep.push(seen.get(k));
  }
  const up = rep.slice();
  const find = (i) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  for (let i = 0; i < ix.length; i += 3) {
    up[find(rep[ix[i]])] = find(rep[ix[i + 1]]);
    up[find(rep[ix[i + 1]])] = find(rep[ix[i + 2]]);
  }
  return { W, ix, piece: (i) => find(rep[i]) };
}

/** Deletes the pieces that lie wholly inside the box and returns their points. */
function cut(doc, { box, only }) {
  const removed = [];
  let host;
  for (const item of meshes(doc)) {
    if ((only && !only.test(item.name)) || item.node.getName().endsWith("emblem")) continue;
    const { W, ix, piece } = weld(item),
      out = new Set(),
      gone = new Map();
    for (const i of ix) {
      const p = W[i],
        k = piece(i);
      if (p.some((v, q) => v < box[q] || v > box[q + 3])) out.add(k);
      else gone.set(k, [...(gone.get(k) ?? []), p]);
    }
    const kept = [];
    for (let i = 0; i < ix.length; i += 3)
      if (out.has(piece(ix[i]))) kept.push(ix[i], ix[i + 1], ix[i + 2]);
    if (kept.length === ix.length) continue;
    for (const [k, points] of gone) if (!out.has(k)) for (const p of points) removed.push(p);
    host ??= item.node;
    const old = item.prim.getIndices();
    item.prim.setIndices(
      doc
        .createAccessor()
        .setType("SCALAR")
        .setBuffer(old.getBuffer())
        .setArray(new ix.constructor(kept.length ? kept : [0, 0, 0])),
    );
  }
  return { removed, host };
}

const SIDE = { f: [0, 0, 1], b: [0, 0, -1], l: [1, 0, 0], r: [-1, 0, 0] };
/** Flat badge facing the given side, tilted to follow the panel the old badge sat on. */
function place(points, side, box) {
  const n0 = SIDE[side],
    a = side === "f" || side === "b" ? 2 : 0;
  const pts = points.length
    ? points
    : [box.slice(0, 3), box.slice(3)].map((p) =>
        p.map((v, i) => (i === a ? (n0[a] > 0 ? box[a + 3] : box[a]) : v)),
      );
  // Least squares depth = k * height, over the outer face only.
  const my = pts.reduce((s, p) => s + p[1], 0) / pts.length,
    md = pts.reduce((s, p) => s + p[a], 0) / pts.length;
  let sy = 0,
    sd = 0;
  for (const p of pts) {
    sy += (p[1] - my) ** 2;
    sd += (p[1] - my) * (p[a] - md);
  }
  const k = sy > 1e-9 ? Math.max(-3, Math.min(3, sd / sy)) : 0;
  const n = unit(n0.map((v, i) => (i === 1 ? -k * n0[a] : v)));
  const right = unit(cross([0, 1, 0], n)),
    up = cross(n, right);
  const range = (d) =>
    pts.reduce(([l, h], p) => [Math.min(l, dot(p, d)), Math.max(h, dot(p, d))], [1e9, -1e9]);
  const [r0, r1] = range(right),
    [u0, u1] = range(up),
    [, top] = range(n);
  return {
    n,
    right,
    up,
    w: r1 - r0,
    h: u1 - u0,
    at: along(along(along([0, 0, 0], right, (r0 + r1) / 2), up, (u0 + u1) / 2), n, top + 0.002),
  };
}

export async function debrand(name) {
  const car = CARS[name],
    file = `public/assets/${name}.glb`;
  const fresh = process.env.FROM && `${process.env.FROM}/${file.split("/").pop()}`;
  const bytes = fresh
    ? readFileSync(fresh)
    : execFileSync("git", ["show", `${BASE}:${file}`], { cwd: root, maxBuffer: 1 << 28 });
  const doc = await io.readBinary(new Uint8Array(bytes));
  const G = doc.getRoot(),
    buffer = G.listBuffers()[0],
    notes = [];

  const done = new Map();
  for (const [re, rects] of car.tex ?? [])
    for (const m of G.listMaterials())
      if (re.test(m.getName()))
        for (const t of [m.getBaseColorTexture(), m.getEmissiveTexture()])
          if (t && !done.has(t)) done.set(t, rects);
  for (const [t, rects] of done) await paint(t, rects);

  const jobs = [];
  for (const swap of car.swaps ?? []) {
    const { removed, host } = cut(doc, swap);
    if (!removed.length && !swap.add) {
      notes.push("kosong " + JSON.stringify(swap.box));
      continue;
    }
    if (!swap.mark && !swap.word) continue;
    const spot = place(removed, swap.side, swap.box);
    if (swap.size) [spot.w, spot.h] = swap.size;
    else if (swap.mark && !swap.back) spot.w = spot.h = Math.max(spot.w, spot.h);
    if (swap.at) spot.at = swap.at;
    if (swap.dx) spot.at = along(spot.at, spot.right, swap.dx);
    if (swap.dy) spot.at = along(spot.at, spot.up, swap.dy);
    if (swap.dn) spot.at = along(spot.at, spot.n, swap.dn);
    if (swap.tilt) {
      const c = Math.cos((swap.tilt * Math.PI) / 180),
        q = Math.sin((swap.tilt * Math.PI) / 180),
        f = Math.sign(spot.n[2]);
      Object.assign(spot, { n: [0, q, c * f], up: [0, c, -q * f] });
    }
    if (swap.turn)
      [spot.right, spot.up, spot.w, spot.h] = [spot.up, spot.right.map((v) => -v), spot.h, spot.w];
    if (swap.rot) {
      const c = Math.cos((swap.rot * Math.PI) / 180),
        q = Math.sin((swap.rot * Math.PI) / 180),
        { right, up } = spot;
      spot.right = right.map((v, i) => v * c + up[i] * q);
      spot.up = up.map((v, i) => v * c - right[i] * q);
    }
    jobs.push({
      ...spot,
      look: swap,
      host:
        (swap.on && G.listNodes().find((n) => n.getName() === swap.on)) ??
        host ??
        [...meshes(doc)].find((m) => /paint|cab/i.test(m.name) && !/door/.test(m.name)).node,
    });
  }
  if (car.tag) {
    const { out, deg, x, lean, size, ...look } = car.tag,
      a = (deg * Math.PI) / 180;
    for (const node of G.listNodes()) {
      if (!/^gt-wheel-\d-rim$/.test(node.getName())) continue;
      const points = [...meshes(doc)].filter((m) => m.node === node).flatMap((m) => weld(m).W);
      const mid = (i) =>
        (Math.min(...points.map((p) => p[i])) + Math.max(...points.map((p) => p[i]))) / 2;
      // Both sides share one casting, mirrored, so the lettering keeps its place along the car.
      const s = Math.sign(mid(0)),
        c = Math.cos(a),
        q = Math.sin(a),
        spoke = [s * lean, q, -c].map((v) => v * s);
      const right = unit(spoke),
        up = unit(cross(unit([s, 0, 0]), unit([0, q * s, -c * s]))),
        n = cross(right, up);
      jobs.push({
        at: along([mid(0) + s * x, mid(1) + q * out, mid(2) - c * out], n, 0.004),
        n,
        right,
        up,
        w: size[0],
        h: size[1],
        look,
        host: node,
      });
    }
  }
  if (car.cap) {
    const [radius, mark] = car.cap;
    for (const node of G.listNodes()) {
      if (!/^(gt-wheel-\d-rim|wheel-\d-rim)$/.test(node.getName()) || !node.getMesh()) continue;
      const parts = [...meshes(doc)]
        .filter((m) => m.node === node)
        .map((m) => weld(m).W)
        .flat();
      const lo = [0, 1, 2].map((i) => Math.min(...parts.map((p) => p[i]))),
        hi = [0, 1, 2].map((i) => Math.max(...parts.map((p) => p[i])));
      const c = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2),
        s = Math.sign(c[0]);
      const wheel = node.getName().replace(/-rim$/, "");
      const all = [...meshes(doc)]
        .filter((m) => m.node.getName().startsWith(wheel))
        .map((m) => weld(m).W)
        .flat();
      const x = Math.max(
        ...all.filter((p) => Math.hypot(p[1] - c[1], p[2] - c[2]) < radius).map((p) => p[0] * s),
        -9,
      );
      if (x < 0) continue;
      jobs.push({
        at: [x * s + s * 0.002, c[1], c[2]],
        n: [s, 0, 0],
        right: [0, 0, -s],
        up: [0, 1, 0],
        w: radius * 2,
        h: radius * 2,
        look: { mark, back: "round" },
        host: node,
      });
    }
  }
  if (car.hub) {
    // Workshop rims face +X around the origin.
    const [radius, mark] = car.hub,
      items = [...meshes(doc)];
    const near = items.flatMap((m) => weld(m).W).filter((p) => Math.hypot(p[1], p[2]) < radius);
    jobs.push({
      at: [Math.max(...near.map((p) => p[0])) + 0.003, 0, 0],
      n: [1, 0, 0],
      right: [0, 0, -1],
      up: [0, 1, 0],
      w: radius * 2,
      h: radius * 2,
      look: { mark, back: "round" },
      host: null,
    });
  }

  if (jobs.length) {
    // One small atlas per vehicle: every distinct badge gets its own row.
    const looks = new Map();
    for (const j of jobs) {
      const key = JSON.stringify([j.look.mark, j.look.word, j.look.back, j.look.color]);
      if (!looks.has(key))
        looks.set(key, {
          look: j.look,
          w: j.look.word || j.w > j.h * 1.4 ? 256 : 128,
          h: j.look.word
            ? Math.round(Math.max(28, Math.min(96, (256 * j.h) / j.w)))
            : j.w > j.h * 1.4
              ? Math.round((256 * j.h) / j.w)
              : 128,
        });
      j.key = key;
    }
    let y = 0;
    for (const l of looks.values()) {
      l.y = y;
      y += l.h + 4;
    }
    const H = 2 ** Math.ceil(Math.log2(y));
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='256' height='${H}'>${[...looks.values()].map((l) => `<svg x='0' y='${l.y}' width='${l.w}' height='${l.h}'>${art(l.look, l.w, l.h)}</svg>`).join("")}</svg>`;
    const image = await sharp(Buffer.from(svg)).png({ palette: true }).toBuffer();
    const texture = doc
      .createTexture("emblem")
      .setMimeType("image/png")
      .setImage(new Uint8Array(image));
    const material = doc
      .createMaterial("emblem")
      .setBaseColorTexture(texture)
      .setAlphaMode("MASK")
      .setAlphaCutoff(0.5)
      .setMetallicFactor(0.35)
      .setRoughnessFactor(0.35);
    // Badges on the fixed body share one mesh.
    const body = G.listNodes().find((n) => n.getName() === "gt-body-paint");
    const hosts = new Map();
    for (const j of jobs) if (body && /^gt-body-/.test(j.host?.getName())) j.host = body;
    for (const j of jobs) hosts.set(j.host, [...(hosts.get(j.host) ?? []), j]);
    for (const [host, list] of hosts) {
      const pos = [],
        nor = [],
        uv = [],
        idx = [],
        c = list[0].at;
      for (const j of list) {
        const l = looks.get(j.key),
          v = pos.length / 3;
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          pos.push(...sub(along(along(j.at, j.right, (a * j.w) / 2), j.up, (b * j.h) / 2), c));
          nor.push(...j.n);
          uv.push(((a + 1) / 2) * (l.w / 256), (l.y + ((1 - b) / 2) * l.h) / H);
        }
        idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
      }
      const acc = (type, array) =>
        doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
      const prim = doc
        .createPrimitive()
        .setMaterial(material)
        .setIndices(acc("SCALAR", new Uint16Array(idx)))
        .setAttribute("POSITION", acc("VEC3", new Float32Array(pos)))
        .setAttribute("NORMAL", acc("VEC3", new Float32Array(nor)))
        .setAttribute("TEXCOORD_0", acc("VEC2", new Float32Array(uv)));
      const label = (host?.getName() || "rim") + "-emblem";
      const node = doc.createNode(label).setMesh(doc.createMesh(label).addPrimitive(prim));
      if (host) {
        const m = invert(host.getWorldMatrix()),
          t = apply(m, c);
        node.setMatrix([...m.slice(0, 12), ...t, 1]);
        host.addChild(node);
      } else {
        node.setTranslation(c);
        G.listScenes()[0].addChild(node);
      }
    }
  }
  for (const a of G.listAccessors()) if (!a.listParents().some((p) => p !== G)) a.dispose();
  for (const e of G.listExtensionsUsed())
    if (e.extensionName === EXTMeshoptCompression.EXTENSION_NAME)
      e.setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(root + file, doc);
  return `${name}: ${jobs.length} emblem, ${done.size} tekstur ${notes.join("; ")}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const want = process.argv.slice(2);
  for (const name of Object.keys(CARS))
    if (!want.length || want.some((w) => name.includes(w))) console.log(await debrand(name));
}
