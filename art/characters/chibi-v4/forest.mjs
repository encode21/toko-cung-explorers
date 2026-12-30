// Anak Hutan. Cut the flounces in bind space so the scallops, piping and
// embroidered stars share the same skirt deformation and body shape.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { sin, cos, PI, abs, pow } = Math;
const { lerp, smoothstep } = T.MathUtils;
const TAU = 2 * PI;
const gold = 0xead29e;
const pearl = 0xfff8e8;

function cloth(rows, columns, point, loop = true) {
  const xyz = [],
    colors = [],
    indices = [];
  const tint = new T.Color();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const [x, y, z, shade = 0xffffff] = point(r, c / (loop ? columns : columns - 1));
      xyz.push(x, y, z);
      tint.setHex(shade).toArray(colors, colors.length);
      if (!r || (!loop && c === columns - 1)) continue;
      const a = (r - 1) * columns + c,
        b = (r - 1) * columns + ((c + 1) % columns);
      indices.push(a, b, a + columns, b, b + columns, a + columns);
    }
  }
  const g = new T.BufferGeometry().setIndex(indices);
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function contour(path, n = 24) {
  return cloth(path.length, n, (j, u) => {
    const [y, rx, rz = rx, x = 0, z = 0, tint] = path[j];
    return [x + rx * sin(TAU * u), y, z + rz * cos(TAU * u), tint];
  });
}

function petal(x, y, z, rx, ry, rz, roll, angle) {
  const segments = rx > 0.05 ? 12 : 7;
  return new T.SphereGeometry(1, segments, Math.ceil(segments / 2))
    .scale(rx, ry, rz)
    .rotateZ(roll)
    .rotateY(angle)
    .translate(x, y, z);
}

// A material batch per joint and dye, including undyed embroidery and lining.
export function forest({ materials, find, skin, garment, bone, spine, joints, legWeights }) {
  function textile(name, dye, color) {
    const m = new T.MeshStandardMaterial({
      name,
      color,
      roughness: 0.7,
      vertexColors: true,
      side: T.DoubleSide,
    });
    if (dye) m.userData.dye = dye;
    materials.set(name, m);
    return m;
  }
  const ivory = textile("ForestChiffon", "jacket", 0xfff9ec);
  const olive = textile("ForestSatin", "trim", 0x848e51);
  const silk = textile("ForestPetals", "pants", 0xfff9ec);
  const sage = textile("ForestLeaves", "hem", 0x708670);
  const shoe = textile("ForestLeather", "shoes", 0xfff9ec);
  const band = textile("ForestAnkle", "laces", 0x96a462);
  const detail = textile("ForestEmbroidery", null, 0xffffff);

  function group(slot, id, parent = "Body") {
    const g = new T.Group();
    g.name = ["Wardrobe", slot, id, parent].join("_");
    g.userData = { wardrobeSlot: slot, wardrobeId: id };
    find(parent).add(g);
    g.updateWorldMatrix(true, false);
    return g;
  }
  function batch(g, weights) {
    const pieces = new Map();
    function put(m, geo, color = 0xffffff) {
      geo.deleteAttribute("uv");
      if (!geo.index)
        geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
      if (!geo.attributes.color) {
        const tint = new T.Color(color);
        const data = new Float32Array(geo.attributes.position.count * 3);
        for (let i = 0; i < data.length; i += 3) tint.toArray(data, i);
        geo.setAttribute("color", new T.BufferAttribute(data, 3));
      }
      if (!pieces.has(m)) pieces.set(m, []);
      pieces.get(m).push(geo);
    }
    function flower(x, y, z, r, angle) {
      for (let i = 0; i < 5; i++) {
        const a = (TAU * i) / 5,
          dx = r * 0.53 * sin(a);
        put(
          detail,
          petal(
            x + dx * cos(angle),
            y + r * 0.53 * cos(a),
            z - dx * sin(angle),
            0.36 * r,
            0.51 * r,
            0.18 * r,
            -a,
            angle,
          ),
          i % 2 === 0 ? 0xffb4a1 : 0xffcbb6,
        );
      }
      put(
        detail,
        petal(
          x + 0.17 * r * sin(angle),
          y,
          z + 0.17 * r * cos(angle),
          0.32 * r,
          0.32 * r,
          0.24 * r,
          0,
          angle,
        ),
        0xffdf82,
      );
    }
    function finish(batchName) {
      for (const [mat, parts] of pieces) {
        const geo = mergeGeometries(parts),
          name = batchName ?? g.name + "_" + mat.name + (weights ? "_Drape" : "");
        // Preserve the ivory folds under the bright shop key light.
        if (mat === ivory || mat === silk || mat === shoe) {
          const { color } = geo.attributes;
          const brightness = mat === silk ? 0.805 : 0.845;
          for (let i = 0; i < color.array.length; i++) color.array[i] *= brightness;
        }
        if (weights) garment(g, name, skin(geo, weights), mat);
        else {
          const mesh = new T.Mesh(geo.applyMatrix4(g.matrixWorld.clone().invert()), mat);
          mesh.name = name;
          g.add(mesh);
        }
      }
    }
    return { put, flower, finish };
  }

  const dress = group("top", "forest-dress");
  const top = batch(dress);
  // Bare shoulders meet the separate green choker above the neckline.
  top.put(
    materials.get("skin"),
    contour([
      [1.435, 0.235, 0.155],
      [1.502, 0.251, 0.169],
      [1.545, 0.24, 0.151],
      [1.573, 0.207, 0.136],
      [1.608, 0.117, 0.103],
      [1.65, 0.094, 0.092],
    ]),
  );
  top.put(
    ivory,
    contour([
      [0.986, 0.229, 0.156],
      [1.062, 0.241, 0.17],
      [1.15, 0.235, 0.169],
      [1.26, 0.233, 0.174],
      [1.33, 0.246, 0.182],
      [1.417, 0.263, 0.198],
      [1.477, 0.257, 0.187],
      [1.497, 0.251, 0.174],
    ]),
  );
  // A folded ribbon held by the detachable lily brooch. Shape the loops
  // along the chest rather than placing the ends on a flat plane.
  for (const s of [-1, 1]) {
    top.put(
      olive,
      cloth(11, 12, (i, u) => {
        const t = Math.min(i / 8, 1),
          a = TAU * u;
        const close = [1, 0.88, 0.01][Math.max(0, i - 8)];
        const half = (0.022 + 0.051 * sin(PI * 0.71 * t)) * close;
        const x = 0.19 * t + 0.014 * sin(a) * t * t * close + 0.009 * (i > 8 ? 1 : 0);
        return [
          s * x,
          1.419 + half * sin(a) + 0.013 * t,
          0.211 - 0.054 * t * t + (0.018 + 0.012 * t) * cos(a) * close + 0.008 * cos(2 * a) * close,
          i > 8 ? 0xdcd7c0 : 0xffffff,
        ];
      }),
    );
    top.put(
      olive,
      cloth(
        10,
        6,
        (i, u) => {
          const t = i / 9;
          const x = 0.034 + 0.078 * t;
          const edge = (u - 0.5) * (0.055 + 0.024 * t);
          return [
            s * (x + edge),
            1.42 - 0.345 * t - 0.032 * abs(u - 0.5) * t * t,
            0.216 -
              0.016 * sin(t * PI) +
              0.008 * t * t -
              0.022 * smoothstep(t, 0.46, 0.82) +
              0.008 * cos(u * TAU - 2 * t),
            i === 9 ? 0xfff9ac : 0xffffff,
          ];
        },
        false,
      ),
    );
  }
  top.put(olive, petal(0, 1.419, 0.216, 0.054, 0.048, 0.026, 0, 0));
  top.finish();

  const skirt = group("bottom", "forest-skirt");
  // The stocking stripe and miniature leaves follow the same knee weights.
  const tights = batch(skirt, (x, y, z) => {
    if (y < 0.695) return legWeights(x, y, z);
    const follow = smoothstep(y, 0.695, 0.957);
    return [spine, x < 0 ? joints.Left.leg : joints.Right.leg, 0, follow, 1 - follow];
  });
  const socks = [
    [0.157, 0.061, 0.061, 0],
    [0.236, 0.065, 0.067, -0.001],
    [0.325, 0.07, 0.076, -0.007],
    [0.411, 0.08, 0.088, -0.01],
    [0.471, 0.086, 0.093, -0.009],
    [0.523, 0.08, 0.081, -0.003],
    [0.553, 0.075, 0.077, 0.002],
    [0.576, 0.078, 0.08, 0.005],
    [0.621, 0.084, 0.087, 0.002],
    [0.683, 0.095, 0.101, -0.001],
    [0.731, 0.105, 0.111, -0.002],
    [0.781, 0.107, 0.109, 0],
    [0.855, 0.101, 0.108, 0],
    [0.932, 0.09, 0.091, 0],
    [0.998, 0.075, 0.082, 0],
  ];
  for (const s of [-1, 1]) {
    const x = 0.126 * s;
    tights.put(
      silk,
      contour(
        socks.map(([y, rx, rz, z]) => [y, rx, rz, x, z]),
        16,
      ),
    );
    tights.put(
      sage,
      cloth(
        11,
        2,
        (i, u) => {
          const [y, rx, rz, z] = socks[i];
          const a = s * (0.31 + 0.08 * sin(i * 0.76)) + 0.057 * (u * 2 - 1);
          return [x + (rx + 0.002) * sin(a), y, z + (rz + 0.002) * cos(a), 0xf3f5b6];
        },
        false,
      ),
    );
    for (const d of [-1, 1]) {
      tights.put(
        sage,
        petal(
          x + s * 0.028 + d * 0.013,
          0.64 - d * 0.009,
          0.09 - s * d * 0.005,
          0.01,
          0.021,
          0.005,
          -d * 0.82,
          0.3 * s,
        ),
      );
    }
    tights.put(sage, petal(x + s * 0.028, 0.675, 0.095, 0.011, 0.019, 0.005, 0, 0.3 * s));
  }
  tights.finish();

  const panels = batch(skirt, (x, y, z) => {
    const front = smoothstep(z, 0.01, 0.19);
    const swing = lerp(0.43, 0.65, front) * (1 - smoothstep(y, 0.752, 1.054));
    const spread = lerp(0.16, 0.1, front);
    return [
      spine,
      joints.Left.leg,
      joints.Right.leg,
      1 - swing,
      swing * (1 - smoothstep(x, -spread, spread)),
    ];
  });
  // The underskirt closes over the tights at the hip in seated poses.
  panels.put(
    sage,
    contour([
      [0.799, 0.01, 0.012],
      [0.814, 0.207, 0.139],
      [0.884, 0.238, 0.148],
      [0.974, 0.228, 0.144],
    ]),
  );
  // Each scalloped layer clips into the waist seam, with an additional
  // embroidered apron petal at the front and leaf-shaped green lining.
  function flounce(layer, t, v, lift = 0) {
    const [start, edge, radius, petals] = layer;
    const point = pow(0.5 + 0.5 * cos(petals * t), 0.47);
    const y = lerp(start, edge - 0.042 * point + 0.012 * cos(2 * t), v);
    const folds = 0.013 * cos(petals * t) + 0.006 * sin(2 * petals * t);
    const ease = 0.87 * v + 0.13 * v * v;
    const r = lerp(0.238, radius, ease) + folds * v + lift;
    // Leave room at the wrists while belling out below the palms.
    const inset = 0.042 * pow(abs(sin(t)), 5) * sin(PI * v);
    const expand = 0.069 * smoothstep(0.986 - y, 0, 0.19);

    return [(r + expand - inset) * sin(t), y, (r + 0.52 * expand - 0.068) * cos(t)];
  }
  const layers = [
    [1.08, 0.717, 0.351, 12],
    [1.098, 0.798, 0.384, 8],
    [1.143, 0.922, 0.356, 6],
  ];
  for (const [i, layer] of layers.entries()) {
    const levels = [1, 0.951, 0.918, 0.88, 0.835, 0.694, 0.48, 0.26, 0];
    const tier = cloth(levels.length, 64, (j, u) => {
      const tint = [
        0xe8dabd,
        0xfffffb,
        gold,
        gold,
        0xfffcef,
        0xd7c09b,
        0xe4d2b8,
        0xfffcf5,
        0xfffcfa,
      ];
      return [...flounce(layer, TAU * u, levels[j]), i === 0 ? 0xffffff : tint[j]];
    });
    panels.put(i === 0 ? sage : silk, tier);
  }
  // Petal apron over the two side tiers. The side tips part over the legs.
  const apron = [1.15, 0.865, 0.394, 4];
  function tab(u, v, lift = 0) {
    const t = 0.686 * (u - 0.5) * 2;
    const [x, y, z] = flounce(apron, t, v, lift);
    return [x, y + 0.026 * pow(abs(t), 2) * v, z + 0.016 * v];
  }
  panels.put(
    silk,
    cloth(
      9,
      22,
      (j, u) => {
        const v = [1, 0.95, 0.906, 0.875, 0.841, 0.66, 0.45, 0.26, 0][j];
        return [...tab(u, v), j === 2 || j === 3 ? gold : 0xffffff];
      },
      false,
    ),
  );
  // Stars lie on the cloth so that changing the body type never unpins them.
  for (const side of [-1, 1]) {
    for (const [angle, size, layer] of [
      [0.345, 0.028, apron],
      [1.12, 0.024, layers[1]],
      [2.36, 0.023, layers[1]],
      [2.75, 0.021, layers[2]],
    ]) {
      const star = new T.Shape();
      for (let i = 0; i < 10; i++) {
        const a = (PI * i) / 5,
          d = i % 2 === 0 ? size : 0.44 * size;
        star[i ? "lineTo" : "moveTo"](d * sin(a), d * cos(a));
      }
      const g = new T.ShapeGeometry(star),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = angle * side + p.getX(i) / 0.335,
          v = 0.695 - p.getY(i) / 0.28;
        p.setXYZ(
          i,
          ...(layer === apron ? tab(t / 1.372 + 0.5, v, 0.006) : flounce(layer, t, v, 0.006)),
        );
      }
      g.computeVertexNormals();
      panels.put(detail, g, 0xf1cb81);
    }
  }
  panels.finish();
  // Two wide satin streamers spiral out from the centre bow, clear of
  // the shoes. The upper folds turn with the hips and the tips trail.
  const tails = batch(skirt, (x, y) => {
    const twist = 0.09 * (1 - smoothstep(y, 0.42, 0.982));
    return [
      spine,
      joints.Left.leg,
      joints.Right.leg,
      1 - twist,
      twist * (1 - smoothstep(x, -0.23, 0.23)),
    ];
  });
  tails.put(silk, petal(0, 1.04, -0.235, 0.055, 0.057, 0.042, 0, 0));
  for (const s of [-1, 1]) {
    tails.put(silk, petal(0.101 * s, 1.062, -0.221, 0.098, 0.062, 0.034, s * 0.285, -s * 0.25));
    tails.put(
      silk,
      cloth(
        27,
        6,
        (i, u) => {
          const v = i / 26,
            angle = v * PI * 3.1 + 0.16;
          const w = (u - 0.5) * (0.115 + 0.046 * sin(PI * v));
          const x =
            0.047 + 0.435 * smoothstep(v, 0, 0.65) + 0.041 * sin(2 * PI * v) + w * cos(angle);
          const y = 1.046 - 0.679 * v + 0.022 * sin(2 * PI * v) + w * 0.28;
          const z =
            -0.23 -
            0.142 * smoothstep(v, 0, 0.5) -
            0.021 * sin(4 * PI * v) +
            w * sin(angle) +
            0.009 * cos(u * TAU);
          return [s * x, y, z, u === 0 || u === 1 ? 0xf3e1c1 : 0xfffcf8];
        },
        false,
      ),
    );
  }
  tails.finish("ForestStreamers");

  for (const [side, s] of [
    ["Left", -1],
    ["Right", 1],
  ]) {
    const sleeve = group("top", "forest-dress", side + "Arm");
    garment(
      sleeve,
      sleeve.name + "_skin",
      find(side + "Arm_skin").geometry.clone(),
      materials.get("skin"),
    );
    const arm = bone(side + "Arm"),
      elbow = bone(side + "Elbow");
    const sleeves = batch(sleeve, (x, y, z) => {
      const lower = 1 - smoothstep(y, 1.166 + z * 0.22, 1.29 - z * 0.22);
      const pivot = (1 - smoothstep(abs(x), 0.165, 0.289)) * smoothstep(y, 1.38, 1.53);
      return [elbow, spine, arm, lower, pivot];
    });
    // A short over-ruffle breaks the line of the longer bell sleeve.
    const bell = (length, extra, levels) =>
      cloth(levels.length, 30, (i, u) => {
        const k = levels[i],
          a = TAU * u;
        const fold = cos(6 * a);
        const radius = 0.015 + extra + 0.119 * pow(sin(k * PI * 0.54), 0.49) + 0.009 * fold * k;
        const x = 0.19 + 0.105 * pow(k, 0.45);
        return [
          x * s + radius * sin(a),
          1.526 - length * k + 0.014 * k * fold - 0.023 * s * sin(a) * k,
          radius * cos(a),
          k === 1 ? 0xf3e3c3 : 0xffffff,
        ];
      });
    sleeves.put(ivory, bell(0.188, 0, [1, 0.85, 0.58, 0.33, 0.12, 0]));
    sleeves.put(olive, bell(0.188, 0.0019, [1, 0.9, 0.84]));
    sleeves.put(ivory, bell(0.104, 0.009, [1, 0.95, 0.76, 0.43, 0.12, 0]));
    sleeves.put(
      ivory,
      contour(
        [
          [1.38, 0.082, 0.085, 0.288 * s],
          [1.448, 0.099, 0.102, 0.256 * s],
          [1.494, 0.081, 0.079, 0.235 * s],
        ],
        18,
      ),
    );
    sleeves.put(
      olive,
      contour(
        [
          [1.004, 0.068, 0.068, 0.329 * s],
          [1.007, 0.072, 0.072, 0.329 * s],
          [1.031, 0.072, 0.072, 0.328 * s],
          [1.033, 0.067, 0.067, 0.328 * s],
        ],
        14,
      ),
    );
    sleeves.flower(0.347 * s, 1.021, 0.069, 0.036, s * 0.29);
    sleeves.finish();

    const foot = group("footwear", "forest-shoes", side + "Foot");
    const slippers = batch(foot);
    const center = 0.126 * s;
    // Softly squared toe with the same heel plane and rocker as the game rig.
    function last(profile) {
      return cloth(profile.length, 24, (i, u) => {
        const [y, w, front, back, drop = 0, tint] = profile[i],
          a = TAU * u;
        const curve = (t) => Math.sign(t) * pow(abs(t), 0.76);
        const z = lerp(back, front, 0.5 + 0.5 * curve(cos(a)));
        const x =
          center +
          w * curve(sin(a)) * (1 - 0.115 * Math.exp(-pow((z - 0.006) / 0.069, 2))) -
          s * 0.007 * pow(z / 0.25, 2);
        const spring = 0.016 * pow(Math.max(0, (z - 0.14) / 0.099), 2);
        return [x, y + spring - drop * Math.max(0, z / 0.225), z, tint];
      });
    }
    slippers.put(
      detail,
      last([
        [0.036, 0.001, 0.052, 0.05, 0, 0xb78660],
        [0.036, 0.092, 0.225, -0.107, 0, 0xb78660],
        [0.041, 0.104, 0.234, -0.116, 0, 0xcc9270],
        [0.058, 0.104, 0.234, -0.116, 0, 0xd6a47c],
        [0.064, 0.098, 0.228, -0.11, 0, 0xf2d0ab],
      ]),
    );
    const upper = last([
      [0.058, 0.103, 0.234, -0.116],
      [0.073, 0.106, 0.236, -0.116],
      [0.102, 0.105, 0.233, -0.112, 0.009],
      [0.134, 0.098, 0.221, -0.103, 0.015],
      [0.155, 0.09, 0.184, -0.096, 0.019],
      [0.18, 0.079, 0.123, -0.08, 0.021],
      [0.208, 0.069, 0.071, -0.068],
      [0.236, 0.065, 0.067, -0.065],
    ]);
    slippers.put(shoe, upper);
    // Trace a slim Mary Jane strap precisely over the rounded instep.
    const surface = new T.Mesh(upper, shoe);
    const ray = new T.Raycaster();
    const dir = new T.Vector3();
    const target = new T.Vector3();
    slippers.put(
      band,
      cloth(
        4,
        21,
        (i, u) => {
          const a = (u - 0.5) * PI;
          dir.set(sin(a), cos(a), 0);
          target.set(center, 0.09, 0.092 + i * 0.009);
          ray.set(target.addScaledVector(dir, 0.22), dir.negate());
          const contact = ray.intersectObject(surface, false)[0];
          return contact.point.addScaledVector(dir, -0.0027).toArray();
        },
        false,
      ),
    );
    slippers.finish();

    // Anchor the blossom and frill to the shin. They stay together while
    // the shoe rolls at the ankle on each push-off.
    const lace = batch(foot, legWeights);
    lace.put(
      band,
      contour(
        [
          [0.188, 0.071, 0.073, center],
          [0.2, 0.078, 0.08, center],
          [0.23, 0.077, 0.078, center],
          [0.237, 0.069, 0.071, center],
        ],
        18,
      ),
    );
    lace.put(
      shoe,
      cloth(4, 30, (i, u) => {
        const v = i / 3,
          a = TAU * u,
          fold = sin(8 * a);
        const r = 0.072 + 0.023 * v + 0.005 * v * fold;
        return [
          center + r * sin(a),
          0.229 + 0.037 * v + 0.005 * v * fold,
          r * cos(a),
          i === 3 ? 0xf4e1bd : pearl,
        ];
      }),
    );
    lace.flower(center + 0.054 * s, 0.215, 0.061, 0.034, s * 0.73);
    lace.finish();
  }
}

// Gather the long ribbon behind the seat as the hips descend. Keep the
// sewn knot and the upper loops fixed. Add this after the build targets.
export function forestSeat(scene) {
  const ribbon = scene.getObjectByName("ForestStreamers");
  const geometry = ribbon.geometry;
  const folds = geometry.attributes.position.clone();
  folds.name = "seatFold";
  for (let i = 0; i < folds.count; i++) {
    const x = folds.getX(i),
      y = folds.getY(i),
      z = folds.getZ(i);
    const gather = 1 - smoothstep(y, 0.297, 0.973);
    if (!gather) continue;
    folds.setXYZ(i, x + Math.sign(x) * 0.077 * gather, y + 0.331 * gather, z - 0.083 * gather);
  }
  geometry.morphAttributes.position.push(folds);
  ribbon.updateMorphTargets();
}
