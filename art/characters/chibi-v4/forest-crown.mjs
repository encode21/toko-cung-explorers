import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { sin, cos, PI } = Math;
const tau = 2 * PI;
const color = (hex) => new T.Color(hex);

// Keep the whole circlet in Head space, including the backs of the roses.
// The corsage uses the torso socket and the same build targets as the dress.
export function forestFlowers({ find }) {
  const enamel = new T.MeshStandardMaterial({
    name: "ForestRoses",
    vertexColors: true,
    roughness: 0.72,
    side: T.DoubleSide,
  });
  const pieces = [];
  function attach(socket, id) {
    const holder = new T.Group();
    holder.name = id;
    socket.add(holder);
    const mesh = new T.Mesh(mergeGeometries(pieces), enamel);
    mesh.name = id + "-petals";
    holder.add(mesh);
    pieces.length = 0;
    return holder;
  }
  function add(g, paint, frame) {
    const tint = [];
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) tint.push(...paint(i).toArray());
    g.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
    g.deleteAttribute("uv");
    if (frame) g.applyMatrix4(frame);
    pieces.push(g);
  }
  function bead(pos, size, tint, frame) {
    const g = new T.SphereGeometry(1, 8, 5).scale(...size).translate(...pos);
    add(g, () => color(tint), frame);
  }
  function vine(path, thickness, tint, segments, closed = false) {
    const curve = new T.CatmullRomCurve3(
      path.map((p) => new T.Vector3(...p)),
      closed,
    );
    add(new T.TubeGeometry(curve, segments, thickness, 5, closed), () => color(tint));
  }
  // Each petal curls outwards at the lip. Adjacent petals overlap with
  // a slight tilt so the spirals stay readable in a miniature portrait.
  function petal(frame, sample, columns = 6, rows = 3) {
    const vertices = [],
      indices = [],
      tints = [];
    for (let y = 0; y <= rows; y++) {
      for (let x = 0; x <= columns; x++) {
        const [px, py, pz, tint] = sample((2 * x) / columns - 1, y / rows);
        vertices.push(px, py, pz);
        tints.push(tint);
        if (x && y) {
          const i = tints.length - 1,
            j = i - columns - 1;
          indices.push(j - 1, i - 1, j, j, i - 1, i);
        }
      }
    }
    const geo = new T.BufferGeometry().setIndex(indices);
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    add(geo, (i) => tints[i], frame);
  }
  function lily(frame, size, petals, rotation, heart, lip) {
    for (let i = 0; i < petals; i++) {
      const a = rotation + (i * tau) / petals;
      petal(
        frame,
        (u, t) => {
          const length = size * (0.11 + t * (0.89 - 0.32 * u * u));
          const side = size * u * (0.06 + 0.39 * sin(t * 2.25));
          const z = size * (0.08 + 0.24 * t + 0.15 * Math.abs(u) * t - 0.12 * t ** 4);
          return [
            length * cos(a) - side * sin(a),
            length * sin(a) + side * cos(a),
            z,
            color(heart).lerp(color(lip), Math.min(1, t * 1.2)),
          ];
        },
        4,
        3,
      );
    }
    bead([0, 0, 0.26 * size], [0.24 * size, 0.24 * size, 0.14 * size], 0xffc261, frame);
  }
  function rose(frame, radius, apricot, turn) {
    const dark = apricot ? 0xe97c48 : 0xdc3557,
      mid = apricot ? 0xffb875 : 0xff6073,
      edge = apricot ? 0xffdfac : 0xffbfad;
    for (let row = 0; row < 3; row++) {
      const n = 5 - row;
      const r = radius * (1 - 0.325 * row);
      for (let j = 0; j < n; j++) {
        const a = turn + row * 2.03 + (j * tau) / n;
        petal(
          frame,
          (u, t) => {
            const yaw = a + u * (PI / n) * 1.28 + 0.28 * t;
            const len =
              r * (0.087 + 0.91 * t ** 0.74 + 0.08 * u * t - 0.155 * u * u * t + 0.06 * t ** 6);
            const z =
              radius *
              (-0.43 +
                (0.922 + 0.12 * row) * sin(t * 1.49) -
                0.2 * u * u * t +
                0.095 * u * t -
                0.066 * t ** 5);
            const paint = color(dark)
              .lerp(color(mid), t * 0.89)
              .lerp(color(edge), 0.75 * t ** 7);
            return [len * cos(yaw), len * sin(yaw), z, paint];
          },
          6,
          4,
        );
      }
    }
    bead([0, 0, radius * 0.52], [0.014, 0.013, 0.018], mid, frame);
  }
  function plane(x, y, z, yaw, tilt) {
    const mat = new T.Matrix4().makeRotationFromEuler(new T.Euler(-tilt, yaw, 0, "YXZ"));
    return mat.setPosition(x, y, z);
  }
  const circle = (a, r) => [r * sin(a), 0.427 + 0.011 * cos(3 * a + 0.4), r * cos(a) - 0.013];
  vine(
    Array.from({ length: 32 }, (_, i) => circle((tau * i) / 32, 0.306)),
    0.008,
    0x76864a,
    48,
    true,
  );
  const roses = [-0.29, 0.71, 1.38, 2.35, 3.22, 4.08, 5.11];
  for (const [i, a] of roses.entries()) {
    const [x, y, z] = circle(a, 0.322);
    const frame = plane(x, y, z, a, 0.53 + 0.07 * sin(i * 2));
    rose(
      frame,
      [0.105, 0.093, 0.095, 0.087, 0.097, 0.088, 0.1][i],
      i === 2 || i === 5 || i === 6,
      a * 2,
    );
    const b = (a + (roses[i + 1] ?? tau + roses[0])) * 0.5;
    const pos = circle(b, 0.315);
    lily(plane(...pos, b, 0.69), 0.034 + (i % 2) * 0.007, 5, 2 * b, 0xffce71, 0xfff6cc);
    for (const sign of [-1, 1]) {
      const leaf = plane(...circle(a + 0.169 * sign, 0.311), a + 0.169 * sign, 0.6);
      petal(
        leaf,
        (u, t) => [
          sign * t * 0.071,
          -0.046 * t + u * (0.003 + 0.022 * sin(t * PI)),
          0.008 * t + 0.012 * (1 - Math.abs(u)),
          color(0x597140).lerp(color(0xc8d876), 0.55 * t + 0.23 * (1 - Math.abs(u))),
        ],
        2,
        3,
      );
    }
  }
  const crown = attach(find("Socket_headwear"), "forest-crown");
  // Three loose petals on a separate, tiny batch so the band stays still.
  for (const [i, a] of [-0.94, 0.61, 2.8].entries()) {
    const m = plane(0.221 * sin(a), 0.575 + 0.017 * i, 0.23 * cos(a), a, 0.18);
    petal(
      m,
      (u, t) => [
        0.018 * u * sin(0.16 + t * 2.48) + 0.013 * t,
        0.034 * t - 0.009 * u * u * t,
        0.012 * u * u * t,
        color(i === 1 ? 0xffab54 : 0xf05469).lerp(color(0xffd9ae), t * 0.59),
      ],
      4,
      3,
    );
  }
  const petals = new T.Mesh(mergeGeometries(pieces), enamel);
  petals.name = "ForestDriftingPetals";
  petals.userData.effect = "petals";
  crown.add(petals);
  pieces.length = 0;

  vine(
    Array.from({ length: 20 }, (_, i) => [
      0.112 * sin((i * tau) / 20),
      1.608,
      0.114 * cos((i * tau) / 20),
    ]),
    0.013,
    0x86934e,
    24,
    true,
  );
  lily(plane(0, 1.602, 0.129, 0, 0), 0.035, 5, 0, 0xffdc91, 0xfffbea);
  vine(
    [
      [0, 1.596, 0.125],
      [0.001, 1.508, 0.207],
      [0, 1.415, 0.252],
      [0.005, 1.35, 0.235],
      [-0.003, 1.245, 0.226],
    ],
    0.005,
    0x718746,
    12,
  );
  lily(plane(0, 1.425, 0.247, 0, 0.06), 0.086, 6, 0.52, 0xff998a, 0xfff9dd);
  for (let n = 0; n < 7; n++)
    bead(
      [0.017 * cos((tau * n) / 7), 1.425 + 0.017 * sin((tau * n) / 7), 0.276],
      [0.005, 0.005, 0.005],
      0xffeda9,
    );
  lily(plane(0, 1.321, 0.242, 0, 0.02), 0.03, 5, 0.1, 0xff9d49, 0xffce72);
  for (const sign of [-1, 1]) {
    petal(
      plane(0, sign === 1 ? 1.252 : 1.268, 0.239, 0, 0),
      (u, t) => [
        sign * t * 0.04,
        0.034 * t + u * (0.001 + 0.015 * sin(t * PI)),
        0.005 * (1 - u * u),
        color(0x668040).lerp(color(0xc9d174), t),
      ],
      2,
      4,
    );
  }
  bead([0, 1.236, 0.226], [0.012, 0.016, 0.012], 0xffc853);
  // The dress is authored in Blender bind space. The neck socket is a
  // child of the torso, so convert its points once before baking morphs.
  const neck = find("Socket_neck");
  neck.updateWorldMatrix(true, false);
  const inverse = neck.matrixWorld.clone().invert();
  for (const g of pieces) g.applyMatrix4(inverse);
  attach(neck, "forest-lily");
}
