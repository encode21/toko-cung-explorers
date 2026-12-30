import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Bone,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Uint16BufferAttribute,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type V = [number, number, number];
const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
// A synchronous construction scope. Use exactly the same joint and IK
// controllers when an offline skin supplies the detailed surfaces.
let binding = false;
export function poseGraph<T>(create: () => T): T {
  const previous = binding;
  binding = true;
  try {
    return create();
  } finally {
    binding = previous;
  }
}
export const bakedSurfaces = new WeakSet<BufferGeometry>();
/** Bake the coloured pieces of one moving part into a single draw call. */
export class Pieces {
  readonly poseOnly: boolean;
  private parts: BufferGeometry[] = [];
  constructor(
    private origin: V = [0, 0, 0],
    private yaw = 0,
    live = false,
  ) {
    this.poseOnly = binding && !live;
    this.live = live;
  }
  private readonly live: boolean;
  private add(g: BufferGeometry, c: string, p: V, s: V, r: V) {
    if (this.poseOnly) return;
    const m = new Matrix4().compose(
      new Vector3(...p),
      new Quaternion().setFromEuler(new Euler(...r)),
      new Vector3(...s),
    );
    g.applyMatrix4(m)
      .rotateY(this.yaw)
      .translate(...this.origin);
    const col = new Color(c),
      n = g.getAttribute("position").count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(a, i * 3);
    g.setAttribute("color", new Float32BufferAttribute(a, 3));
    g.deleteAttribute("uv");
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    this.parts.push(g);
  }
  geometry(g: BufferGeometry, c: string) {
    this.add(g, c, [0, 0, 0], [1, 1, 1], [0, 0, 0]);
  }
  /** Blend elliptical cross sections along a spine. Each ring is [x,y,z,halfWidth,halfDepth]. */
  loft(
    c: string,
    rings: [number, number, number, number, number][],
    sides = 12,
    pattern?: (x: number, y: number, z: number) => [string, number] | undefined,
    { subdivisions = pattern ? 5 : 3, neckSmoothing = 0 } = {},
  ) {
    if (this.poseOnly) return;
    const points: Vector3[] = [],
      radii: [number, number][] = [];
    for (let j = 0; j < rings.length - 1; j++) {
      const a = rings[Math.max(0, j - 1)]!,
        b = rings[j]!,
        d = rings[j + 1]!,
        e = rings[Math.min(rings.length - 1, j + 2)]!;
      for (let i = 0; i < subdivisions; i++) {
        const t = i / subdivisions;
        const interpolate = (k: 0 | 1 | 2 | 3 | 4) =>
          b[k] +
          0.5 *
            t *
            (d[k] -
              a[k] +
              t * (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k] + t * (3 * (b[k] - d[k]) + e[k] - a[k])));
        const x = interpolate(0),
          y = interpolate(1),
          z = interpolate(2),
          w = interpolate(3),
          h = interpolate(4);
        points.push(new Vector3(x, y, z));
        radii.push([w, h]);
      }
    }
    const [x, y, z, w, h] = rings[rings.length - 1]!;
    points.push(new Vector3(x, y, z));
    radii.push([w, h]);
    const vertices: number[] = [],
      faces: number[] = [];
    const right = new Vector3(1, 0, 0),
      up = new Vector3(),
      dir = new Vector3(),
      v = new Vector3();
    // Parallel transport keeps the rings from twisting at bends.
    points.forEach((p, j) => {
      dir
        .subVectors(points[Math.min(points.length - 1, j + 1)]!, points[Math.max(0, j - 1)]!)
        .normalize();
      up.crossVectors(dir, right).normalize();
      right.crossVectors(up, dir).normalize();
      for (let k = 0; k < sides; k++) {
        const t = (k * Math.PI * 2) / sides;
        v.copy(p)
          .addScaledVector(right, Math.max(0.0001, radii[j]![0]) * Math.cos(t))
          .addScaledVector(up, Math.max(0.0001, radii[j]![1]) * Math.sin(t));
        vertices.push(v.x, v.y, v.z);
        const m = j * sides + k,
          n = j * sides + ((k + 1) % sides);
        if (j) faces.push(m - sides, n - sides, m, n - sides, n, m);
      }
    });
    // A tight upward turn can bunch the rings on the inside of a neck.
    // Relax along the spine at construction time, before painting the coat.
    if (neckSmoothing) {
      const step = sides * 3;
      const previous = new Float32Array(vertices.length);
      for (let pass = 0; pass < neckSmoothing; pass++) {
        previous.set(vertices);
        for (let i = step; i < vertices.length - step; i += 3) {
          if (previous[i + 2]! < -0.1) continue;
          for (let j = i + 1; j <= i + 2; j++)
            vertices[j] = 0.25 * (previous[j - step]! + 2 * previous[j]! + previous[j + step]!);
        }
      }
    }
    const last = (points.length - 1) * sides;
    for (let k = 1; k < sides - 1; k++) faces.push(0, k + 1, k, last, last + k, last + k + 1);
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    this.geometry(g, c);
    if (pattern) {
      const colors = g.getAttribute("color"),
        pos = g.getAttribute("position"),
        base = new Color(c),
        color = new Color();
      for (let n = 0; n < pos.count; n++) {
        const mark = pattern(pos.getX(n), pos.getY(n), pos.getZ(n));
        if (mark) {
          color.set(mark[0]).lerp(base, 1 - Math.min(1, mark[1]));
          colors.setXYZ(n, color.r, color.g, color.b);
        }
      }
    }
  }
  /** Scalloped double-sided membrane stretched between the dragon's wing fingers. */
  membrane(c: string, i: number) {
    if (this.poseOnly) return;
    const g = new BufferGeometry(),
      vertices: number[] = [],
      indices: number[] = [];
    for (let j = 0; j <= 20; j++) {
      const t = j / 20,
        arc = Math.sin(((j % 5) * Math.PI) / 5);
      vertices.push(
        i * 0.37,
        0.37,
        -0.1,
        i * (1.15 - 0.94 * t - 0.085 * arc),
        0.48 - 0.75 * t + 0.085 * arc,
        -0.18 - 0.57 * t + 0.12 * arc,
      );
      const v = j * 2;
      if (j) indices.push(v - 2, v - 1, v + 1);
    }
    // Duplicate the back face vertices so the two sets of normals cannot cancel.
    const count = vertices.length / 3;
    g.setAttribute("position", new Float32BufferAttribute([...vertices, ...vertices], 3));
    g.setIndex([...indices, ...indices.reverse().map((k) => count + k)]);
    g.computeVertexNormals();
    this.add(g, c, [0, 0, 0], [1, 1, 1], [0, 0, 0]);
  }
  /** A swept, tapered tuft with an elliptical cross-section along a quadratic curve. */
  plume(c: string, start: V, bend: V, end: V, radius: number, thin = 0.52, axis: V = [0, 1, 0]) {
    if (this.poseOnly) return;
    const g = new BufferGeometry(),
      vertices: number[] = [],
      indices: number[] = [];
    const a = new Vector3(...start),
      b = new Vector3(...bend),
      d = new Vector3(...end);
    const n = new Vector3(...axis);
    for (let j = 0; j <= 7; j++) {
      const t = j / 7,
        u = 1 - t;
      const p = a
        .clone()
        .multiplyScalar(u * u)
        .addScaledVector(b, 2 * t * u)
        .addScaledVector(d, t * t);
      const dir = b
        .clone()
        .sub(a)
        .multiplyScalar(u)
        .addScaledVector(d.clone().sub(b), t)
        .normalize();
      const normal = dir.clone().cross(n);
      if (normal.lengthSq() < 0.0001) normal.crossVectors(dir, new Vector3(1, 0, 0));
      normal.normalize();
      const wide = normal.clone().cross(dir);
      const r = radius * (0.57 * u + 0.67 * Math.sin(Math.PI * t)) + 0.0003;
      for (let k = 0; k < 8; k++) {
        const theta = (k * Math.PI) / 4,
          v = j * 8 + k,
          next = j * 8 + ((k + 1) % 8);
        vertices.push(
          ...p
            .clone()
            .addScaledVector(wide, r * Math.cos(theta))
            .addScaledVector(normal, r * thin * Math.sin(theta))
            .toArray(),
        );
        if (j) indices.push(v - 8, next - 8, v, next - 8, next, v);
      }
    }
    g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    this.add(g, c, [0, 0, 0], [1, 1, 1], [0, 0, 0]);
  }
  ball(c: string, p: V, s: V, r: V = [0, 0, 0]) {
    if (this.poseOnly) return;
    this.add(new SphereGeometry(1, 12, 9), c, p, s, r);
  }
  box(c: string, p: V, s: V, round = 0, r: V = [0, 0, 0]) {
    if (this.poseOnly) return;
    this.add(
      round ? new RoundedBoxGeometry(...s, 1, round) : new BoxGeometry(...s),
      c,
      p,
      [1, 1, 1],
      r,
    );
  }
  tube(c: string, p: V, top: number, bottom: number, h: number, r: V = [0, 0, 0], segments = 24) {
    if (this.poseOnly) return;
    this.add(new CylinderGeometry(top, bottom, h, segments), c, p, [1, 1, 1], r);
  }
  ring(
    c: string,
    p: V,
    radius: number,
    width: number,
    r: V = [Math.PI / 2, 0, 0],
    arc = Math.PI * 2,
  ) {
    if (this.poseOnly) return;
    this.add(new TorusGeometry(radius, width, 8, radius > 2 ? 80 : 32, arc), c, p, [1, 1, 1], r);
  }
  paw(c: string, [x, y, z]: V, s: number) {
    if (this.poseOnly) return;
    this.ball(c, [x, y - 0.16 * s, z], [0.38 * s, 0.29 * s, 0.095 * s]);
    for (const i of [-1, 1]) {
      this.ball(
        c,
        [x + 0.41 * s * i, y + 0.09 * s, z],
        [0.123 * s, 0.18 * s, 0.085 * s],
        [0, 0, -0.45 * i],
      );
      this.ball(
        c,
        [x + 0.155 * s * i, y + 0.34 * s, z],
        [0.132 * s, 0.19 * s, 0.085 * s],
        [0, 0, -0.12 * i],
      );
    }
  }
  mesh(surface: Material = material) {
    if (this.poseOnly) {
      const stub = new BufferGeometry();
      for (const name of ["position", "color", "normal"])
        stub.setAttribute(name, new Float32BufferAttribute([], 3));
      bakedSurfaces.add(stub);
      return new Mesh(stub, surface);
    }
    const geo = mergeGeometries(this.parts);
    if (!this.live) bakedSurfaces.add(geo);
    this.parts = [];
    const m = new Mesh(geo, surface);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  attach(parent: Group, pos: V) {
    const group = new Group();
    group.position.set(...pos);
    group.add(this.mesh());
    parent.add(group);
    return group;
  }
}
/** Blend neighbouring bones across a single continuous mesh. */
export function articulate(
  b: Pieces,
  joints: V[],
  weight: (x: number, y: number, z: number) => number,
  reach: number,
) {
  const { geometry, material } = b.mesh();
  const p = geometry.getAttribute("position");
  const indices = new Uint16Array(p.count * 4),
    weights = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const k = MathUtils.clamp(weight(p.getX(i), p.getY(i), p.getZ(i)), 0, joints.length - 1);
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

export function disposeParts(group: Group) {
  group.traverse((m) => {
    if (m instanceof Mesh) m.geometry.dispose();
  });
}

/** All companions show the same short-lived heart above their own silhouette. */
export function petHeart(root: Group, y: number, z: number) {
  const b = new Pieces([0, 0, 0], 0, true);
  for (const i of [-1, 1]) b.ball("#ff4770", [i * 0.039, 0.033, 0], [0.053, 0.053, 0.034]);
  b.tube("#ff4770", [0, -0.02, 0], 0.088, 0, 0.108, [0, 0, 0], 8);
  const heart = b.attach(root, [0, y, z]);
  heart.name = "PetHeart";
  heart.visible = false;
  return (t: number, happy: number) => {
    heart.visible = happy < 2;
    if (!heart.visible) return;
    heart.position.y = y + happy * 0.167;
    heart.scale.setScalar(Math.max(0.001, Math.min(1, happy * 5, (2 - happy) * 3)));
    heart.rotation.y = Math.sin(t * 3) * 0.5;
  };
}
