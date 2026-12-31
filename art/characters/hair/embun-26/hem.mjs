import { roots, mix } from "./form.mjs";
import { counts, ends, lengthSteps } from "./comb.mjs";
// Position of the silver tips on the six lower locks. Edge samples of
// adjacent locks share exactly the same polar coordinate in the atlas.
const stops = {
  13: [114, 119.4, 124.8, 124, 121.5],
  14: [121.5, 121.9, 124.3, 128.5, 124.9, 118.9],
  15: [118.9, 120.8, 124.1, 129.5, 119.8],
  16: [119.8, 123.5, 127.6, 123.9, 121.4, 120.3],
  17: [120.3, 126.2, 123.1, 119.8, 116.9],
  18: [116.9, 122.6, 119.9, 118.4, 114],
};
export const hem = Object.entries(stops).flatMap(([k, values]) => {
  k = +k;
  if (values.length !== counts[k] + 1) throw Error("Missing hem stop " + k);
  return values
    .slice(k === 13 ? 0 : 1)
    .map((l, i) => [mix(roots[k][0], roots[k + 1][0], (i + (k === 13 ? 0 : 1)) / counts[k]), l]);
});
export function fall(k, u, t) {
  const r = stops[k];
  if (!r || t >= 1) return t;
  const l = mix(roots[k][1], roots[k + 1][1], u);
  const at = (r[Math.round(u * counts[k])] - l) / (ends[k] - l);
  const j = t * lengthSteps[k];
  if (j <= 2) return (at * j) / 2;
  if (j <= 3) return at + 0.045;
  return mix(at + 0.045, 1, (j - 3) / (lengthSteps[k] - 3));
}
