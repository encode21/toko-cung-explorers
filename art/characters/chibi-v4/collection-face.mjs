import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Paint in face coordinates before baking so both eye designs follow the
// curvature of the cheeks and share the original blink animation.
export function collectionFace(head, onFace) {
  const { sin, cos, PI, sqrt, max } = Math;
  const ink = new T.MeshBasicMaterial({
    name: "OutfitIllustration",
    vertexColors: true,
    side: T.DoubleSide,
  });
  const shade = (hex) => new T.Color(hex);
  function mesh(parent, name, pieces, style) {
    const part = new T.Mesh(mergeGeometries(pieces), ink);
    part.name = name;
    if (parent.name === "Eyelids") {
      // Vertex indices are still in patch order before GLB optimization.
      const rims = new Map();
      let start = 0;
      for (const piece of pieces) {
        piece.userData.rim?.forEach((offset, i) => rims.set(start + i, offset));
        start += piece.attributes.position.count;
      }
      part.geometry.userData.rims = rims;
    }
    if (style) part.userData.collectionFace = style;
    parent.add(part);
    return part;
  }
  function patch(cols, rows, sample) {
    const p = [],
      c = [],
      index = [];
    for (let row = 0; row <= rows; row++) {
      for (let col = 0; col <= cols; col++) {
        const [x, y, color, depth] = sample(col / cols, row / rows);
        p.push(...onFace(x, y, depth));
        c.push(...color.toArray());
        if (row && col) {
          const i = row * (cols + 1) + col;
          index.push(i - cols - 2, i - cols - 1, i, i - cols - 2, i, i - 1);
        }
      }
    }
    const g = new T.BufferGeometry().setIndex(index);
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    return g;
  }
  const dot = (x, y, w, h, color, depth) =>
    patch(18, 2, (t, r) => [
      x + w * cos(2 * PI * t) * r,
      y + h * sin(2 * PI * t) * r,
      shade(color),
      depth,
    ]);
  // Clip each ring against its own lids. Continuous concentric edges avoid
  // quantizing the pupil silhouette into cells of a painted rectangular grid.
  function eyePlate(x, width, low, high, design) {
    const outline = shade(design.ring);
    const layer = (radius, lift, paint) =>
      patch(24, 5, (t, r) => {
        const a = -cos(PI * t) * 0.9999;
        const u = (radius * a) / width - design.offset;
        const h = (radius * sqrt(1 - a * a)) / design.aspect;
        const y = T.MathUtils.lerp(
          T.MathUtils.clamp(design.center - h, low(u), high(u)),
          T.MathUtils.clamp(design.center + h, low(u), high(u)),
          r,
        );
        return [x(u), y, paint((y - low(u)) / (high(u) - low(u))), lift];
      });
    return [
      patch(24, 5, (t, r) => {
        const u = -cos(PI * t) * 0.9999;
        return [x(u), T.MathUtils.lerp(low(u), high(u), r), shade(design.white), 0.002];
      }),
      layer(design.radius, 0.004, () => outline),
      layer(design.radius - 0.006, 0.006, (v) =>
        shade(design.dark)
          .lerp(shade(design.light), (1 - v) ** 1.4)
          .lerp(shade(design.reflex), 0.5 * Math.max(0, 1 - v / 0.31)),
      ),
      layer(design.pupil, 0.008, () => outline),
    ];
  }
  function upperLid(sample) {
    const rim = [];
    const result = patch(32, 2, (t, r) => {
      rim.push((r - 0.5) * sin(PI * t) ** 0.6 * 0.012);
      return sample(t, r);
    });
    result.userData.rim = rim;
    return result;
  }
  const eyelids = head.getObjectByName("Eyelids");
  for (const oasis of [false, true]) {
    const id = oasis ? "face-oasis" : "face-gloomy";
    const eyes = [],
      brows = [];
    const black = shade(oasis ? 0x462555 : 0x33232b);
    for (const s of [-1, 1]) {
      const width = oasis ? 0.087 : 0.078;
      const x = (u) => s * (0.135 + width * u);
      const arc = (u) => sqrt(max(0, 1 - u * u));
      const axis = (u) => 0.021 + (oasis ? 0.017 : -0.012) * u;
      const high = (u) => axis(u) + arc(u) * (oasis ? 0.033 : 0.039);
      const low = (u) => axis(u) - arc(u) * (oasis ? 0.043 : 0.052);
      eyes.push(
        ...eyePlate(x, width, low, high, {
          white: 0xfff4f0,
          radius: 0.057,
          pupil: 0.028,
          offset: 0.05,
          center: 0.031,
          aspect: 0.93,
          dark: oasis ? 0x30216b : 0x102725,
          light: oasis ? 0x889bff : 0x74aa92,
          ring: oasis ? 0x251443 : 0x21242b,
          reflex: oasis ? 0xd09cff : 0xbdd6aa,
        }),
        upperLid((t, r) => {
          const u = 2.21 * t - 1;
          return [
            x(u),
            high(Math.min(u, 1)) +
              max(0, u - 1) * 0.089 +
              (0.012 + 0.008 * t) * (r - 0.53) * Math.sin(PI * t) ** 0.52,
            black,
            0.011,
          ];
        }),
      );
      for (const off of [0.72, 0.9]) {
        eyes.push(
          patch(4, 1, (t, r) => [
            x(off + 0.157 * t + (1 - t) * 0.108 * r),
            high(off) - 0.004 + 0.024 * t,
            black,
            0.012,
          ]),
        );
      }
      eyes.push(
        dot(x(-0.23), 0.035, 0.01, 0.012, 0xffffff, 0.014),
        dot(x(0.212), 0.008, 0.0055, 0.005, 0xfff3ca, 0.014),
      );
      brows.push(
        patch(16, 1, (t, r) => {
          const y = oasis ? 0.112 - 0.009 * t : 0.134 - 0.039 * t;
          return [
            x(1.43 * t - 0.75),
            y + 0.012 * sin(PI * t) + 0.01 * r * sin(PI * t) ** 0.4,
            shade(oasis ? 0xaf7ea6 : 0x46303b),
            0.005,
          ];
        }),
      );
    }
    const moving = mesh(eyelids, id + "-eyes", eyes, id);
    moving.position.y = -eyelids.position.y;
    mesh(head, id + "-brows", brows, id);
  }
  // A rounder eye opening, raised outer lashes and a pale green iris.
  // Its highlights live on the eyelid so they blink with the iris.
  const leaves = [],
    arches = [];
  for (const sign of [-1, 1]) {
    const x = (u) => sign * (0.135 + 0.092 * u);
    const arch = (u) => max(0, 1 - u * u) ** 0.55;
    const top = (u) => 0.021 + 0.006 * u + 0.069 * arch(u);
    const bottom = (u) => 0.021 + 0.006 * u - 0.052 * arch(u);
    const lash = shade(0x482b30);
    leaves.push(
      ...eyePlate(x, 0.092, bottom, top, {
        white: 0xfffbef,
        radius: 0.068,
        pupil: 0.031,
        offset: 0.035,
        center: 0.021,
        aspect: 0.95,
        dark: 0x305046,
        light: 0xc0df76,
        ring: 0x283b36,
        reflex: 0xf6ef9b,
      }),
      upperLid((t, r) => {
        const u = t * 2.16 - 1;
        return [
          x(u),
          top(Math.min(1, u)) +
            0.23 * max(0, u - 1) +
            (0.01 + 0.022 * t) * (r - 0.44) * sin(PI * t) ** 0.46,
          lash,
          0.011,
        ];
      }),
    );
    for (const u of [0.34, 0.63, 0.84]) {
      leaves.push(
        patch(4, 1, (t, r) => [
          x(u + 0.119 * t + 0.121 * r * (1 - t)),
          top(u) - 0.006 + t * (0.03 + 0.011 * u),
          lash,
          0.012,
        ]),
      );
    }
    leaves.push(
      dot(x(-0.25), 0.042, 0.013, 0.014, 0xffffff, 0.014),
      dot(x(0.21), -0.001, 0.007, 0.006, 0xfff8d4, 0.014),
      dot(x(0.36), 0.028, 0.0035, 0.004, 0xffefc0, 0.014),
    );
    arches.push(
      patch(18, 1, (t, r) => [
        x(1.39 * t - 0.75),
        0.14 - 0.016 * t + (0.015 + 0.009 * r) * sin(PI * t) ** 0.55,
        shade(0x8e524f),
        0.005,
      ]),
    );
  }
  const radiant = mesh(eyelids, "face-forest-eyes", leaves, "face-forest");
  radiant.position.y = -eyelids.position.y;
  mesh(head, "face-forest-brows", arches, "face-forest");
  const socket = (slot, id) => {
    const group = new T.Group();
    group.name = id;
    head.getObjectByName("Socket_" + slot).add(group);
    return group;
  };
  const blush = socket("eyewear", "gloomy-blush");
  const rouge = [];
  for (const s of [-1, 1]) {
    rouge.push(dot(0.203 * s, -0.053, 0.046, 0.016, 0xf19d97, 0.005));
    for (let n = -1; n <= 1; n++)
      rouge.push(
        patch(2, 1, (t, r) => [
          0.203 * s + 0.017 * n + 0.006 * t + 0.003 * r,
          -0.061 + 0.014 * t,
          shade(0xc66e71),
          0.008,
        ]),
      );
  }
  mesh(blush, "BlushMarks", rouge);
  for (const oasis of [false, true]) {
    const holder = socket("audio", oasis ? "oasis-drops" : "gloomy-studs");
    const gems = [];
    function gem(geometry, color, x, y, z) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      g.deleteAttribute("uv");
      const c = shade(color).toArray(),
        values = [];
      for (let i = 0; i < g.attributes.position.count; i++) values.push(...c);
      g.setAttribute("color", new T.Float32BufferAttribute(values, 3));
      g.translate(x, y, z);
      gems.push(g);
    }
    for (const s of [-1, 1]) {
      const x = 0.368 * s;
      gem(new T.SphereGeometry(0.019, 10, 6), oasis ? 0xffcc54 : 0x231e31, x, -0.031, 0.046);
      gem(new T.SphereGeometry(0.006, 6, 4), 0xfff4d5, x - 0.005, -0.026, 0.062);
      if (oasis) {
        gem(new T.TorusGeometry(0.02, 0.004, 5, 12), 0xffc056, x, -0.066, 0.048);
        gem(new T.OctahedronGeometry(0.025).scale(0.71, 1.42, 0.79), 0xa09aff, x, -0.112, 0.05);
        gem(new T.OctahedronGeometry(0.01), 0xfff6b4, x, -0.103, 0.064);
      }
    }
    mesh(holder, holder.name + "-pair", gems);
  }
}
