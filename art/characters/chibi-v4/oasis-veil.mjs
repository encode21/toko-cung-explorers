import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { PI, sin, cos, abs } = Math;
const { smoothstep, lerp } = T.MathUtils;

// Head-local landmarks trace the point of the diadem, the scalloped
// openings above each temple and the low, trailing hem at the back.
const edge = [
  [0, 0.451],
  [0.22, 0.438],
  [0.495, 0.395],
  [0.673, 0.38],
  [0.75, 0.302],
  [0.985, 0.258],
  [1.223, 0.227],
  [1.348, 0.061],
  [1.571, 0.009],
  [1.932, -0.04],
  [2.217, -0.118],
  [2.456, -0.217],
  [2.783, -0.351],
  [PI, -0.398],
];
function hem(a) {
  const x = abs(a);
  for (let j = 1; j < edge.length; j++) {
    const [to, h] = edge[j],
      [start, k] = edge[j - 1];
    if (x <= to) {
      const t = (x - start) / (to - start);
      return lerp(k, h, lerp(t, smoothstep(t, 0, 1), 0.54));
    }
  }
  return edge.at(-1)[1];
}

function point(a, t) {
  const stop = (hem(a) - 0.113) / 0.512;
  const end = stop >= 0 ? Math.acos(stop) : PI / 2 - stop;
  const path = lerp(0.002, end, t),
    arc = Math.min(PI / 2, path);
  const y = 0.113 + 0.512 * (cos(arc) - Math.max(0, path - PI / 2));
  const back = smoothstep(abs(a), 1.31, 2.03);
  const fall = smoothstep(0.374 - y, 0, 0.675);
  const wind = 0.009 * cos(a * 9 + 0.35) * fall;
  // The gathered roots sit farther out than the scalp. Add an eased
  // gusset at the temples so both tails emerge below the cloth's edge.
  const gather =
    0.074 * Math.exp(-(((abs(a) - 2.012) / 0.405) ** 2)) * smoothstep(0.417 - y, 0, 0.235);
  const breadth = 0.451 + 0.128 * fall + 0.093 * fall * back + wind + gather;
  const reach = 0.459 + 0.24 * fall * back + wind + gather;
  return new T.Vector3(breadth * sin(arc) * sin(a), y, reach * sin(arc) * cos(a) - 0.01);
}

function cloth() {
  const vertices = [],
    colors = [],
    indices = [];
  const sides = 64,
    rows = 12,
    stride = sides + 1;
  const blue = new T.Color("#5357bc"),
    lilac = new T.Color("#a399ed");
  for (let row = 0; row <= rows; row++) {
    for (let i = 0; i <= sides; i++) {
      const t = row / rows,
        a = (i / sides - 0.5) * 2 * PI,
        p = point(a, t);
      vertices.push(...p.toArray());
      colors.push(
        ...blue
          .clone()
          .lerp(lilac, smoothstep(0.356 - p.y, 0, 0.722))
          .multiplyScalar(1 + 0.047 * cos(a * 9 + 0.35) * t * t)
          .toArray(),
      );
      const idx = row * stride + i;
      if (i && row)
        indices.push(idx - stride - 1, idx - 1, idx - stride, idx - stride, idx - 1, idx);
    }
  }
  const g = new T.BufferGeometry()
    .setAttribute("position", new T.Float32BufferAttribute(vertices, 3))
    .setAttribute("color", new T.Float32BufferAttribute(colors, 3))
    .setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function oasisVeil({ scene, materials, find }) {
  const socket = find("Socket_headwear");
  const group = new T.Group();
  group.name = "oasis-veil";
  socket.add(group);
  const silk = new T.MeshStandardMaterial({
    name: "OasisSilk",
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.76,
  });
  materials.set(silk.name, silk);
  const fabric = [cloth()],
    gold = [];
  function add(geometry, color) {
    geometry.deleteAttribute("uv");
    if (!geometry.index) {
      geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
    }
    if (color) {
      const data = [];
      const c = new T.Color(color);
      for (let i = 0; i < geometry.attributes.position.count; i++) data.push(...c.toArray());
      geometry.setAttribute("color", new T.Float32BufferAttribute(data, 3));
      fabric.push(geometry);
    } else gold.push(geometry);
  }
  function cord(points, radius, segments = 9, closed = false) {
    const path = new T.CatmullRomCurve3(points, closed);
    add(new T.TubeGeometry(path, segments, radius, 4, closed));
  }
  function jewel(p, w, h, d, shade) {
    add(new T.OctahedronGeometry(1).scale(w, h, d).translate(p.x, p.y, p.z), shade);
  }
  function star(p, w) {
    jewel(p, w, 0.32 * w, 0.007);
    jewel(p, 0.32 * w, 1.22 * w, 0.007);
  }
  function diamond(p, size) {
    jewel(p, size, size * 1.22, 0.018);
    jewel(p.clone().add(new T.Vector3(0, 0, 0.009)), size * 0.76, size * 0.94, 0.018, "#7637bc");
    jewel(
      p.clone().add(new T.Vector3(-0.19 * size, 0.26 * size, 0.024)),
      0.12 * size,
      0.2 * size,
      0.005,
      "#fff6ef",
    );
  }
  const rim = Array.from({ length: 64 }, (_, i) => point((i / 64 - 0.5) * PI * 2, 1));
  cord(rim, 0.013, 90, true);

  // Two loose chains connect the pendant to the gold braid.
  const gem = new T.Vector3(0, 0.342, 0.362);
  diamond(gem, 0.039);
  const drop = new T.Vector3(0, 0.256, 0.367);
  jewel(drop, 0.019, 0.029, 0.017, "#8441cf");
  cord([drop, gem, point(0, 1)], 0.0043, 7);
  for (const side of [-1, 1]) {
    const v = (x, y, z) => new T.Vector3(side * x, y, z);
    cord(
      [
        v(0.015, 0.318, 0.355),
        v(0.083, 0.272, 0.358),
        v(0.167, 0.262, 0.325),
        v(0.223, 0.279, 0.288),
        point(0.773 * side, 1),
      ],
      0.0049,
      14,
    );
    const loop = point(1.226 * side, 1);
    const temple = v(0.398, 0.144, 0.171);
    cord([loop, temple, v(0.398, 0.043, 0.167)], 0.0055, 6);
    diamond(temple, 0.027);
    add(new T.ConeGeometry(0.024, 0.093, 7).translate(0.398 * side, 0.01, 0.167));
    jewel(v(0.398, 0.054, 0.167), 0.014, 0.019, 0.014);
  }
  // Little enamel stars sit on the fabric, with a matching motif and
  // loose gilt pendants along the curved edge behind the tails.
  for (const [a, t, r] of [
    [0, 0.825, 0.031],
    [-0.205, 0.856, 0.014],
    [0.205, 0.856, 0.014],
    [PI, 0.936, 0.042],
    [PI - 0.167, 0.938, 0.018],
    [-PI + 0.167, 0.938, 0.018],
  ]) {
    const p = point(a, t);
    p.z += 0.009 * Math.sign(cos(a));
    star(p, r);
  }
  for (let j = -6; j <= 6; j++) {
    const a = PI - Math.abs(j) * 0.199,
      angle = j < 0 ? -a : a;
    const p = point(angle, 1);
    p.y -= 0.029;
    jewel(p, 0.014, 0.024, 0.014);
    if (j && j % 2 === 0) {
      const flash = point(angle, 0.948);
      flash.z -= 0.009;
      star(flash, 0.015);
    }
  }
  for (const [name, parts, m] of [
    ["drape", fabric, silk],
    ["filigree", gold, materials.get("accessory")],
  ]) {
    const mesh = new T.Mesh(mergeGeometries(parts), m);
    mesh.name = "Veil_" + name;
    group.add(mesh);
  }
  return group;
}
