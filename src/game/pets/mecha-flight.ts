import {
  Bone,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  MathUtils,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Uint16BufferAttribute,
  Vector3,
} from "three";
import { Pieces } from "./pieces";
import {
  blue,
  edge,
  hull,
  ice,
  ink,
  lance,
  plate,
  shell,
  sides,
  steel,
  type V,
} from "./mecha-armor";

// The spars and the skin share the same bones. Leave the hub and blade rigid
// but spread the bend through the fabric or tail between adjacent joints.
function articulate(
  b: Pieces,
  joints: V[],
  weight: (x: number, z: number) => number,
  reach: number,
) {
  const { geometry, material } = b.mesh();
  const p = geometry.getAttribute("position");
  const indices = new Uint16Array(p.count * 4),
    weights = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const k = MathUtils.clamp(weight(p.getX(i), p.getZ(i)), 0, joints.length - 1);
    const j = Math.min(joints.length - 2, Math.floor(k));
    indices[4 * i] = j;
    indices[4 * i + 1] = j + 1;
    weights[4 * i] = 1 - (k - j);
    weights[4 * i + 1] = k - j;
  }
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new Float32BufferAttribute(weights, 4));
  const skin = new SkinnedMesh(geometry, material);
  skin.castShadow = skin.receiveShadow = true;
  const bones = joints.map((p) => {
    const bone = new Bone();
    bone.position.set(...p);
    skin.add(bone);
    return bone;
  });
  skin.updateMatrixWorld();
  skin.bind(new Skeleton(bones));
  skin.boundingSphere = new Sphere(new Vector3(), reach);
  return { skin, bones };
}

const hub: V = [0.804, 0.14, 0.005];
// Each row describes a curved finger from the turbine to a pointed tip.
const fingers: [V, V][] = [
  [
    [1.51, 0.239, 0.084],
    [2.31, 0.015, -0.438],
  ],
  [
    [1.48, 0.177, -0.189],
    [1.894, -0.002, -0.949],
  ],
  [
    [1.24, 0.119, -0.352],
    [1.238, -0.056, -1.218],
  ],
  [
    [0.923, 0.086, -0.431],
    [0.744, -0.051, -1.119],
  ],
  [
    [0.364, 0.109, -0.39],
    [0.041, -0.086, -0.555],
  ],
  [
    [0.38, 0.074, -0.058],
    [0, 0, 0],
  ],
];

function rib(i: number, t: number) {
  const [a, b] = fingers[i]!,
    v = 1 - t;
  return new Vector3(...hub)
    .multiplyScalar(v * v)
    .addScaledVector(new Vector3(...a), 2 * v * t)
    .addScaledVector(new Vector3(...b), t * t);
}

function sail(b: Pieces, top: boolean) {
  const g = new BufferGeometry(),
    vertices: number[] = [],
    indices: number[] = [],
    fades: number[] = [];
  const rows = 10,
    cols = 8;
  for (let i = 0; i < fingers.length - 1; i++) {
    const start = vertices.length / 3;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const a = rib(i, t),
        d = rib(i + 1, t);
      for (let k = 0; k <= cols; k++) {
        const u = k / cols,
          curve = Math.sin(u * Math.PI);
        const point = a.clone().lerp(d, u);
        point.lerp(new Vector3(...hub), (i === 4 ? 0.058 : 0.138 + 0.051 * i) * curve * t * t);
        point.y += 0.047 * curve * Math.sin(t * Math.PI) + (top ? 0.002 : -0.002);
        const n = start + j * (cols + 1) + k;
        vertices.push(...point.toArray());
        fades.push(Math.min(1, t * 1.05 + 0.14 * curve - 0.18));
        if (j && k) {
          const left = n - cols - 2,
            right = n - cols - 1;
          if (j > 1) indices.push(left, n - 1, right);
          indices.push(n - 1, n, right);
        }
      }
    }
  }
  g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  g.setIndex(top ? indices : indices.reverse());
  g.computeVertexNormals();
  b.geometry(g, hull);
  const attr = g.getAttribute("color");
  const dark = new Color(top ? "#141927" : "#111943"),
    light = new Color(top ? "#273240" : "#188aff"),
    c = new Color();
  fades.forEach((f, i) => {
    c.copy(dark).lerp(light, Math.max(0, f) ** (top ? 1 : 2.1));
    attr.setXYZ(i, c.r, c.g, c.b);
  });
}

export function mechaWing(body: Group, side: number, stage: number) {
  const b = new Pieces();
  sail(b, true);
  sail(b, false);
  for (let i = 0; i < fingers.length - 1; i++) {
    const r = i === 0 ? 0.035 : i === 4 ? 0.024 : 0.016;
    const rings = Array.from({ length: 7 }, (_, j): [number, number, number, number, number] => {
      const p = rib(i, j / 6);
      const w = r * (j === 6 ? 0.01 : j === 5 ? 1.09 : 1 - j * 0.082);
      return [p.x, p.y, p.z, w, w];
    });
    b.loft(shell, rings, 7);
    if (i < 3) {
      const a = rib(i, 0.821),
        t = rib(i, 1);
      lance(b, shell, a.toArray(), t.toArray(), r * 0.86, r * 1.53, [0, 1, 0]);
    }
  }
  // The curved black spar has a light leading edge, visible from both sides.
  b.loft(
    ink,
    [
      [0, 0, 0, 0.079, 0.077],
      [0.204, 0.04, -0.026, 0.078, 0.082],
      [0.511, 0.101, -0.05, 0.066, 0.073],
      [...hub, 0.068, 0.059],
    ],
    10,
  );
  b.loft(
    shell,
    [
      [0.045, 0.016, 0.04, 0.032, 0.034],
      [0.246, 0.062, 0.031, 0.039, 0.039],
      [0.516, 0.122, 0.017, 0.04, 0.037],
      [hub[0], hub[1], 0.06, 0.031, 0.031],
    ],
    8,
  );
  b.tube(ink, hub, 0.133, 0.133, 0.135, [0, 0, 0], 14);
  for (const s of [-1, 1]) {
    for (const [off, r, c] of [
      [0.067, 0.134, shell],
      [0.084, 0.106, steel],
      [0.096, 0.074, blue],
      [0.103, 0.056, ice],
    ] as const)
      b.tube(c, [hub[0], hub[1] + s * off, hub[2]], r, r, 0.018, [0, 0, 0], 14);
  }
  lance(b, shell, [0.804, 0.145, 0.068], [0.882, 0.18, 0.257], 0.08, 0.061);
  lance(b, steel, [0.861, 0.164, 0.194], [1.013, 0.154, 0.321], 0.063, 0.061);
  const { skin, bones } = articulate(
    b,
    [[0, 0, 0], hub],
    (x) => MathUtils.smoothstep(x, 0.32, 0.671),
    2.55,
  );
  skin.name = "WingSail";
  const wing = new Group();
  wing.name = side > 0 ? "WingLeft" : "WingRight";
  wing.position.set(0.23 * side, 0.056, 0.283);
  // Mirroring the whole object also mirrors the winding of both sail faces.
  const span = [0.44, 0.655, 0.831, 1][stage]!;
  skin.scale.x = side;
  wing.add(skin);
  body.add(wing);
  const wrist = bones[1]!;
  wrist.name = "WingHub";
  return {
    animate(air: number, phase: number, breath: number, walk: number, tuck: number) {
      const open = air * (1 - tuck),
        beat = Math.sin(phase);
      wing.scale.setScalar(span * (0.724 + 0.276 * open));
      wing.rotation.set(
        MathUtils.lerp(-1.484, -0.065 - 0.161 * beat + 0.053 * Math.cos(phase), open),
        side * MathUtils.lerp(1.176, 0.112 + 0.173 * beat + 0.058 * Math.cos(phase), open),
        side * MathUtils.lerp(0.46 + 0.032 * breath + 0.037 * walk, 0.121 + 0.621 * beat, open),
        "YZX",
      );
      wrist.rotation.z = MathUtils.lerp(-0.062, 0.372 * Math.sin(phase - 0.95), open);
      wrist.rotation.x = 0.061 * open * Math.sin(phase - 1.22);
      wrist.rotation.y = 0.055 * Math.cos(phase - 0.78) * open;
    },
    dispose: () => skin.skeleton.dispose(),
  };
}

export function mechaTail(body: Group, stage: number) {
  const b = new Pieces();
  const length = [0.82, 1.085, 1.314, 1.546][stage]!;
  const radius = (u: number) => 0.211 - 0.202 * u + 0.036 * u * u;
  const sections = 10;
  b.loft(
    hull,
    Array.from({ length: sections + 1 }, (_, j): [number, number, number, number, number] => {
      const u = j / sections;
      return [0, 0, -u * length, radius(u), radius(u) * 0.936];
    }),
    12,
  );
  const count = 3 + stage * 2;
  for (let j = 0; j < count; j++) {
    const u = 0.025 + (0.666 * j) / count,
      r = radius(u),
      z = -length * u;
    const d = (0.31 - 0.203 * u) * (0.73 + stage * 0.09);
    const y = 0.938 * r;
    // A roof-shaped dorsal plate with a split, swept edge on each flank.
    for (const s of [-1, 1]) {
      const x = s * r;
      plate(
        b,
        shell,
        [
          [0, y - 0.017, z + 0.051],
          [0.831 * x, 0.61 * r, z],
          [1.061 * x, 0.135 * r, z - d * 0.57],
          [0.571 * x, y + 0.016, z - d * 0.702],
          [0, y + d * 0.332, z - d],
        ],
        [0.38 * x, y + 0.052, z - 0.087],
        [0.348 * x, 0.4 * r, z - 0.084],
        edge,
      );
      if (j < 2 && stage > 1)
        lance(
          b,
          steel,
          [0.68 * x, y + 0.004, z - 0.065],
          [0.38 * x, y + d * 0.34, z - d * 0.83],
          0.012,
          0.009,
        );
    }
  }
  const z = -length,
    tip = 0.236 + stage * 0.058;
  // The two ivory vanes clasp a dark socket around a luminous, four-sided core.
  lance(b, ink, [0, 0, z - 0.012], [0, 0, z - tip], 0.134, 0.105);

  for (const s of sides) {
    plate(
      b,
      shell,
      [
        [0, 0.012, z - tip],
        [s * 0.161, 0, z + 0.084],
        [s * 0.071, 0, z - 0.041],
        [0, 0.024, z - 0.129],
      ],
      [s * 0.056, 0.094, z - 0.124],
      [s * 0.056, -0.094, z - 0.124],
      shell,
    );
  }
  for (const s of sides) {
    plate(
      b,
      steel,
      [
        [0, 0.096, z],
        [0, 0, z + 0.149],
        [0, -0.096, z],
        [0, 0, z - 0.096],
      ],
      [s * 0.161, 0, z + 0.017],
      [s * 0.031, 0, z + 0.008],
    );
    plate(
      b,
      blue,
      [
        [s * 0.091, 0.066, z],
        [s * 0.064, 0, z + 0.121],
        [s * 0.091, -0.066, z],
        [s * 0.109, 0, z - 0.049],
      ],
      [s * 0.168, 0, z + 0.018],
      [s * 0.01, 0, z],
    );
    plate(
      b,
      ice,
      [
        [s * 0.132, 0.032, z + 0.008],
        [s * 0.112, 0, z + 0.081],
        [s * 0.132, -0.032, z + 0.008],
      ],
      [s * 0.171, 0, z + 0.017],
      [s * 0.066, 0, z + 0.027],
    );
  }
  lance(b, shell, [0, 0, z - 0.164], [0, 0, z - tip - 0.088], 0.072, 0.068);
  const joints = Array.from({ length: sections + 1 }, (_, j): V => [
    0,
    0,
    (-length * j) / sections,
  ]);
  const { skin, bones } = articulate(
    b,
    joints,
    (_x, z) => Math.min(1, -z / length / 0.91) * sections,
    length + 0.69,
  );
  skin.name = "MechaTail";
  skin.position.set(0, 0, -0.411);
  body.add(skin);
  const offset = new Vector3();
  // The translucent point continues the physical tail blade, fixed to the
  // last joint so that its base cannot drift away as the tail whips around.
  const last = bones[sections]!;
  const trail = stage === 3 ? bladeTrail(tip) : null;
  if (trail) last.add(trail);
  return {
    animate(t: number, phase: number, air: number, rest: number, move: number) {
      if (trail) {
        trail.visible = air > 0.075;
        trail.scale.z = 0.6 * air * (1 + 0.081 * Math.sin(phase));
      }
      for (let j = 0; j <= sections; j++) {
        const u = j / sections,
          bone = bones[j]!;
        const idle = (0.49 - 0.18 * rest) * Math.cos(2.25 * u) - 0.181;
        const sway = Math.sin(t * 2.36 - 3.24 * u);
        bone.rotation.set(
          MathUtils.lerp(
            idle + 0.106 * Math.sin(t * 2.1 - 3 * u) + move * 0.113,
            0.074 + 0.53 * Math.sin(phase * 0.5 - 3.79 * u) + 0.092 * Math.cos(phase - 2 * u),
            air,
          ),
          0.256 * sway + 0.47 * rest * u,
          0.098 * sway,
          "YXZ",
        );
        if (j) {
          const prev = bones[j - 1]!;
          offset.set(0, 0, -length / sections).applyQuaternion(prev.quaternion);
          bone.position.copy(prev.position).add(offset);
        }
      }
    },
    dispose: () => skin.skeleton.dispose(),
  };
}

const glow = new MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  side: DoubleSide,
  forceSinglePass: true,
});
function bladeTrail(tip: number) {
  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new Float32BufferAttribute([-0.084, 0, 0, 0, 0.047, 0, 0.084, 0, 0, 0, -0.047, 0, 0, 0, -1], 3),
  );
  geo.setAttribute(
    "color",
    new Float32BufferAttribute(
      [0, 0.64, 1, 0.49, 0, 0.27, 1, 0.32, 0, 0.64, 1, 0.49, 0, 0.27, 1, 0.32, 0, 0.18, 1, 0],
      4,
    ),
  );
  geo.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]);
  const mesh = new Mesh(geo, glow);
  mesh.position.z = -tip + 0.106;
  mesh.name = "TailTrail";
  return mesh;
}
