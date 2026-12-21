import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from "three";

export type Point = [number, number, number];
export type PlantModel = (mesh: PlantMesh) => void;
export const turn = Math.PI * 2;
export const jade = ["#236348", "#32854d", "#6ca83c", "#9ecd47"];
export const ivory = "#fff4df";
export const soil = "#573331";
export const twig = "#537938";
export function radial([x, y, z]: Point, a: number, r: number, h = 0): Point {
  return [x + r * Math.sin(a), y + h, z + r * Math.cos(a)];
}

const facets = [0, 1].map((detail) => new IcosahedronGeometry(1, detail).getAttribute("position"));
const pigment = new Color();

// Assemble only the requested plant. Petals, leaves, stems and ceramics share
// one draw call and a single set of vertex colours, even for a full flowerbed.
export class PlantMesh {
  private vertices: number[] = [];
  private colors: number[] = [];

  tri(a: Point, b: Point, c: Point, hex: string) {
    this.vertices.push(...a, ...b, ...c);
    const { r, g, b: blue } = pigment.set(hex);
    for (let i = 0; i < 3; i++) this.colors.push(r, g, blue);
  }
  quad(a: Point, b: Point, c: Point, d: Point, hex: string) {
    this.tri(a, b, c, hex);
    this.tri(a, c, d, hex);
  }
  box([x, y, z]: Point, w: number, h: number, d: number, hex: string, angle = 0) {
    const corner = (i: number, j: number, k: number): Point => [
      x + (i * w * Math.cos(angle) + k * d * Math.sin(angle)) / 2,
      y + (j * h) / 2,
      z + (k * d * Math.cos(angle) - i * w * Math.sin(angle)) / 2,
    ];
    for (const s of [-1, 1]) {
      this.quad(corner(s, -1, -1), corner(s, 1, -1), corner(s, 1, 1), corner(s, -1, 1), hex);
      this.quad(corner(-1, s, -1), corner(1, s, -1), corner(1, s, 1), corner(-1, s, 1), hex);
      this.quad(corner(-1, -1, s), corner(1, -1, s), corner(1, 1, s), corner(-1, 1, s), hex);
    }
  }
  blob([x, y, z]: Point, r: number, h: number, d: number, hex: string, round = false) {
    const pos = facets[round ? 1 : 0]!;
    const vertex = (i: number): Point => [
      x + pos.getX(i) * r,
      y + pos.getY(i) * h,
      z + pos.getZ(i) * d,
    ];
    for (let i = 0; i < pos.count; i += 3) this.tri(vertex(i), vertex(i + 1), vertex(i + 2), hex);
  }
  rod(a: Point, b: Point, r: number, hex: string, end = r, sides = 6) {
    const axis = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new Vector3(0, 1, 0);
    if (Math.abs(axis.y) > 0.97) u.set(1, 0, 0);
    u.cross(axis).normalize();
    const v = new Vector3().crossVectors(axis, u);
    const edge = (p: Point, i: number, s: number): Point => {
      const x = s * Math.cos((turn * i) / sides),
        y = s * Math.sin((turn * i) / sides);
      return [p[0] + u.x * x + v.x * y, p[1] + u.y * x + v.y * y, p[2] + u.z * x + v.z * y];
    };
    for (let i = 0; i < sides; i++) {
      const l = edge(a, i, r),
        m = edge(a, i + 1, r),
        n = edge(b, i + 1, end),
        o = edge(b, i, end);
      this.tri(l, m, n, hex);
      this.tri(l, m, a, hex);
      if (end > 0) {
        this.tri(l, n, o, hex);
        this.tri(n, o, b, hex);
      }
    }
  }
  // Closed profile, specified as [height, radius] from the base upwards.
  pot([x, y, z]: Point, profile: Point2[], hex: string, depth = 1, sides = 14, fill = soil) {
    const rim = (k: number, i: number): Point => {
      const [h, r] = profile[k]!,
        a = (i * turn) / sides;
      return [x + r * Math.sin(a), y + h, z + r * depth * Math.cos(a)];
    };
    const top = profile.length - 1;
    for (let i = 0; i < sides; i++) {
      for (let k = 0; k < top; k++)
        this.quad(rim(k, i), rim(k, i + 1), rim(k + 1, i + 1), rim(k + 1, i), hex);
      this.tri([x, y + profile[0]![0], z], rim(0, i), rim(0, i + 1), hex);
      this.tri([x, y + profile[top]![0], z], rim(top, i), rim(top, i + 1), fill);
    }
  }
  // Fold each blade along its midrib and curve its silhouette from base to tip.
  leaf(
    p: Point,
    a: number,
    run: number,
    rise: number,
    width: number,
    hex: string,
    arch = 0,
    steps = 4,
  ) {
    let left = p,
      right = p,
      mid = p;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const w = k === steps ? 0 : width * Math.sin(Math.PI * t) ** 0.72;
      const next = radial(p, a, run * t, rise * t + arch * 4 * t * (1 - t));
      const l = radial(next, a - Math.PI / 2, w, -w * 0.32),
        r = radial(next, a + Math.PI / 2, w, -w * 0.32);
      if (k > 1) {
        this.tri(mid, left, next, hex);
        this.tri(mid, next, right, hex);
      }
      if (k < steps) {
        this.tri(left, l, next, hex);
        this.tri(right, next, r, hex);
      }
      mid = next;
      left = l;
      right = r;
    }
  }
  rosette(p: Point, r: number, h: number, count = 12, colors = jade, width = 0.16) {
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      this.leaf(
        p,
        i * 2.4,
        r * (1 - 0.75 * t),
        h * (t - 0.12),
        r * width,
        colors[i % colors.length]!,
        h * (0.16 + 0.12 * Math.cos(i)),
      );
    }
  }
  flower(p: Point, r: number, hex: string, petals = 6, center = "#ffc637") {
    const vertex = (a: number, size: number, lift: number): Point => {
      const b = Math.cos(a) * r * size;
      return [
        p[0] + Math.sin(a) * r * size,
        p[1] + b * 0.8 + lift * r * 0.6,
        p[2] - b * 0.6 + lift * r * 0.8,
      ];
    };
    for (let j = 0; j < petals; j++) {
      const a = (j * turn) / petals,
        delta = 2.7 / petals;
      this.quad(
        p,
        vertex(a - delta, 0.68, 0.04),
        vertex(a, 1, 0.28),
        vertex(a + delta, 0.68, 0.04),
        hex,
      );
    }
    this.blob(vertex(0, 0, 0.14), r * 0.31, r * 0.31, r * 0.31, center);
  }
  finish([width, depth, height]: [number, number, number], wall: boolean) {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.vertices, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    g.computeBoundingBox();
    const box = g.boundingBox!,
      size = box.getSize(new Vector3()),
      center = box.getCenter(new Vector3());
    // Keep footprints within the server's placement envelope. A wall bracket
    // sits flush against the wall even if its foliage is shallower than the pot.
    const scale = Math.min(width / size.x, depth / size.z);
    g.translate(-center.x, -box.min.y, wall ? -box.min.z : -center.z);
    g.scale(scale, height / size.y, scale);
    if (wall) g.translate(0, 0, -depth / 2);
    g.computeVertexNormals();
    return g;
  }
}
type Point2 = [number, number];
