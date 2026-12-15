import { SEMANGGI, SEMANGGI_ROUTES, type Ramp } from "./semanggi.ts";
type XYZ = [number, number, number];
export const ASPHALT_Y = 0.042;
const concrete = 0xbcb9ae;
const white = 0xf4f1d9;
const amber = 0xffbd40;

/** A strip shares its cross-section at each bend. The top, soffit and sides
 * use the exact same edge coordinates, including on the steepest curves. */
class Surface {
  xyz: number[] = [];
  indices: number[] = [];
  colors: number[] = [];
  quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, color: number) {
    const i = this.xyz.length / 3;
    this.xyz.push(...a, ...b, ...c, ...d);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    this.colors.push(color, color, color, color);
  }
  finish() {
    return {
      vertices: new Float32Array(this.xyz),
      indices: new Uint32Array(this.indices),
      colors: this.colors,
    };
  }
}

function section(r: Ramp, i: number) {
  const last = r.points.length - 1;
  const [x, z] = r.points[i]!;
  const [px, pz] = r.points[Math.max(0, i - 1)]!;
  const [qx, qz] = r.points[Math.min(last, i + 1)]!;
  const len = Math.hypot(qx - px, qz - pz);
  const nx = (qz - pz) / len,
    nz = (px - qx) / len;
  const y = r.heights[i]! + ASPHALT_Y;
  // Narrow to a lane at merge points. A tiny lip keeps the shared asphalt
  // visually stable where a slip road lies over the parent carriageway.
  const scale =
    r.kind === "bridge" || r.kind === "ring"
      ? 1
      : Math.min(1, 1.5 / (r.width / 2) + Math.min(i, last - i) * 0.065);
  const lift = r.kind === "bridge" ? 0 : 0.008;
  const at = (off: number, dy: number): XYZ => [
    x + nx * off * scale,
    y + dy + lift,
    z + nz * off * scale,
  ];
  return { at, x, y, z, nx, nz };
}

export function buildSemanggi() {
  const deck = new Surface(),
    rails = new Surface(),
    finish = new Surface();
  const piers: { x: number; z: number; h: number; bridge: boolean }[] = [];
  for (const r of SEMANGGI_ROUTES) {
    const sections = r.points.map((_, i) => section(r, i));
    const bridge = r.kind === "bridge";
    const half = r.width / 2;
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1]!,
        b = sections[i]!;
      const dx = Math.abs(a.x - SEMANGGI.x),
        dz = Math.abs(a.z - SEMANGGI.z);
      const ring = r.kind === "ring";
      const ringJunction = r.kind === "connector" || ring;
      const atMerge = ring
        ? false
        : bridge
          ? (dx > 10 && dx < 44) || dx > 114
          : Math.min(dx, dz) < 14.5;
      // Offsets increase towards (dz, -dx). This winding faces the sky.
      const strip = (s: Surface, lo: number, hi: number, y: number, color: number) =>
        s.quad(a.at(lo, y), b.at(lo, y), b.at(hi, y), a.at(hi, y), color);
      const wall = (s: Surface, off: number, low: number, high: number, color: number) =>
        s.quad(a.at(off, low), b.at(off, low), b.at(off, high), a.at(off, high), color);
      const depth = bridge ? 0.94 : 0.65;
      strip(deck, -half, half, 0, 0x41454b);
      strip(deck, half, -half, -depth, 0x6a716f);
      for (const side of [-1, 1]) {
        const outer = side * half;
        wall(deck, outer, -depth, 0, concrete);
        const farEdge =
          Math.abs(a.x + a.nx * outer - SEMANGGI.x) > 10.5 &&
          Math.abs(a.z + a.nz * outer - SEMANGGI.z) > 10.5;
        if (atMerge && (bridge || !farEdge)) continue;
        if (!bridge && !ring && Math.min(i, sections.length - i) < 3) continue;
        if (ringJunction) {
          // The inner wall of each feeder ends at the fork. Continue its
          // outside wall around the ring to give merging traffic a clear path.
          const [x, y, z] = a.at(outer, 0);
          if (
            SEMANGGI_ROUTES.some(
              (other) =>
                other !== r &&
                (other.kind === "ring" || other.kind === "connector") &&
                other.points.some(
                  ([px, pz], k) =>
                    Math.abs(y - other.heights[k]!) < 2.5 &&
                    (px - x) ** 2 + (pz - z) ** 2 < 3.6 ** 2,
                ),
            )
          )
            continue;
        }
        const edge = side * (half - 0.34);
        strip(finish, edge - 0.3 * side, edge - 0.46 * side, 0.015, white);
        // A closed containment wall, with reflectors and a darker base.
        const height = bridge || a.y > 0.45 ? 0.82 : 0.32;
        wall(rails, outer, 0, height, concrete);
        wall(rails, edge, 0, height, 0xb7b6ab);
        strip(rails, outer, edge, height, 0xe1ded1);
        wall(finish, edge - 0.012 * side, 0.035, 0.2, 0x535a5a);
        if (i % 4 === 0) wall(finish, edge - 0.015 * side, height - 0.13, height - 0.025, amber);
        for (const v of [a, b])
          rails.quad(
            v.at(edge, 0),
            v.at(outer, 0),
            v.at(outer, height),
            v.at(edge, height),
            concrete,
          );
      }
      if (bridge) {
        for (const off of [-6.4, -3.2, 3.2, 6.4])
          if (i % 3 === 1) strip(finish, off - 0.08, off + 0.08, 0.018, white);
        for (const side of [-1, 1]) {
          strip(finish, side * 0.48, side * 0.62, 0.015, amber);
          wall(rails, side * 0.32, 0, 0.55, concrete);
        }
        strip(rails, -0.32, 0.32, 0.55, 0xe6e4da);
        // A clear 36 m structural span leaves all six Sudirman lanes open.
        if ([18, 44, 70, 94, 110].includes(dx)) {
          for (const side of [-1, 1])
            piers.push({ x: a.x, z: a.z + side * 5.8, h: a.y - depth, bridge: true });
        }
      } else {
        if (i % 4 < 2 && !atMerge) strip(finish, -0.075, 0.075, 0.018, white);
        if (
          i % 10 === 0 &&
          a.y > 2 &&
          Math.min(dx, dz) > 13 &&
          !SEMANGGI_ROUTES.some(
            (other) =>
              other !== r &&
              other.points.some(([x, z]) => (x - a.x) ** 2 + (z - a.z) ** 2 < 6 ** 2),
          )
        )
          piers.push({ x: a.x, z: a.z, h: a.y - depth, bridge: false });
      }
    }
  }
  return { deck: deck.finish(), rails: rails.finish(), finish: finish.finish(), piers };
}
