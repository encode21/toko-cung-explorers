import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Shape,
  SphereGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Point = [number, number, number];
export type FurnitureBuilder = (m: FurnitureMesh) => void;
const up = new Vector3(0, 1, 0);
const turn = new Quaternion();
const tint = new Color();
const vertex = new Vector3();

// All the upholstery, timber and trim share one indexed draw. Keep clear covers separate.
class Surfaces {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  protected add(g: BufferGeometry, c: string) {
    const pos = g.getAttribute("position"),
      normal = g.getAttribute("normal");
    const offset = this.positions.length / 3;
    tint.set(c);
    for (let i = 0; i < pos.count; i++) {
      this.positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      this.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.colors.push(tint.r, tint.g, tint.b);
    }
    const index = g.index;
    for (let i = 0; i < (index?.count ?? pos.count); i++)
      this.indices.push(offset + (index ? index.getX(i) : i));
    g.dispose();
  }
  surface(cols: number, rows: number, point: (u: number, v: number) => Point, c: string) {
    const vertices: number[] = [],
      indices: number[] = [];
    for (let y = 0; y <= rows; y++)
      for (let x = 0; x <= cols; x++) {
        vertices.push(...point(x / cols, y / rows));
        if (!x || !y) continue;
        const i = y * (cols + 1) + x,
          j = i - cols - 1;
        indices.push(j - 1, j, i, j - 1, i, i - 1);
      }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    this.add(g, c);
  }
  finish() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    g.setAttribute("normal", new Float32BufferAttribute(this.normals, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    return g;
  }
  get empty() {
    return !this.positions.length;
  }
}

export class FurnitureMesh extends Surfaces {
  readonly glass = new Surfaces();
  private place(g: BufferGeometry, x: number, y: number, z: number, c: string, rotation?: Point) {
    if (rotation) g.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(...rotation)));
    this.add(g.translate(x, y, z), c);
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    radius = 0,
    rotation?: Point,
  ) {
    this.place(
      radius ? new RoundedBoxGeometry(w, h, d, 1, radius) : new BoxGeometry(w, h, d),
      x,
      y,
      z,
      c,
      rotation,
    );
  }
  oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    rotation?: Point,
    segments = 10,
  ) {
    this.place(
      new SphereGeometry(0.5, segments, Math.ceil(segments / 2)).scale(w, h, d),
      x,
      y,
      z,
      c,
      rotation,
    );
  }
  // Squared corners, a pinched seam and sloping shoulders keep pillows distinct from the mattress.
  pillow(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    rotation?: Point,
  ) {
    const g = new SphereGeometry(0.5, 12, 7);
    const pos = g.getAttribute("position");
    const soften = (v: number) => Math.sign(v) * Math.abs(v) ** 0.51;
    for (let i = 0; i < pos.count; i++) {
      vertex.fromBufferAttribute(pos, i).multiplyScalar(2);
      const lift = 1 - Math.abs(vertex.y);
      pos.setXYZ(
        i,
        soften(vertex.x) * w * 0.5,
        (soften(vertex.y) * 0.5 + 0.12 * lift ** 3) * h,
        soften(vertex.z) * d * 0.5,
      );
    }
    g.computeVertexNormals();
    this.place(g, x, y, z, c, rotation);
  }
  rod(a: Point, b: Point, diameter: number, c: string, segments = 8) {
    const axis = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const g = new CylinderGeometry(diameter / 2, diameter / 2, axis.length(), segments);
    g.applyQuaternion(turn.setFromUnitVectors(up, axis.normalize()));
    this.place(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, c);
  }
  tube(points: Point[], diameter: number, c: string, segments = 6, closed = false) {
    const path = new CatmullRomCurve3(
      points.map((p) => new Vector3(...p)),
      closed,
    );
    this.add(
      new TubeGeometry(path, points.length - (closed ? 0 : 1), diameter / 2, segments, closed),
      c,
    );
  }
  disc(x: number, y: number, z: number, w: number, h: number, d: number, c: string, segments = 20) {
    this.place(new CylinderGeometry(0.5, 0.5, h, segments).scale(w, 1, d), x, y, z, c);
  }
  panel(points: [number, number][], z: number, depth: number, c: string, yaw = 0) {
    const shape = new Shape();
    shape.moveTo(...points[0]!);
    for (const p of points.slice(1)) shape.lineTo(...p);
    shape.closePath();
    const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geometry.translate(0, 0, z - depth / 2);
    if (yaw) geometry.rotateY(yaw);
    this.add(geometry, c);
  }
}

export function bakeFurniture<T extends FurnitureMesh>(m: T, model: (m: T) => void) {
  model(m);
  return { body: m.finish(), glass: m.glass.empty ? null : m.glass.finish() };
}
