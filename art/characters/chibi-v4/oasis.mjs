// Bind-space pattern pieces for the embroidered Oasis set. Each panel shares
// its sampling grid with the piping so the edges stay sewn during animation.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { sin, cos, pow, PI } = Math;
const { smoothstep, lerp } = T.MathUtils;

function sheet(rows, count, sample, closed = true) {
  const points = [],
    faces = [],
    colors = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < count; j++) {
      const [x, y, z, ...color] = sample(i, j / (closed ? count : count - 1));
      points.push(x, y, z);
      colors.push(...color);
      if (!i || (!closed && j === count - 1)) continue;
      const a = (i - 1) * count + j,
        b = (i - 1) * count + ((j + 1) % count);
      faces.push(a, b, a + count, b, b + count, a + count);
    }
  }
  const g = new T.BufferGeometry().setIndex(faces);
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  if (colors.length) g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function loft(profile, n = 24) {
  return sheet(profile.length, n, (i, u) => {
    const [y, rx, rz = rx, x = 0, z = 0] = profile[i],
      t = 2 * PI * u;
    return [x + rx * sin(t), y, z + rz * cos(t)];
  });
}

function gem(x, y, z, w, h, d, angle = 0) {
  return new T.OctahedronGeometry(1).scale(w, h, d).rotateY(angle).translate(x, y, z);
}

function glint(x, y, z, r, angle = 0) {
  const outline = new T.Shape();
  for (let j = 0; j < 8; j++) {
    const a = (-j * PI) / 4,
      s = j % 2 ? 0.31 * r : r;
    outline[j ? "lineTo" : "moveTo"](0.79 * sin(a) * s, cos(a) * s);
  }
  return new T.ShapeGeometry(outline).rotateY(angle).translate(x, y, z);
}

function strand(path, radius, steps = 16) {
  return new T.TubeGeometry(
    new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))),
    steps,
    radius,
    5,
  );
}

// A single draw per fabric and joint region, including beads, embroidery and hems.
function batch() {
  const pieces = new Map();
  return {
    put(material, ...parts) {
      if (!pieces.has(material)) pieces.set(material, []);
      for (const part of parts) {
        part.deleteAttribute("uv");
        if (!part.index)
          part.setIndex(Array.from({ length: part.attributes.position.count }, (_, i) => i));
        pieces.get(material).push(part);
      }
    },
    finish(make) {
      for (const [name, parts] of pieces) make(name, mergeGeometries(parts));
    },
  };
}

export function oasis({ materials, find, skin, garment, bone, spine, joints, legWeights }) {
  function textile(name, dye, color, vertexColors = false, metalness = 0) {
    const m = new T.MeshStandardMaterial({
      name,
      color,
      vertexColors,
      side: T.DoubleSide,
      roughness: metalness ? 0.32 : 0.69,
      metalness,
    });
    if (dye) m.userData.dye = dye;
    materials.set(name, m);
    return name;
  }
  const ivory = textile("OasisPearl", null, 0xfff8ff);
  const ribbon = textile("OasisRibbon", "shoes", 0x6464cb);
  const satin = textile("OasisSatin", "pants", 0x5650bc, true);
  const lining = textile("OasisRuffle", "hem", 0xefd9ff, true);
  const gold = textile("OasisFiligree", "trim", 0xffcb67, false, 0.24);
  const pin = textile("OasisPin", "accessory", 0xffcc70, false, 0.24);
  const jewel = textile("OasisCrystal", null, 0x893ce5, false, 0.14);

  function outfit(wardrobeSlot, wardrobeId, parent = "Body") {
    const group = new T.Group();
    group.name = ["Wardrobe", wardrobeSlot, wardrobeId, parent].join("_");
    group.userData = { wardrobeId, wardrobeSlot };
    find(parent).add(group);
    group.updateWorldMatrix(true, false);
    return group;
  }
  function rigid(group, parts) {
    parts.finish((name, g) => {
      const mesh = new T.Mesh(
        g.applyMatrix4(group.matrixWorld.clone().invert()),
        materials.get(name),
      );
      mesh.name = group.name + "_" + name;
      group.add(mesh);
    });
  }
  function drape(group, parts, weights) {
    parts.finish((name, g) =>
      garment(group, group.name + "_Drape_" + name, skin(g, weights), materials.get(name)),
    );
  }

  const bodice = outfit("top", "oasis-bodice");
  const top = batch();
  top.put(
    "hem",
    loft([
      [0.986, 0.23, 0.157],
      [1.052, 0.24, 0.163],
      [1.16, 0.216, 0.153],
      [1.25, 0.219, 0.159],
      [1.3, 0.225, 0.163],
    ]),
  );
  top.put(
    "jacket",
    loft([
      [1.235, 0.225, 0.165],
      [1.27, 0.231, 0.17],
      [1.365, 0.248, 0.184],
      [1.456, 0.262, 0.193],
      [1.515, 0.252, 0.171],
      [1.565, 0.218, 0.146],
      [1.604, 0.152, 0.121],
      [1.618, 0.094, 0.092],
    ]),
  );
  // A folded stole crosses both shoulders and meets the central faceted setting.
  function sash(offset, height, extra) {
    return sheet(3, 40, (i, u) => {
      const t = 2 * PI * u,
        v = i / 2,
        fold = pow(Math.abs(sin(t)), 0.79);
      const y =
        offset +
        v * height +
        (0.085 - 0.018 * v * (height / 0.083)) * sin(PI * fold) -
        0.022 * fold;
      const radius = extra + 0.006 * sin(v * PI);
      return [(0.268 + radius) * sin(t), y, (0.197 + radius - 0.018 * fold) * cos(t)];
    });
  }
  top.put(ivory, sash(1.422, 0.083, 0));
  top.put(
    gold,
    sash(1.407, 0.018, 0.004),
    loft([
      [1.227, 0.225, 0.164],
      [1.237, 0.233, 0.171],
      [1.26, 0.236, 0.174],
      [1.266, 0.23, 0.17],
    ]),
  );
  top.put(
    "jacket",
    loft([
      [1.595, 0.159, 0.128],
      [1.616, 0.119, 0.108],
      [1.651, 0.112, 0.105],
    ]),
  );
  top.put(
    gold,
    loft([
      [1.607, 0.142, 0.125],
      [1.619, 0.128, 0.116],
    ]),
  );
  top.put(
    gold,
    gem(0, 1.415, 0.208, 0.055, 0.073, 0.022),
    gem(0, 1.568, 0.153, 0.026, 0.031, 0.013),
  );
  top.put(
    jewel,
    gem(0, 1.415, 0.222, 0.036, 0.051, 0.018),
    gem(0, 1.568, 0.163, 0.017, 0.022, 0.01),
    gem(0, 1.184, 0.178, 0.022, 0.034, 0.014),
  );
  top.put(ivory, glint(-0.01, 1.435, 0.24, 0.012), glint(0, 1.228, 0.18, 0.023));
  for (const s of [-1, 1]) {
    top.put(
      gold,
      strand(
        [
          [0, 1.564, 0.156],
          [s * 0.074, 1.583, 0.14],
          [s * 0.103, 1.61, 0.092],
        ],
        0.005,
        8,
      ),
    );
    const chain = [];
    for (let j = 0; j <= 9; j++) {
      const a = s * j * 0.165;
      const p = [0.229 * sin(a), 1.219 - 0.033 * sin((j * PI) / 9), 0.163 * cos(a)];
      chain.push(p);
      top.put(ivory, gem(...p, 0.009, 0.012, 0.009));
    }
    top.put(
      ivory,
      strand(chain, 0.003, 12),
      glint(0.094 * s, 1.342, 0.18, 0.021, 0.35 * s),
      glint(0.14 * s, 1.367, 0.158, 0.012, 0.5 * s),
    );
  }
  rigid(bodice, top);

  const skirt = outfit("bottom", "oasis-skirt");
  const stockings = batch();
  for (const side of [-1, 1]) {
    // Lightweight full-length tights behind the slit. Match the calf loops
    // and knee pivot of the original rig without duplicating the hidden jeans.
    stockings.put(
      "hem",
      loft(
        [
          [0.17, 0.059, 0.059, 0],
          [0.238, 0.063, 0.065, -0.001],
          [0.32, 0.067, 0.073, -0.007],
          [0.4, 0.079, 0.088, -0.01],
          [0.47, 0.086, 0.093, -0.009],
          [0.518, 0.08, 0.081, -0.003],
          [0.552, 0.075, 0.077, 0.002],
          [0.576, 0.078, 0.08, 0.005],
          [0.62, 0.083, 0.087, 0.002],
          [0.696, 0.097, 0.101, -0.001],
          [0.756, 0.106, 0.112, -0.002],
          [0.817, 0.093, 0.098, 0],
          [0.902, 0.092, 0.101, 0],
          [0.976, 0.078, 0.088, 0],
        ].map(([y, xr, zr, z]) => [y, xr, zr, 0.126 * side, z]),
        16,
      ),
    );
  }
  drape(skirt, stockings, (x, y, z) => {
    if (y < 0.695) return legWeights(x, y, z);
    const follow = smoothstep(y, 0.695, 0.957);
    return [spine, x < 0 ? joints.Left.leg : joints.Right.leg, 0, follow, 1 - follow];
  });
  const panels = batch();
  // Offset the high point over the right leg and keep the short side lined.
  // The ruched underlayer falls in vertical folds beneath the diagonal wrap.
  function hem(t) {
    return 0.257 + 0.019 * cos(t + 0.34) + 0.476 * pow((1 + cos(t - 0.78)) * 0.5, 4.7);
  }
  function wrap(t, y, raise = 0) {
    const l = Math.max(0, (1.07 - y) / 0.95);
    const ribs = l * (0.016 * cos(8 * t + 0.5 * l) + 0.008 * sin(13 * t + 0.4 * l));
    const flare = 0.13 * l + 0.084 * l * l + 0.026 * smoothstep(l, 0, 0.23) + ribs + raise;
    // Narrow the upper side seams where the hands swing past the hips.
    const taper = smoothstep(l, 0, 0.25) * (1 - smoothstep(l, 0.26, 0.74));
    return [(0.255 + flare - 0.048 * taper) * sin(t), y, (0.186 + flare) * cos(t)];
  }
  function gradientWrap(ys) {
    return sheet(ys.length, 80, (i, u) => {
      const t = 2 * PI * u,
        k = ys[i],
        y = lerp(hem(t), 1.07, k);
      const coords = wrap(t, y);
      const f = pow(1 - k, 1.5),
        light = 0.98 + 0.075 * cos(8 * t + 0.5 * f);
      return [
        ...coords,
        (0.55 + 1.36 * f) * light,
        (0.62 + 1.73 * f) * light,
        (0.68 + 0.61 * f) * light,
      ];
    });
  }
  panels.put(satin, gradientWrap([0, 0.06, 0.18, 0.32, 0.48, 0.64, 0.79, 0.89, 0.95, 1]));
  panels.put(
    ivory,
    sheet(2, 80, (i, u) => {
      const t = 2 * PI * u;
      return wrap(t, hem(t) - 0.005 + i * 0.02, 0.004);
    }),
  );
  function frill(path, white) {
    return sheet(path.length, 100, (i, u) => {
      const t = 2 * PI * u,
        k = path[i],
        flounce = sin(20 * t);
      const pos = wrap(t, hem(t) - k * (0.112 + 0.015 * flounce), -0.013 + 0.019 * k * flounce);
      if (white) return pos;
      const light = 0.82 + 0.16 * k + 0.09 * flounce;
      return [...pos, light * 0.94, light * 0.89, light];
    });
  }
  panels.put(lining, frill([0, 0.36, 0.84], false));
  panels.put(ivory, frill([0.84, 1], true));
  panels.put(
    lining,
    sheet(7, 56, (i, u) => {
      const t = 2 * PI * u,
        k = i / 6,
        y = 0.525 + 0.47 * k + 0.018 * cos(14 * t) * (1 - k);
      const r = 0.233 + 0.089 * (1 - k) * (1 - k) + 0.008 * sin(14 * t);
      return [r * sin(t), y, (r - 0.067) * cos(t), 0.7, 0.6, 0.86];
    }),
  );
  panels.put(
    ivory,
    loft(
      [
        [1.048, 0.262, 0.191],
        [1.064, 0.26, 0.191],
        [1.076, 0.254, 0.184],
        [1.077, 0.218, 0.14],
      ],
      40,
    ),
  );
  const brooch = (a, y, w) => {
    const [x, , z] = wrap(a, y, 0.016);
    panels.put(pin, gem(x, y, z, w, 1.28 * w, 0.022, a));
    panels.put(jewel, gem(x + 0.017 * sin(a), y, z + 0.017 * cos(a), w * 0.68, 0.91 * w, 0.019, a));
  };
  brooch(-0.61, 1.022, 0.061);
  brooch(0.86, 1.043, 0.037);
  const chain = [];
  for (let i = 0; i <= 32; i++) {
    const t = -0.61 + (i * 2 * PI) / 32;
    const y = 1.035 - 0.098 * Math.abs(sin((t + 0.61) * 2));
    const [x, , z] = wrap(t, y, 0.012);
    chain.push([x, y, z]);
    if (i < 32) panels.put(ivory, gem(x, y, z, 0.012, 0.015, 0.012));
  }
  panels.put(pin, strand(chain, 0.0028, 48));
  for (const a of [-0.47, 0.12, 0.64]) {
    const y = 0.877 + 0.033 * sin(2 * a);
    const [x, , z] = wrap(a, y, 0.011);
    const hang = 1.035 - 0.098 * Math.abs(sin((a + 0.61) * 2));
    panels.put(
      pin,
      strand([wrap(a, hang, 0.012), wrap(a, lerp(hang, y, 0.5), 0.014), [x, y, z]], 0.0038, 5),
    );
    panels.put(
      ivory,
      gem(x, y + 0.049, z, 0.012, 0.017, 0.012),
      gem(x, y, z, 0.026, 0.04, 0.018, a),
    );
    panels.put(jewel, gem(x + 0.012 * sin(a), y, z + 0.012 * cos(a), 0.015, 0.028, 0.012, a));
  }
  for (const [a, v, r] of [
    [-0.72, 0.48, 0.03],
    [-0.52, 0.42, 0.014],
    [-1.34, 0.28, 0.023],
    [0.12, 0.48, 0.016],
    [1.54, 0.57, 0.026],
    [2.1, 0.31, 0.031],
    [2.23, 0.4, 0.014],
    [-2.67, 0.67, 0.021],
    [3.25, 0.27, 0.019],
  ]) {
    const y = lerp(hem(a), 1.05, v);
    // Embroidery conforms to the cloth, including the lateral folds.
    const star = glint(0, 0, 0, r),
      p = star.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const point = wrap(a + p.getX(i) / 0.32, y + p.getY(i), 0.004);
      p.setXYZ(i, ...point);
    }
    star.computeVertexNormals();
    panels.put(pin, star);
  }
  // The train follows both thighs when seated. The front retains a shorter,
  // more independent swing to keep the opening above the leading knee.
  drape(skirt, panels, (x, y, z) => {
    const rear = 1 - smoothstep(z, -0.3, -0.14);
    const base = lerp(0.47, 0.78, smoothstep(y, 0.18, 0.64));
    const follow = lerp(base, 0.76, rear);
    const front = smoothstep(z, 0.02, 0.18) * smoothstep(y, 0.34, 0.56);
    const swing = lerp(follow, 0.91, front) * (1 - smoothstep(y, lerp(0.62, 0.725, front), 1.025));
    const spread = lerp(0.22, 0.25, rear) - 0.096 * front;
    return [
      spine,
      joints.Left.leg,
      joints.Right.leg,
      1 - swing,
      swing * (1 - smoothstep(x, -spread, spread)),
    ];
  });
  for (const [side, s] of [
    ["Left", -1],
    ["Right", 1],
  ]) {
    const shoulder = outfit("top", "oasis-bodice", side + "Arm");
    const arm = bone(side + "Arm"),
      elbow = bone(side + "Elbow");
    garment(
      shoulder,
      shoulder.name + "_skin",
      find(side + "Arm_skin").geometry.clone(),
      materials.get("skin"),
    );
    const sleeves = batch();
    const flutter = (levels, offset) => {
      return sheet(levels.length, 30, (i, u) => {
        const k = levels[i],
          a = 2 * PI * u;
        const wave = 0.008 * sin(a * 6 + 0.5) * k;
        const r = 0.018 + Math.sin(k * PI * 0.59) * 0.097 + wave + offset;
        return [
          (0.213 + 0.087 * k) * s + r * sin(a),
          1.591 - 0.204 * k + 0.01 * k * sin(a * 6) + 0.016 * s * sin(a),
          r * cos(a),
        ];
      });
    };
    sleeves.put(
      ivory,
      flutter([1, 0.92, 0.71, 0.44, 0.22, 0], 0),
      flutter([0.79, 0.72, 0.56, 0.36, 0.2, 0], 0.009),
    );
    sleeves.put(gold, flutter([1, 0.94], 0.0015));
    for (const [x, y, r, h, m] of [
      [0.298, 1.354, 0.09, 0.025, gold],
      [0.302, 1.329, 0.087, 0.012, gold],
      [0.325, 1.04, 0.067, 0.086, "jacket"],
      [0.321, 1.083, 0.071, 0.014, gold],
      [0.33, 1, 0.067, 0.012, gold],
      [0.33, 0.986, 0.067, 0.011, ivory],
    ]) {
      sleeves.put(
        m,
        loft(
          [
            [y - h / 2, r - 0.003, r - 0.003, x * s],
            [y - h * 0.35, r, r, x * s],
            [y + h * 0.35, r, r, x * s],
            [y + h / 2, r - 0.003, r - 0.003, x * s],
          ],
          16,
        ),
      );
    }
    for (const a of [0, 0.96, 1.92, 2.88]) {
      sleeves.put(
        ivory,
        gem(0.325 * s + 0.067 * sin(a * s), 1.042, 0.067 * cos(a), 0.023, 0.031, 0.009, a * s),
      );
    }
    drape(shoulder, sleeves, (x, y, z) => {
      const lower = 1 - smoothstep(y, 1.166 + z * 0.22, 1.29 - z * 0.22);
      const pivot = (1 - smoothstep(Math.abs(x), 0.165, 0.289)) * smoothstep(y, 1.38, 1.53);
      return [elbow, spine, arm, lower, pivot];
    });

    const foot = outfit("footwear", "oasis-sandals", side + "Foot");
    const sandals = batch();
    const center = 0.126 * s;
    // A flat contact patch at the common sneaker sole height and a gently raised toe.
    function last(profile) {
      return sheet(profile.length, 24, (i, u) => {
        const [y, w, front, back, drop = 0] = profile[i],
          a = u * 2 * PI;
        const curve = (v) => Math.sign(v) * pow(Math.abs(v), 0.76);
        const z = lerp(back, front, 0.5 + 0.5 * curve(cos(a)));
        const x =
          center +
          w * curve(sin(a)) * (1 - 0.115 * Math.exp(-pow((z - 0.006) / 0.069, 2))) -
          s * 0.007 * pow(z / 0.25, 2);
        const spring = 0.016 * pow(Math.max(0, (z - 0.14) / 0.099), 2);
        return [x, y + spring - drop * Math.max(0, z / 0.225), z];
      });
    }
    sandals.put(
      "shoes",
      last([
        [0.036, 0.001, 0.052, 0.05],
        [0.036, 0.092, 0.225, -0.107],
        [0.041, 0.104, 0.234, -0.116],
        [0.058, 0.104, 0.234, -0.116],
        [0.064, 0.098, 0.228, -0.11],
      ]),
    );
    sandals.put(
      "laces",
      last([
        [0.056, 0.105, 0.235, -0.117],
        [0.072, 0.105, 0.235, -0.117],
        [0.079, 0.098, 0.232, -0.108],
        [0.08, 0.005, 0.059, 0.049],
      ]),
    );
    sandals.put(
      "skin",
      last([
        [0.077, 0.087, 0.214, -0.107],
        [0.114, 0.092, 0.22, -0.103, 0.013],
        [0.149, 0.088, 0.207, -0.094, 0.029],
        [0.181, 0.076, 0.117, -0.08, 0.029],
        [0.23, 0.066, 0.067, -0.065],
        [0.24, 0.059, 0.06, -0.06],
      ]),
    );
    sandals.put(
      "laces",
      last([
        [0.075, 0.095, 0.232, 0.097],
        [0.106, 0.101, 0.234, 0.087],
        [0.129, 0.1, 0.22, 0.087],
        [0.142, 0.089, 0.192, 0.093],
        [0.149, 0.06, 0.158, 0.097],
        [0.146, 0.005, 0.123, 0.119],
      ]),
    );
    for (const sign of [-1, 1]) {
      sandals.put(
        "shoes",
        strand(
          [
            [center + 0.097 * sign, 0.083, 0.114],
            [center + 0.068 * sign, 0.157, 0.117],
            [center, 0.184, 0.111],
            [center - 0.068 * sign, 0.183, 0.068],
            [center - 0.075 * sign, 0.15, -0.008],
            [center - 0.08 * sign, 0.083, -0.044],
          ],
          0.012,
          14,
        ),
      );
    }
    sandals.put(pin, gem(center, 0.189, 0.124, 0.024, 0.017, 0.019));
    rigid(foot, sandals);
    // The ribbon follows the shin, independent of the heel pivot.
    const lacing = batch();
    for (const d of [-1, 1]) {
      lacing.put(
        ribbon,
        sheet(
          2,
          51,
          (i, u) => {
            const a = (u * PI * 4.7 - PI * 1.56) * d;
            const y = 0.158 + u * 0.226 + i * 0.024;
            const r = 0.076 + 0.014 * smoothstep(y, 0.235, 0.39) + 0.002 * d;
            return [center + r * sin(a), y, -0.006 + (r + 0.005) * cos(a)];
          },
          false,
        ),
      );
    }
    lacing.put(
      ribbon,
      loft(
        [
          [0.375, 0.087, 0.094, center, -0.009],
          [0.389, 0.094, 0.099, center, -0.009],
          [0.41, 0.093, 0.1, center, -0.009],
          [0.414, 0.086, 0.092, center, -0.009],
        ],
        18,
      ),
    );
    lacing.put(pin, gem(center, 0.395, 0.094, 0.022, 0.031, 0.012));
    drape(foot, lacing, legWeights);
  }
}

// Add a corrective shape after the standard build targets. The border, lining
// and embroidery follow the same arc as the skirt, without lifting the tights.
export function oasisStride(scene) {
  const skirt = scene.getObjectByName("Wardrobe_bottom_oasis-skirt_Body");
  for (const panel of skirt.children) {
    if (!panel.material.name.startsWith("Oasis")) continue;
    const geometry = panel.geometry;
    const lift = geometry.attributes.position.clone();
    lift.name = "strideLift";
    let moves = false;
    for (let i = 0; i < lift.count; i++) {
      const x = lift.getX(i),
        y = lift.getY(i),
        z = lift.getZ(i);
      const rear = 1 - smoothstep(z, -0.21, 0.04);
      const angle = 0.72 * rear * (1 - smoothstep(y, 0.5, 0.93));
      if (!angle) continue;
      moves = true;
      const c = cos(angle),
        s = sin(angle);
      lift.setXYZ(i, x, 0.91 + (y - 0.91) * c - z * s, (y - 0.91) * s + z * c - 0.085 * angle);
    }
    if (moves) {
      geometry.morphAttributes.position.push(lift);
      panel.updateMorphTargets();
    }
  }
}
