// Rebuild from the Aether cropped cut. See aether-short-v1.txt.
import { buildPaintedSalon, fitExplorer } from "./build-painted-salon.mjs";
import { MathUtils, Vector3, Matrix3 } from "three";

function fit(x, y, z) {
  const { smoothstep } = MathUtils;
  const [a, b, c] = fitExplorer(x, y, z);
  const rear = smoothstep(-c, 0, 0.29);
  // Ease the back inward as the much shorter Explorer skull meets its neck.
  const nape = rear * smoothstep(-b, 0, 0.235);
  const down = Math.max(0, -b);
  // Keep the rear flicks short and pointed in three-quarter view.
  const flick = smoothstep(Math.abs(a), 0.23, 0.37) * smoothstep(-c, 0.12, 0.3);
  const pinch = flick * smoothstep(0.28 - b, 0, 0.25);
  const px = (a - Math.sign(a) * Math.max(0, Math.abs(a) - 0.37) * 0.45) * (1 - 0.05 * pinch);
  const py = b + rear * 0.212 * Math.max(0, down - 0.135) + 0.033 * smoothstep(b, 0.28, 0.49);
  const radius = 0.356 - 0.118 * smoothstep(down, 0.03, 0.218);
  const undercut = -Math.sqrt(Math.max(0, radius ** 2 - (px * 0.905) ** 2));
  const edge = 0.71 * nape;
  const pz = c * (1 - edge) * (1 - 0.09 * pinch) + edge * undercut;
  const clearance = -Math.sqrt(Math.max(0, radius ** 2 - (px * 0.98) ** 2));
  // Smooth minimum keeps enough depth for the normal matrix on the back.
  const gap = clearance - pz;
  const pull = (gap - Math.hypot(gap, 0.034)) * 0.5;
  return [px, py, pz + pull * rear * smoothstep(0.27 - b, 0, 0.17)];
}

// Transform smooth source normals by the inverse transpose of the local fit.
// Recomputing by face would create hard lines at the atlas boundaries.
function fitNormal(x, y, z, normal) {
  const e = 0.001;
  const p = new Vector3(...fit(x, y, z));
  const a = new Vector3(...fit(x + e, y, z)).sub(p);
  const b = new Vector3(...fit(x, y + e, z)).sub(p);
  const c = new Vector3(...fit(x, y, z + e)).sub(p);
  const m = new Matrix3().set(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z).invert().transpose();
  return new Vector3(...normal).applyMatrix3(m).normalize().toArray();
}

await buildPaintedSalon({
  cut: "aether-short",
  title: "Aether Pendek",
  meshName: "AetherShort_Hair",
  source: "aether-short-v1.glb",
  dimensions: 2048,
  fill: Buffer.from([246, 220, 164]),
  size: 1024,
  // Texture borders outside the gold islands can contain the eyes. Use
  // a matching honey shadow at those isolated LOW fallback vertices.
  vertexFloor: [198, 151, 102],
  fit,
  fitNormal,
});
