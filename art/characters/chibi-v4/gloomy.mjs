import * as T from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";

const { abs, sin, cos, PI } = Math;
const { lerp, smoothstep } = T.MathUtils;

// Work in the same Y-up bind space as the Blender cages. Each ring gives
// height, half-width, half-depth and optionally the horizontal offsets.
function loft(rows, sides = 24, drape) {
  const vertices = [],
    faces = [];
  for (const [i, [y, w, d, x = 0, z = 0]] of rows.entries()) {
    for (let j = 0; j < sides; j++) {
      const a = (2 * PI * j) / sides,
        p = [x + w * sin(a), y, z + d * cos(a)];
      vertices.push(...(drape ? drape(p, a, i) : p));
      if (i) {
        const lo = (i - 1) * sides + j,
          next = (i - 1) * sides + ((j + 1) % sides);
        faces.push(lo, next, lo + sides, next, next + sides, lo + sides);
      }
    }
  }
  const g = new T.BufferGeometry()
    .setAttribute("position", new T.Float32BufferAttribute(vertices, 3))
    .setIndex(faces);
  g.computeVertexNormals();
  return g;
}

function tube(points, radius, steps = 12) {
  return new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
    steps,
    radius,
    6,
  );
}

function paint(g, color) {
  const c = new T.Color(color),
    rgb = [];
  for (let i = 0; i < g.attributes.position.count; i++) rgb.push(c.r, c.g, c.b);
  return g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
}

function join(parts) {
  return mergeGeometries(
    parts.map((g) => {
      g.deleteAttribute("uv");
      return g.index ? g : mergeVertices(g);
    }),
  );
}

function group(parent, slot, id) {
  const o = new T.Group();
  o.name = "Wardrobe_" + slot + "_" + id + "_" + parent.name;
  o.userData = { wardrobeSlot: slot, wardrobeId: id };
  parent.add(o);
  return o;
}

function add(parent, label, geometry, material) {
  const m = new T.Mesh(geometry, material);
  m.name = parent.name + "_" + label;
  parent.add(m);
  return m;
}

// Project ink and exposed threads onto the actual cloth. The same body
// morphs then stretch the print and the fabric by the same amount.
function surface(g) {
  const target = new T.Mesh(g);
  const ray = new T.Raycaster();
  return (x, y, offset = 0) => {
    ray.set(new T.Vector3(x, y, 1), new T.Vector3(0, 0, -1));
    const hit = ray.intersectObject(target, false)[0];
    if (!hit) throw new Error("Gloomy pattern misses its panel at " + [x, y]);
    return [x, y, hit.point.z + offset];
  };
}

function skull(at) {
  const contour = new T.Shape()
    .moveTo(-0.072, -0.046)
    .bezierCurveTo(-0.139, -0.028, -0.098, 0.093, 0, 0.093)
    .bezierCurveTo(0.1, 0.093, 0.139, -0.028, 0.072, -0.046)
    .lineTo(0.042, -0.052)
    .lineTo(0.032, -0.073)
    .lineTo(0.016, -0.073)
    .lineTo(0.012, -0.058)
    .lineTo(0.008, -0.079)
    .lineTo(-0.008, -0.079)
    .lineTo(-0.012, -0.058)
    .lineTo(-0.015, -0.073)
    .lineTo(-0.032, -0.073)
    .lineTo(-0.042, -0.052)
    .closePath();
  for (const s of [-1, 1]) {
    const eye = new T.Path();
    eye.absellipse(s * 0.048, 0.009, 0.032, 0.037, 0, PI * 2, true, 0.32 * s);
    contour.holes.push(eye);
  }
  contour.holes.push(
    new T.Path().moveTo(0, -0.016).lineTo(0.012, -0.041).lineTo(-0.012, -0.041).closePath(),
  );
  const g = new TessellateModifier(0.029, 7).modify(new T.ShapeGeometry(contour, 6));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i), 1.335 + p.getY(i), 0.0038));
  g.computeVertexNormals();
  return paint(g, "#737071");
}

function hoodie({ find, materials, skin, garment, bone, spine }, print) {
  const top = group(find("Body"), "top", "gloomy-hoodie");
  const jacket = materials.get("jacket"),
    trim = materials.get("trim");
  const cloth = loft(
    [
      [0.967, 0.241, 0.177],
      [0.965, 0.279, 0.204],
      [0.98, 0.282, 0.205],
      [1.013, 0.276, 0.201],
      [1.053, 0.263, 0.19],
      [1.083, 0.27, 0.195],
      [1.159, 0.263, 0.189],
      [1.277, 0.251, 0.187],
      [1.399, 0.259, 0.191],
      [1.483, 0.273, 0.187],
      [1.537, 0.266, 0.165],
      [1.582, 0.205, 0.135],
      [1.606, 0.115, 0.112],
      [1.614, 0.045, 0.071],
    ],
    36,
    ([x, y, z], a, i) => {
      const k = 1 - smoothstep(y, 1.032, 1.218);
      return [
        x,
        y + k * (0.008 * cos(3 * a + 0.3) + 0.008 * sin(2 * a + i * 0.49)),
        z + k * 0.005 * cos(5 * a + i * 0.7),
      ];
    },
  );
  const at = surface(cloth);
  add(top, "OversizeTee", cloth, jacket);
  const border = loft(
    [
      [0.936, 0.248, 0.178],
      [0.935, 0.273, 0.201],
      [0.944, 0.275, 0.201],
      [0.981, 0.273, 0.199],
      [0.992, 0.252, 0.18],
    ],
    36,
    ([x, y, z], a) => [x, y + 0.009 * cos(3 * a + 0.3), z],
  );
  const hood = loft(
    [
      [1.293, 0.009, 0.007, 0, -0.182],
      [1.319, 0.084, 0.026, 0, -0.196],
      [1.376, 0.142, 0.05, 0, -0.199],
      [1.408, 0.161, 0.053, 0, -0.192],
      [1.435, 0.183, 0.036, 0, -0.182],
      [1.45, 0.19, 0.057, 0, -0.18],
      [1.504, 0.199, 0.052, 0, -0.153],
      [1.552, 0.173, 0.044, 0, -0.121],
      [1.578, 0.147, 0.026, 0, -0.112],
      [1.582, 0.087, 0.009, 0, -0.096],
    ],
    24,
    ([x, y, z]) => [x, y + 0.058 * (x / 0.2) ** 2, z],
  );
  const collar = loft(
    [
      [1.498, 0.138, 0.136],
      [1.537, 0.188, 0.173],
      [1.577, 0.186, 0.158],
      [1.598, 0.178, 0.16],
      [1.607, 0.162, 0.152],
      [1.605, 0.134, 0.129],
      [1.571, 0.102, 0.104],
    ],
    32,
    ([x, y, z], a) => [x, y - 0.069 * Math.max(0, cos(a)) ** 10, z + 0.022 * cos(a)],
  );
  const red = [hood, border, collar],
    ink = [skull(at)];
  for (const s of [-1, 1]) {
    const end = 1.423 + s * 0.009;
    const cord = [
      at(0.054 * s, 1.535, 0.008),
      at(0.063 * s, 1.495, 0.013),
      at(0.068 * s, 1.452, 0.012),
      at(0.066 * s, end, 0.011),
    ];
    red.push(tube(cord, 0.007, 8));
    ink.push(paint(tube([cord[3], at(0.066 * s, end - 0.014, 0.011)], 0.0075, 2), "#a8a29c"));
    ink.push(paint(new T.TorusGeometry(0.011, 0.0035, 5, 10).translate(...cord[0]), "#969190"));
  }
  add(top, "FoldedHood", join(red), trim);
  add(top, "SkullPrint", join(ink), print);

  for (const [side, sign] of [
    ["Left", -1],
    ["Right", 1],
  ]) {
    const parent = group(find(side + "Arm"), "top", "gloomy-hoodie");
    const arm = bone(side + "Arm"),
      elbow = bone(side + "Elbow");
    function sleeve(label, g, material) {
      if (sign < 0) {
        g.scale(-1, 1, 1);
        g.index.array.reverse();
      }
      skin(g, (x, y, z) => {
        const lower = 1 - smoothstep(y, 1.166 + z * 0.22, 1.29 - z * 0.22);
        const shoulder = (1 - smoothstep(abs(x), 0.165, 0.289)) * smoothstep(y, 1.38, 1.53);
        return [elbow, spine, arm, lower, shoulder];
      });
      garment(parent, parent.name + "_" + label, g, material);
    }
    sleeve(
      "DropShoulder",
      loft(
        [
          [1.221, 0.068, 0.068, 0.311],
          [1.206, 0.111, 0.114, 0.311],
          [1.212, 0.124, 0.124, 0.311],
          [1.236, 0.122, 0.125, 0.31],
          [1.262, 0.116, 0.119, 0.306],
          [1.356, 0.106, 0.11, 0.295],
          [1.475, 0.118, 0.119, 0.268],
          [1.532, 0.109, 0.111, 0.25],
          [1.573, 0.082, 0.082, 0.226],
          [1.59, 0.044, 0.054, 0.196],
          [1.593, 0.012, 0.013, 0.184],
        ],
        20,
        ([x, y, z]) => [x, y - 0.109 * (x - 0.312), z],
      ),
      jacket,
    );
    // Six shared circular boundaries maintain contact on both sides of
    // every stripe even when the elbow bends and the cuff fans out.
    const rows = [
      [0.96, 0.013, 0.013, 0.332],
      [0.932, 0.063, 0.061, 0.334],
      [0.925, 0.102, 0.099, 0.334],
      [0.935, 0.107, 0.104, 0.334],
      [0.973, 0.101, 0.1, 0.33],
      [1.018, 0.093, 0.094, 0.327],
      [1.062, 0.088, 0.087, 0.326],
      [1.109, 0.081, 0.084, 0.323],
      [1.152, 0.079, 0.081, 0.32],
      [1.196, 0.081, 0.081, 0.316],
      [1.25, 0.084, 0.086, 0.309],
    ];
    const bands = [[], []];
    for (let k = 0; k < 7; k++) {
      const i = k === 0 ? 0 : k + 3;
      bands[k % 2].push(
        loft(rows.slice(i, k + 5), 20, ([x, y, z]) => [x, y - 0.124 * (x - 0.322), z]),
      );
    }
    sleeve("WineRib", join(bands[0]), trim);
    sleeve("HeatherRib", paint(join(bands[1]), "#756969"), print);
  }
}

function denim({ find, materials, skin, garment, spine, joints, legWeights }, print) {
  const parent = group(find("Body"), "bottom", "gloomy-jeans");
  // Keep the continuous rise and weights of the fitted jeans, opening
  // each leg gradually below the knee so it breaks over the shoe.
  const g = find("Wardrobe_bottom_jeans_Body_V3Trousers").geometry.clone();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      s = x < 0 ? -1 : 1;
    const flare = 1 - smoothstep(y, 0.232, 0.603);
    const ease = 1 - smoothstep(y, 0.672, 0.814);
    const shift = 1 - smoothstep(y, 0.173, 0.273);
    const ripple = 0.006 * sin(51 * y + 11 * x + 8 * z) * flare;
    const ankle = 1 - smoothstep(y, 0.215, 0.31);
    const axis = 0.126 * s;
    p.setXYZ(
      i,
      axis +
        (x - axis) * (1 + 0.094 * ease + 0.387 * flare + 0.129 * ankle) +
        s * (0.006 * flare + ripple),
      y -
        shift * (0.081 - 0.035 * smoothstep(z, 0.01, 0.09)) +
        0.009 * flare * sin(28 * x + 32 * y),
      z * (1 + 0.068 * ease + 0.46 * flare + 0.23 * ankle) + ripple,
    );
  }
  g.computeVertexNormals();
  garment(parent, parent.name + "_Flare", g, materials.get("pants"));
  const at = surface(g);
  const windows = [],
    threads = [];
  for (const [cx, cy, tilt, w, h] of [
    [-0.136, 0.782, -0.178, 0.062, 0.044],
    [0.133, 0.69, 0.117, 0.068, 0.035],
    [0.139, 0.451, -0.085, 0.057, 0.044],
  ]) {
    // Frayed denim alternates short, opaque yarns over a skin-dyed inset.
    const strip = (y0, y1, width, offset, k) => {
      const positions = [],
        indices = [];
      for (let j = 0; j <= 8; j++) {
        const u = (j / 4 - 1) * width;
        const y = cy + u * tilt + 0.0017 * sin(j * 2.67 + k);
        for (const edge of [y0, y1]) positions.push(...at(cx + u, y + edge, offset));
        const a = j * 2;
        if (j) indices.push(a - 2, a, a - 1, a - 1, a, a + 1);
      }
      const panel = new T.BufferGeometry()
        .setAttribute("position", new T.Float32BufferAttribute(positions, 3))
        .setIndex(indices);
      panel.computeVertexNormals();
      return panel;
    };
    windows.push(strip(-h * 0.71, h * 0.71, w * 0.79, 0.0038, 0));
    for (let k = 0; k < 8; k++) {
      const y = (k - 3.5) * h * 0.271;
      const dh = h * (k === 3 || k === 4 ? 0.036 : 0.129);
      threads.push(
        strip(y - dh, y + dh, w * (0.87 + 0.16 * sin(k * 4 + cy * 19)), 0.007 + k * 0.00012, k),
      );
    }
    threads.push(strip(h * 1.38, h * 1.49, w * 0.78, 0.004, 11));
  }
  for (const [label, parts, mat] of [
    ["Inset", windows, "skin"],
    ["Fray", threads, "hem"],
  ]) {
    garment(parent, parent.name + "_" + label, skin(join(parts), legWeights), materials.get(mat));
  }
  // Pocket chain, weighted across the same hip transition as the waistband.
  const chain = [];
  for (let i = 0; i <= 11; i++) {
    const t = i / 11,
      a = 0.693 + 1.18 * t;
    const link = new T.TorusGeometry(0.012, 0.0035, 4, 8)
      .scale(1.44, 1, 1)
      .rotateX(i % 2 ? 0.82 : 0)
      .rotateZ(-0.65 * cos(PI * t))
      .rotateY(a)
      .translate(0.259 * sin(a), 0.949 - 0.11 * sin(PI * t), 0.185 * cos(a));
    chain.push(link);
  }
  const metal = paint(join(chain), "#a9a5aa");
  skin(metal, (x, y) => {
    const hip = smoothstep(y, 0.85, 1.016);
    return [spine, joints.Left.leg, joints.Right.leg, hip, 0];
  });
  garment(parent, parent.name + "_Chain", metal, print);
}

export function gloomy(ctx) {
  const { find, materials } = ctx;
  const print = new T.MeshStandardMaterial({
    name: "GloomyInk",
    vertexColors: true,
    roughness: 0.82,
  });
  materials.set(print.name, print);
  hoodie(ctx, print);
  denim(ctx, print);
  // Identical last and outsole keep the planted area and toe spring of
  // the baked gait. Both layers are independently recolourable.
  for (const side of ["Left", "Right"]) {
    const source = find("Wardrobe_footwear_slip-on_" + side + "Knee");
    const shoe = group(find(side + "Foot"), "footwear", "gloomy-shoes");
    shoe.updateWorldMatrix(true, false);
    const fit = shoe.matrixWorld.clone().invert().multiply(source.matrixWorld);
    const piece = (key) =>
      find(source.name + "_" + key)
        .geometry.clone()
        .applyMatrix4(fit);
    const canvas = piece("upper");
    // Low canvas throat leaves room for the oversized denim cuffs when
    // the forefoot bends. The rubber contact surface remains unaltered.
    const vertices = canvas.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const y = vertices.getY(i);
      vertices.setY(i, y - 0.029 * smoothstep(y, -0.092, -0.009));
    }
    canvas.computeVertexNormals();
    add(shoe, "Canvas", canvas, materials.get("shoes"));
    add(shoe, "Rubber", piece("detail").deleteAttribute("color"), materials.get("laces"));
  }
}
