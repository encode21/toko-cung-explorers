import {
  MathUtils,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
} from "three";

// Separate the mesh where the clasped fingers of the scan rest on the lap.
// Keep the original UVs. Smooth the elbow falloff up toward the upper arms.
export function freeHands(geo: BufferGeometry) {
  const p = geo.getAttribute("position"),
    w = geo.getAttribute("skinWeight");
  const smooth = MathUtils.smoothstep;
  const arms = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)),
      y = p.getY(i),
      z = p.getZ(i);
    if (y < 0.43 || y > 0.79) continue;
    const reach = smooth(y, 0.56, 0.72);
    const hand =
      x < 0.049 + 0.084 * reach &&
      y > 0.459 &&
      z > 0.209 - 0.07 * reach &&
      z < 0.332 - 0.075 * reach;
    const wrist = hand ? 1 - smooth(y, 0.632, 0.773) : 0;
    const torso = smooth(y, 0.57, 0.77) * (1 - wrist);
    arms[i] = wrist;
    w.setXYZW(i, 1 - wrist - torso, torso, 0, wrist);
  }
  const idx = geo.index!;
  const faces = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i),
      b = idx.getX(i + 1),
      c = idx.getX(i + 2);
    if (Math.max(arms[a]!, arms[b]!, arms[c]!) - Math.min(arms[a]!, arms[b]!, arms[c]!) > 0.68)
      continue;
    faces.push(a, b, c);
  }
  geo.setIndex(faces);
}
// Close the narrow section under the original clasped hands once they lift.
function lapSeam() {
  const points: number[] = [],
    colors: number[] = [],
    faces: number[] = [];
  const rows = [
    [0.62, 0.141, 0.125],
    [0.615, 0.208, 0.129],
    [0.601, 0.265, 0.115],
    [0.58, 0.309, 0.108],
    [0.52, 0.316, 0.113],
    [0.464, 0.302, 0.115],
    [0.456, 0.271, 0.115],
  ] as const;
  const n = 22;
  for (let j = 0; j < rows.length; j++) {
    const [y, z, width] = rows[j]!;
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * 2 - 1,
        fold = Math.cos(14 * x);
      const b = 0.011 * (1 + 0.13 * fold + 0.22 * x) * (j > 3 ? 0.62 : 1);
      points.push(width * x, y + 0.022 * x * x + 0.004 * fold, z - 0.027 * x * x + 0.003 * fold);
      colors.push(b, b * 0.75, b * 0.92);
      const a = j * (n + 1) + i;
      if (j && i) faces.push(a - 1, a, a - n - 1, a - n - 1, a - n - 2, a - 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  geo.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  geo.setIndex(faces);
  return new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
}
export const seam = lapSeam();
