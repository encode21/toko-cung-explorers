import * as T from "three";

export type Point = [number, number, number];
export type Detail = 0 | 1 | 2;
export type Brush = {
  // Local hair coverage at the edge, independent from dye and fixed trim.
  density?: (t: number, u: number, y: number) => number;
  depth?: number;
  widths?: number[];
  out?: Point;
  flow?: number;
  fine?: boolean;
  color?: string;
  shade?: number;
  steps?: number;
  twist?: number;
  // Root overhang, curvature along the spline, and tip falloff in local space.
  root?: number;
  bend?: number;
  taper?: number;
  layer?: number;
  repeat?: number;
  phase?: number;
  reverse?: boolean;
  streaks?: { color: string; at: (t: number, col: number) => boolean };
  // A sculpted hem turns into the head or runs under a long cut. No disk
  // spanning the underside of the head. Closed locks still seal both ends.
  openHem?: boolean;
  openRoot?: boolean;
  // Grow this lock out of a triangular opening in the first crown surface.
  extrude?: boolean;
  weight?: (t: number, u: number, y: number) => number;
  // Bend individual comb lines toward the tie without pinching the surface.
  comb?: (t: number, u: number) => number;
  fiber?: (t: number, u: number) => number;
  tint?: (t: number, u: number, y: number) => number;
  pigment?: { color: string; blend: (y: number, u: number) => number; base?: string };
};
type Surface = (t: number, u: number) => Point;
type Patch = {
  rows: number;
  sides: number;
  brush: Brush;
  at: Surface;
  closed: boolean;
  importance: number;
  kind: "shell" | "lock" | "oval";
  phase: number;
};
const { sin, cos, PI } = Math;
const { lerp, smoothstep, clamp } = T.MathUtils;
const tau = 2 * PI;

// Recipe resolution is chosen once, before sampling curves. Keep continuous
// sculpted patches intact. Never decimate a completed mesh in the render loop.
function budget(patches: Patch[], lod: Detail, simple: boolean) {
  const limit = [simple ? 2500 : 4500, 1500, 500][lod]!;
  const cost = (p: Patch) =>
    2 * p.rows * p.sides +
    (p.brush.extrude ? 4 : 0) +
    (p.closed ? (p.sides - 2) * (Number(!p.brush.openHem) + Number(!p.brush.openRoot)) : 0);
  let total = patches.reduce((sum, p) => sum + cost(p), 0);
  while (total > limit) {
    let score = 0,
      choice: Patch | undefined,
      radial = false;
    for (const p of patches) {
      if (p.kind === "shell") continue;
      const minSides = lod === 0 && !p.brush.fine ? 5 : lod !== 2 && !p.brush.fine ? 4 : 3;
      const minRows = p.kind === "oval" ? 2 : lod === 0 ? 4 : lod === 1 ? 3 : 2;
      const weight = 1 / p.importance;
      const axial = p.rows > minRows ? (p.rows - minRows) * weight : 0;
      const arc = p.sides > minSides ? (p.sides - minSides) * weight * 3.62 : 0;
      if (Math.max(axial, arc) > score) {
        score = Math.max(axial, arc);
        choice = p;
        radial = arc >= axial;
      }
    }
    if (!choice) break;
    total -= cost(choice);
    if (radial) choice.sides--;
    else choice.rows--;
    total += cost(choice);
  }
}

// One indexed mesh including dyes, flyaways and pins. The fourth component
// of the direction separates fixed-color details from dyeable fibers.
class Batch {
  positions: number[] = [];
  uvs: number[] = [];
  colors: number[] = [];
  axes: number[] = [];
  sway: number[] = [];
  trail: number[] = [];
  indices: number[] = [];
  seams: number[] = [];
  private crownEnd = 0;
  private crownVertices = 0;
  // Replace one face of the crown with a collar around the lock root.
  // Adjacent locks can share an edge, but never the same opening.
  private collar(start: number, sides: number) {
    const p = this.positions,
      indices = this.indices;
    let x = 0,
      y = 0,
      z = 0;
    for (let i = start; i < start + sides; i++) {
      x += p[3 * i]! / sides;
      y += p[3 * i + 1]! / sides;
      z += p[3 * i + 2]! / sides;
    }
    let best = Infinity,
      face = -1;
    for (let i = 0; i < this.crownEnd; i += 3) {
      const a = indices[i]! * 3,
        b = indices[i + 1]! * 3,
        c = indices[i + 2]! * 3;
      if (c >= this.crownVertices) continue;
      const dx = p[a]! + p[b]! + p[c]! - 3 * x;
      const dy = p[a + 1]! + p[b + 1]! + p[c + 1]! - 3 * y;
      const dz = p[a + 2]! + p[b + 2]! + p[c + 2]! - 3 * z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) {
        best = d;
        face = i;
      }
    }
    if (face < 0) throw new Error("Missing crown face for curl");
    const ring = [indices[face]!, indices[face + 1]!, indices[face + 2]!];
    let offset = 0;
    best = Infinity;
    for (let k = 0; k < sides; k++) {
      const i = (start + k) * 3,
        j = ring[0]! * 3;
      const d = (p[i]! - p[j]!) ** 2 + (p[i + 1]! - p[j + 1]!) ** 2 + (p[i + 2]! - p[j + 2]!) ** 2;
      if (d < best) {
        best = d;
        offset = k;
      }
    }
    const inner = (k: number) => start + ((offset + sides - k) % sides);
    for (let i = 0; i < 3; i++) {
      const a = ring[i]!,
        b = ring[(i + 1) % 3]!,
        first = Math.round((i * sides) / 3),
        last = Math.round(((i + 1) * sides) / 3);
      if (!i) indices[face + 2] = inner(first);
      else indices.push(a, b, inner(first));
      // Seat the first ring directly in the face rather than sinking it
      // into the skull. Large LOW triangles otherwise show skin inside.
      for (let k = first; k < last; k++) {
        for (let axis = 0; axis < 3; axis++) {
          const center =
            (p[3 * a + axis]! + p[3 * b + axis]! + p[3 * ring[(i + 2) % 3]! + axis]!) / 3;
          const edge = lerp(p[3 * a + axis]!, p[3 * b + axis]!, (k - first) / (last - first));
          p[3 * inner(k) + axis] = lerp(center, edge, 0.334);
        }
        indices.push(inner(k), b, inner(k + 1));
      }
    }
    p.copyWithin(3 * (start + sides), 3 * start, 3 * start + 3);
  }
  constructor(
    readonly hat: boolean,
    readonly lod: Detail,
  ) {}
  append({ rows, sides, brush, at, closed, phase, kind }: Patch) {
    const tint = new T.Color(brush.color ?? "#ffffff").multiplyScalar(brush.shade ?? 1);

    const pigment = brush.pigment ? new T.Color(brush.pigment.color) : null;
    // A base swatch makes the gradient relative to the dye. Keep the
    // positive coverage mask so the ends still soften against the skin.
    const base = brush.pigment?.base;
    if (pigment && base) {
      const root = new T.Color(base);
      pigment.r /= Math.max(root.r, 0.001);
      pigment.g /= Math.max(root.g, 0.001);
      pigment.b /= Math.max(root.b, 0.001);
    }
    const streak = brush.streaks ? new T.Color(brush.streaks.color) : null;
    const start = this.positions.length / 3,
      stride = sides + 1;
    const p = this.positions;
    const triangle = (a: number, b: number, c: number) => {
      if (this.hat && p[a * 3 + 1]! >= 0.221 && p[b * 3 + 1]! >= 0.221 && p[c * 3 + 1]! >= 0.221)
        return;
      this.indices.push(a, b, c);
    };
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      if (closed) this.seams.push(start + row * stride, sides);
      for (let col = 0; col <= sides; col++) {
        const u = col / sides;
        let [x, y, z] = at(t, u);
        const tuck = this.hat ? smoothstep(y, 0.09, 0.202) : 0;
        if (tuck) {
          const r = Math.hypot(x / 0.351, (z + 0.01) / 0.316);
          const scale = lerp(1, 1 / Math.max(1, r), tuck);
          x *= scale;
          z = (z + 0.01) * scale - 0.01;
          y = Math.min(0.222, y);
        }
        p.push(x, y, z);
        const fiber = brush.fiber?.(t, u) ?? (brush.reverse ? 1 - t : t);
        this.uvs.push(
          phase + (brush.comb?.(t, u) ?? u) * (brush.repeat ?? (kind === "shell" ? 4 : 1)),
          fiber,
        );
        // Shade valley edges against adjacent locks. The shader adds root and tip gradients.
        const ao =
          brush.tint?.(t, u, y) ??
          (brush.color
            ? 1
            : kind === "lock"
              ? 0.86 + 0.14 * Math.abs(cos(tau * u))
              : 0.987 + 0.013 * cos(12 * tau * u + phase));
        const paint = streak && brush.streaks!.at(t, col) ? streak : tint;
        // Positive W encodes skin coverage. Keep an entire highlighted
        // panel on the negative half so interpolation to a fixed streak
        // (zero) never crosses the scalp range.
        const coverage = brush.density?.(t, u, y) ?? 1;
        const end = brush.pigment?.blend(y, u) ?? 0;
        this.axes.push(
          0,
          0,
          0,
          brush.color || paint === streak
            ? 0
            : (pigment && !base) || streak
              ? -(1 - 0.72 * end)
              : (1 + 126 * clamp(coverage, 0, 1)) / 127,
        );
        if (pigment)
          this.colors.push(
            lerp(paint.r, pigment.r, end) * ao,
            lerp(paint.g, pigment.g, end) * ao,
            lerp(paint.b, pigment.b, end) * ao,
          );
        else this.colors.push(paint.r * ao, paint.g * ao, paint.b * ao);
        if (this.lod !== 2) {
          const move = (brush.weight?.(t, u, y) ?? (brush.flow ?? 0) * t * t) * (1 - tuck);
          this.sway.push(0.083 * move, 0, 0);
          this.trail.push(0, 0.072 * move, -0.123 * move);
        }
        if (row && col < sides) {
          const a = start + (row - 1) * stride + col,
            b = a + 1;
          triangle(a, a + stride, b);
          triangle(b, a + stride, b + stride);
        }
      }
    }
    if (!start && kind === "shell") {
      this.crownEnd = this.indices.length;
      this.crownVertices = this.positions.length;
    }
    if (brush.extrude) this.collar(start, sides);
    if (closed) {
      const last = start + rows * stride;
      for (let i = 1; i < sides - 1; i++) {
        if (!brush.openRoot && !brush.extrude) triangle(start, start + i, start + i + 1);
        if (!brush.openHem) triangle(last, last + i + 1, last + i);
      }
    }
    // Tangent along the growth axis (not the circumference). Central differences
    // also follow sculpted crowns, rolled edges, coiled knots and compressed brims.
    for (let row = 0; row <= rows; row++) {
      for (let col = 0; col < stride; col++) {
        const idx = start + row * stride + col;
        const a = (idx - (row ? stride : 0)) * 3,
          b = (idx + (row === rows ? 0 : stride)) * 3;
        const dx = p[b]! - p[a]!,
          dy = p[b + 1]! - p[a + 1]!,
          dz = p[b + 2]! - p[a + 2]!;
        const inv = (brush.reverse ? -1 : 1) / (Math.hypot(dx, dy, dz) || 1);
        this.axes[idx * 4] = dx * inv;
        this.axes[idx * 4 + 1] = dy * inv;
        this.axes[idx * 4 + 2] = dz * inv;
      }
    }
  }
  finish() {
    const g = new T.BufferGeometry();
    g.setIndex(this.indices);
    g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uvs, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    g.setAttribute(
      "hairAxis",
      new T.Int8BufferAttribute(
        this.axes.map((x) => Math.round(x * 127)),
        4,
        true,
      ),
    );
    g.computeVertexNormals();
    const normal = g.getAttribute("normal");
    const n = new T.Vector3(),
      m = new T.Vector3();
    for (let i = 0; i < this.seams.length; i += 2) {
      const a = this.seams[i]!,
        b = a + this.seams[i + 1]!;
      n.fromBufferAttribute(normal, a).add(m.fromBufferAttribute(normal, b)).normalize();
      normal.setXYZ(a, n.x, n.y, n.z);
      normal.setXYZ(b, n.x, n.y, n.z);
    }
    // Omitted brim triangles have unused vertices. Keep normals finite for skinning/debuggers.
    for (let i = 0; i < normal.count; i++)
      if (n.fromBufferAttribute(normal, i).lengthSq() < 0.01) normal.setXYZ(i, 0, 1, 0);
    if (this.sway.some(Boolean)) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = [this.sway, this.trail].map((values, i) => {
        const attr = new T.Float32BufferAttribute(values, 3);
        attr.name = i ? "trail" : "sway";
        return attr;
      });
    }
    return g;
  }
}

const simpleCuts = new Set(
  ["ivy", "bowl", "silver", "baby", "crop", "chestnut", "smart", "neat", "dandy", "wet"].map(
    (id) => "salon-" + id,
  ),
);

export class Groom {
  private patches: Patch[] = [];
  private seed = 17;
  constructor(
    readonly hat: boolean,
    readonly lod: Detail = 0,
    private readonly style = "",
  ) {
    for (const ch of style) this.seed = (Math.imul(this.seed, 31) + ch.charCodeAt(0)) >>> 0;
  }
  // Spend the remaining triangles on the uninterrupted growth paths.
  // Reserve enough samples for the turns in plaits, buns and accessories.
  resolution(long: boolean, detail = 0) {
    const lod = this.lod;
    let reserve = detail;
    for (const p of this.patches) {
      const fixed = p.kind === "shell";
      const sides = fixed ? p.sides : Math.min(p.sides, [6, 5, 3][lod]!);
      const rows = fixed
        ? p.rows
        : Math.min(p.rows, (p.kind === "oval" ? [3, 2, 2] : [7, 4, 2])[lod]!);
      reserve += 2 * rows * sides + (p.closed ? 2 * (sides - 2) : 0);
    }
    // A short crop needs fewer rings than a high arch or a shoulder turn.
    const simple = simpleCuts.has(this.style);
    const space = Math.min(
      [simple ? 2498 : 3520, 1450, 490][lod]!,
      [simple ? 2498 : 4370, 1475, 492][lod]! - reserve,
    );
    const rows = (long ? [21, 13, 8] : simple ? [16, 12, 7] : [19, 12, 7])[lod]!;
    const sides = Math.max([46, 25, 14][lod]!, Math.floor((space + 2) / (rows * 2 + 1)));
    return { rows, sides };
  }
  private phase() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  surface(rows: number, sides: number, brush: Brush, at: Surface, closed = true) {
    this.patches.push({
      rows,
      sides,
      brush,
      at,
      closed,
      importance: 10,
      kind: "shell",
      phase: brush.phase ?? this.phase(),
    });
  }
  oval([x, y, z]: Point, [rx, ry, rz]: Point, brush: Brush = {}) {
    const phase = this.phase();
    if (brush.fine && this.lod) return;
    const count = brush.steps ?? 6;
    const rows = Math.max(2, Math.round(count * [1, 0.67, 0.45][this.lod]!));
    const sides = Math.max(4, rows + (this.lod ? 1 : 2));
    const at: Surface = (t, u) => {
      const a = u * tau,
        p = 0.017 + t * (PI - 0.034);
      const r = sin(p) * (brush.color ? 1 : 1 + 0.045 * sin(3 * a + phase * 6 + t * 3) * sin(p));
      return [x + rx * r * sin(a), y + ry * cos(p), z + rz * r * cos(a)];
    };
    this.patches.push({
      rows,
      sides,
      brush,
      at,
      closed: true,
      importance: clamp(7 * (rx + ry), 0.42, 1.8),
      kind: "oval",
      phase,
    });
  }
  lock(path: Point[], width: number, brush: Brush = {}) {
    const phase = this.phase();
    if (brush.fine && this.lod) return;
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    const axis = new T.Vector3(...(brush.out ?? [0, 0, 1]));
    const center = new T.Vector3(),
      side = new T.Vector3(),
      normal = new T.Vector3(),
      previous = new T.Vector3(),
      tangent = new T.Vector3(),
      guide = new T.Vector3();
    const widths = brush.widths ?? [0.63, 1, 0.8, 0.012];
    const tapered = !brush.color && widths[widths.length - 1]! < 0.14;
    const twist = brush.twist ?? (brush.color ? 0 : (phase - 0.5) * 0.66);
    const at: Surface = (t, u) => {
      if (!u) {
        curve.getPoint(t, center);
        curve.getTangent(t, tangent);
        guide.crossVectors(axis, tangent);
        if (guide.lengthSq() < 0.0001) guide.set(1, 0, 0).cross(tangent);
        if (guide.lengthSq() < 0.0001) guide.set(0, 1, 0).cross(tangent);
        guide.normalize();
        // Project the previous frame onto the new normal plane to prevent
        // a sudden half-turn on curved tips and at a vertical apex.
        if (t) {
          side.copy(previous).addScaledVector(tangent, -previous.dot(tangent)).normalize();
          if (side.dot(guide) < 0) guide.negate();
          side.lerp(guide, 0.28).normalize();
        } else side.copy(guide);
        previous.copy(side);
        side.applyAxisAngle(tangent, twist * smoothstep(t, 0, 1));
        normal.crossVectors(tangent, side).normalize();
        const f = t * (widths.length - 1),
          j = Math.min(Math.floor(f), widths.length - 2),
          v = f - j;
        const w = lerp(widths[j]!, widths[j + 1]!, lerp(v, smoothstep(v, 0, 1), 0.36));
        const r =
          width *
          (tapered
            ? Math.max(0.006, w * (1 - 0.33 * smoothstep(t, 0.73, 1))) *
              (1 + 0.048 * sin(6.7 * t + phase * 6.28) * sin(t * PI))
            : w) *
          (1 + (brush.root ?? 0) * (1 - t) ** 2) *
          (1 - (brush.taper ?? 0) * t ** 3);
        center.addScaledVector(side, (brush.bend ?? 0) * sin(t * PI));
        center.addScaledVector(normal, (brush.layer ?? 0) * sin(t * PI));
        side.multiplyScalar(r);
        normal.multiplyScalar(
          r *
            (brush.depth ?? 0.5) *
            (brush.color ? 1 : 0.91 - 0.16 * t - (tapered ? 0.21 * smoothstep(t, 0.66, 1) : 0)),
        );
      }
      const a = (u - 0.5) * tau,
        s = sin(a),
        c = cos(a);
      // Broad, arched face and concave underside rather than a round tube.
      const profile = brush.color
        ? c
        : c * (0.91 + 0.09 * c) - 0.19 * s * s + 0.12 * s * cos(t * 3 + phase * 6);
      return [
        center.x + s * side.x + profile * normal.x,
        center.y + s * side.y + profile * normal.y,
        center.z + s * side.z + profile * normal.z,
      ];
    };
    const desired = brush.steps ?? Math.max(8, (path.length - 1) * 3);
    const rows = Math.max(3, Math.round(desired * [1, 0.67, 0.42][this.lod]!));
    const sides = brush.fine ? 5 : [8, 6, 4][this.lod]!;
    const importance =
      clamp(width * 12, 0.42, 1.65) * (brush.fine ? 0.65 : 1) * (desired > 15 ? 1.7 : 1);
    this.patches.push({
      rows,
      sides,
      brush: { flow: 0.088, ...brush },
      at,
      closed: true,
      importance,
      kind: "lock",
      phase,
    });
  }
  finish() {
    budget(this.patches, this.lod, simpleCuts.has(this.style));
    const batch = new Batch(this.hat, this.lod);
    for (const p of this.patches) batch.append(p);
    return batch.finish();
  }
}
