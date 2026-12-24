import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  helmetFinish,
  helmetMap,
  jacketMap,
  motocross,
  visorMap,
  type GearFinish,
  type GearKind,
} from "./racing-livery";

const rubber = "#141a22";
const metal = "#91a0b4";
type Row = [height: number, radiusX: number, radiusZ: number, offsetZ?: number];

// The same UV seams and +Z facing are used on the stand, in the viewer and on both rigs.
function surface(cols: number, rows: number, sample: (u: number, v: number) => number[]) {
  const points: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        v = j / rows;
      points.push(...sample(u, v));
      uv.push(u, 1 - v);
      const a = j * (cols + 1) + i,
        b = a + cols + 1;
      if (i < cols && j < rows) indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function skin(profile: Row[], segments = 40) {
  const top = profile[0]![0],
    height = top - profile.at(-1)![0];
  const geometry = surface(segments, profile.length - 1, (u, v) => {
    const [y, x, z, offset = 0] = profile[Math.round(v * (profile.length - 1))]!;
    const angle = (u - 0.25) * Math.PI * 2;
    return [Math.sin(angle) * x, y, Math.cos(angle) * z + offset];
  });
  const uv = geometry.getAttribute("uv");
  const normal = geometry.getAttribute("normal");
  for (let row = 0; row < profile.length; row++) {
    const start = row * (segments + 1),
      end = start + segments;
    for (let i = start; i <= end; i++) uv.setY(i, 1 - (top - profile[row]![0]) / height);
    const seam = new T.Vector3()
      .fromBufferAttribute(normal, start)
      .add(new T.Vector3().fromBufferAttribute(normal, end))
      .normalize();
    for (const i of [start, end]) normal.setXYZ(i, seam.x, seam.y, seam.z);
  }
  return geometry;
}

function mesh(
  geometry: T.BufferGeometry,
  color: string,
  map: T.Texture | null = null,
  roughness = 0.54,
) {
  const object = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      color: map ? "#ffffff" : color,
      map,
      roughness,
      side: T.DoubleSide,
    }),
  );
  object.castShadow = true;
  return object;
}

// Bake trim, pads and vents into one vertex-coloured draw per independently moving part.
function fittings(group: T.Group) {
  const shapes: T.BufferGeometry[] = [];
  function add(geometry: T.BufferGeometry, color: string, x = 0, y = 0, z = 0, tilt = 0, roll = 0) {
    geometry.rotateX(tilt).rotateZ(roll).translate(x, y, z);
    const colors = new Float32Array(geometry.getAttribute("position").count * 3);
    const tint = new T.Color(color);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
    shapes.push(geometry);
  }
  return {
    add,
    finish() {
      const parts = mesh(mergeGeometries(shapes), "#ffffff");
      parts.material.vertexColors = true;
      group.add(parts);
      shapes.forEach((g) => g.dispose());
    },
  };
}

const shell: Row[] = [
  [0.31, 0, 0],
  [0.303, 0.088, 0.107],
  [0.278, 0.168, 0.195],
  [0.241, 0.225, 0.262],
  [0.18, 0.277, 0.317],
  [0.11, 0.305, 0.349],
  [0.026, 0.317, 0.363],
  [-0.066, 0.31, 0.359, 0.014],
  [-0.157, 0.295, 0.355, 0.039],
  [-0.234, 0.277, 0.336, 0.059],
  [-0.273, 0.255, 0.306, 0.061],
  [-0.281, 0.227, 0.271, 0.06],
];

function shield(rim: boolean) {
  return surface(36, 10, (u, v) => {
    const t = (u - 0.5) * 2,
      angle = t * (rim ? 1.385 : 1.33);
    const edge = Math.abs(t) ** 4;
    const y =
      0.019 -
      edge * 0.018 +
      (0.5 - v) * ((rim ? 0.229 : 0.195) - edge * 0.103) +
      Math.cos(t * Math.PI) * 0.01;
    const lift = (rim ? 0.011 : 0.018) + (1 - t * t) * Math.sin(v * Math.PI) * 0.012;
    return [
      (0.318 - y * y * 0.66 + lift) * Math.sin(angle),
      y,
      (0.369 - 0.2 * y + lift) * Math.cos(angle),
    ];
  });
}

function helmet(item: GearFinish) {
  const group = new T.Group();
  const { add, finish } = fittings(group);
  if (item.shape === "half") {
    group.add(
      mesh(
        new T.SphereGeometry(0.33, 24, 14, 0, Math.PI * 2, 0, Math.PI / 1.85).scale(1, 1, 1.08),
        item.color,
      ),
    );
    add(
      new T.TorusGeometry(0.316, 0.02, 6, 28).scale(1, 1.08, 1),
      rubber,
      0,
      -0.038,
      0,
      Math.PI / 2,
    );
    add(
      new T.SphereGeometry(1, 18, 8).scale(0.24, 0.022, 0.13),
      item.color,
      0,
      -0.023,
      0.315,
      0.16,
    );
    for (const side of [-1, 1])
      add(new T.BoxGeometry(0.022, 0.28, 0.042), rubber, side * 0.27, -0.16, 0.045);
  } else {
    const { fin, accent, mark } = helmetFinish(item);
    group.add(mesh(skin(shell, 56), item.color, helmetMap(item), 0.25));
    add(
      skin([
        [-0.253, 0.269, 0.331, 0.059],
        [-0.281, 0.258, 0.316, 0.061],
        [-0.292, 0.219, 0.27, 0.061],
        [-0.289, 0, 0],
      ]),
      rubber,
    );
    add(shield(true), rubber);
    group.add(mesh(shield(false), rubber, visorMap(item), 0.16));
    // Spoiler follows the crown and extends further on the pointed GP shells.
    if (mark !== "Arang") {
      const wing = (u: number, v: number, top: number) => {
        const x = u * 2 - 1;
        return [
          x * (0.234 - 0.026 * v),
          0.153 + v * (fin * 0.35 + 0.02) - x * x * 0.076 + top * 0.015,
          -0.255 + x * x * 0.104 - v * (0.081 + fin),
        ];
      };
      add(
        surface(20, 3, (u, v) => wing(u, v, 1)),
        item.color,
      );
      add(
        surface(20, 3, (u, v) => wing(u, v, 0)),
        rubber,
      );
      add(
        surface(20, 1, (u, t) => wing(u, 1, t)),
        rubber,
      );
      for (const u of [0, 1])
        add(
          surface(3, 1, (v, t) => wing(u, v, t)),
          rubber,
        );
    }
    for (const side of [-1, 1]) {
      const x = side * 0.322;
      for (const [r, offset, color] of [
        [0.058, 0, rubber],
        [0.041, 0.009, metal],
        [0.031, 0.012, rubber],
        [0.014, 0.016, metal],
      ] as const)
        add(
          new T.CylinderGeometry(r, r, 0.014, 20),
          color,
          x + side * offset,
          0.002,
          0.084,
          0,
          Math.PI / 2,
        );
      add(
        new T.SphereGeometry(1, 14, 8).scale(0.053, 0.025, 0.128),
        rubber,
        0.118 * side,
        0.264,
        0.092,
        0.29,
        -side * 0.39,
      );
      add(
        new T.SphereGeometry(1, 14, 8).scale(0.041, 0.024, 0.111),
        item.color,
        0.118 * side,
        0.275,
        0.075,
        0.29,
        -side * 0.39,
      );
    }
    add(
      skin(
        [
          [0.042, 0.084, 0.017],
          [0.026, 0.099, 0.026],
          [-0.039, 0.064, 0.023],
          [-0.044, 0.044, 0.01],
        ],
        20,
      ),
      rubber,
      0,
      -0.169,
      0.386,
    );
    for (const i of [-1, 0, 1])
      add(
        new T.BoxGeometry(0.112 + i * 0.014, 0.005, 0.007),
        i === 1 ? accent : metal,
        0,
        -0.17 + i * 0.016,
        0.409,
      );
  }
  finish();
  if (item.shape !== "half" && item.id === "retro-krem") group.scale.set(1, 1.02, 0.94);
  if (item.id === "merah-sporty") group.scale.set(1, 0.98, 1.06);
  return group;
}

function torso(item: GearFinish) {
  const group = new T.Group();
  const { add, finish } = fittings(group);
  const mx = motocross(item);
  group.add(
    mesh(
      skin([
        [0.225, 0.105, 0.106],
        [0.212, 0.183, 0.146],
        [0.167, 0.249, 0.167],
        [0.105, 0.254, 0.188],
        [0.032, 0.242, 0.19],
        [-0.083, 0.219, 0.177],
        [-0.187, 0.215, 0.162],
        [-0.226, 0.208, 0.153],
        [-0.231, 0, 0],
      ]),
      item.color,
      jacketMap(item),
      mx ? 0.86 : 0.47,
    ),
  );
  add(
    skin([
      [0.224, 0.104, 0.101],
      [0.263, 0.115, 0.111],
      [0.263, 0.137, 0.131],
      [0.197, 0.151, 0.14],
    ]),
    rubber,
  );
  add(
    skin([
      [0.25, 0.139, 0.134],
      [0.239, 0.143, 0.137],
    ]),
    item.color,
  );
  if (!mx)
    add(new T.SphereGeometry(1, 20, 10).scale(0.09, 0.084, 0.053), rubber, 0, 0.15, -0.144, -0.29);
  finish();
  return group;
}

function arm(item: GearFinish, lower: boolean) {
  const group = new T.Group();
  const { add, finish } = fittings(group);
  const trim = item.trim ?? "#fff";
  const mx = motocross(item);
  if (lower) {
    add(
      skin(
        [
          [0.05, 0.06, 0.06],
          [0, 0.091, 0.093],
          [-0.055, 0.088, 0.09],
          [-0.154, 0.066, 0.067],
          [-0.161, 0, 0],
        ],
        18,
      ),
      item.color,
    );
    add(
      skin(
        [
          [-0.044, 0.09, 0.094],
          [-0.065, 0.088, 0.09],
        ],
        18,
      ),
      trim,
    );
    add(
      skin(
        [
          [-0.085, 0.085, 0.088],
          [-0.096, 0.084, 0.086],
        ],
        18,
      ),
      "#f8f6f4",
    );
    add(new T.CylinderGeometry(0.081, 0.075, 0.062, 18), rubber, 0, -0.152);
  } else {
    add(
      skin(
        [
          [0.102, 0, 0],
          [0.079, 0.087, 0.09],
          [0.032, 0.107, 0.118],
          [-0.061, 0.105, 0.102],
          [-0.161, 0.092, 0.097],
          [-0.211, 0.08, 0.082],
          [-0.243, 0, 0],
        ],
        20,
      ),
      item.color,
    );
    add(new T.SphereGeometry(1, 18, 10).scale(0.116, 0.077, 0.127), mx ? trim : rubber, 0, 0.036);
    add(
      skin(
        [
          [-0.033, 0.109, 0.114],
          [-0.058, 0.108, 0.108],
        ],
        20,
      ),
      "#fff",
    );
    add(
      skin(
        [
          [-0.075, 0.108, 0.105],
          [-0.124, 0.103, 0.101],
        ],
        20,
      ),
      trim,
    );
    add(new T.SphereGeometry(1, 16, 8).scale(0.096, 0.084, 0.098), rubber, 0, -0.19, -0.008);
  }
  finish();
  return group;
}

export function jacketParts(item: GearFinish) {
  return {
    body: torso(item),
    sleeves: (["Left", "Right"] as const).map((side) => ({
      side,
      upper: arm(item, false),
      lower: arm(item, true),
    })),
  };
}

export function gearModel(kind: GearKind, item: GearFinish) {
  if (kind === "helmet") return helmet(item);
  const { body, sleeves } = jacketParts(item);
  for (const { side, upper, lower } of sleeves) {
    const sign = side === "Left" ? -1 : 1;
    upper.position.set(sign * 0.248, 0.12, 0);
    upper.rotation.z = sign * 0.28;
    lower.position.y = -0.21;
    lower.rotation.set(-0.34, 0, -sign * 0.27);
    upper.add(lower);
    body.add(upper);
  }
  // Hang the garment at full length. On the avatar each sleeve follows its own joints.
  body.scale.y = 1.22;
  return body;
}

export function disposeGear(root: T.Object3D) {
  root.removeFromParent();
  root.traverse((node) => {
    if (node instanceof T.Mesh) {
      node.geometry.dispose();
      node.material.map?.dispose();
      node.material.dispose();
    }
  });
}
