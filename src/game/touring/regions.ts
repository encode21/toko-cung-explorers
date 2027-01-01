import survey from "./regions.json" with { type: "json" };
import { segments, pointAt, type Segment } from "./model";

export { shoreX, shoreZ } from "./patenggang";
// Public assets are immutable. Use the first eight SHA-256 digits of each export.
export const REGIONAL_MODEL_URL = "/assets/touring/daerah.glb?v=325af1e1";
const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// Samples every four segments. Signed distance is positive on the rider's left.
// Cover cells are 20 m wide. 1 field, 2 built up, 3 woodland, 4 orchard, 5 path.
function sample(rows: string[], i: number, d: number) {
  return Number(rows[Math.round(i / 4)]?.[clamp(8 + Math.round(d / 20), 16)] ?? 0);
}
export function coverAt({ route, i }: Segment, d: number) {
  if (route === "main") {
    if (i <= 240) return sample(survey.bogor.cover, i, d);
    if (i < 540) return 0;
    if (i < 734) return sample(survey.cianjur.cover, i - 540, d);
    if (i < 826) return sample(survey.soreang.cover, i - 734, d);
    return sample(survey.ciwidey.cover, i - 826, d);
  }
  if (route === "high") return sample(survey.batu.cover, i, d);
  if (route === "coast") return sample(survey.coast.cover, i - 164, d);
  if (route === "pakis") return sample(survey.pakis.cover, i - 16, d);
  return sample(survey.malang.cover, i, d);
}

export function farmland(s: Segment, d: number) {
  const use = coverAt(s, d);
  if (s.route === "high" && s.i > 610 && s.i < 742 && d > 0) return true; // overlook
  if (use === 2 || use === 3) return false;
  if (s.route === "high")
    return use === 4 || use === 1 || (s.i > 155 && s.i < 1190 && s.i % 149 < 102);
  if (s.route === "pakis") return s.i > 22 && s.i < 341;
  return s.route === "main" && ((s.i > 540 && s.i < 970) || (s.i < 210 && use === 1));
}

// The DEM stores relative heights across the route at 50 m intervals.
// The existing road grade and flat shoulder remain authoritative.
export function riseAt(s: Segment, d: number) {
  const { route, i } = s;
  const rows =
    route === "high"
      ? survey.batu.relief
      : route === "pakis"
        ? survey.pakis.relief
        : survey.coast.relief;
  const u = clamp((i - (route === "high" ? 0 : route === "pakis" ? 16 : 164)) / 4, rows.length - 1);
  const v = clamp(8 + d / 50, 16);
  const col = Math.floor(v);
  const height = (row: number[]) => lerp(row[col]!, row[Math.min(16, col + 1)]!, v - col);
  return lerp(height(rows[Math.floor(u)]!), height(rows[Math.ceil(u)]!), u % 1);
}

export function seaDistance(i: number) {
  const rows = survey.coast.shore;
  const k = clamp((i - 164) / 4, rows.length - 1);
  return lerp(rows[Math.floor(k)]!, rows[Math.ceil(k)]!, k % 1);
}
export const shoreLine = segments
  .filter((s) => s.route === "coast" && s.i >= 165 && s.i < 1390 && s.i % 2 === 1)
  .map((s) => pointAt(s, seaDistance(s.i)));
export const islands = (survey.coast.islets as [number, number, number[][]][]).map(
  ([id, i, shape]) => {
    const s = segments.find((s) => s.route === "coast" && s.i === i)!;
    const distance = seaDistance(i) + (id === 932744422 ? 78 : 112);
    const [x, , z] = pointAt(s, distance);
    return { id, shape, distance, x, z, s };
  },
);
export const mosque = survey.malang.mosque;
