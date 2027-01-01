/** Shape of the landslide. l: metres from the centre line towards the hill, v: along the road. */
export const FROM = -4.6;
export const TO = 25;
export const HALF = 14;
const ease = (a: number, b: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (x: number, y: number, s: number) =>
  Math.abs(Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453) % 1;
/** Smooth value noise, 0 to 1. */
export function slideNoise(x: number, y: number, s: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = ease(0, 1, x - i),
    w = ease(0, 1, y - j);
  const row = (n: number) => hash(i, n, s) * (1 - u) + hash(i + 1, n, s) * u;
  return row(j) * (1 - w) + row(j + 1) * w;
}
/** Metres of soil above the old ground. Negative outside, so the edge stays ragged. */
export function slideDepth(l: number, v: number, seed: number) {
  // A fan on the road, a narrow chute up the hillside, closed at the head.
  const half =
    (l < 6 ? 9.8 : l < 13 ? 9.8 - (l - 6) * 0.58 : 5.7 - (l - 13) * 0.13) +
    2.6 * (slideNoise(l * 0.45, v > 0 ? 3 : 9, seed) - 0.5);
  const across = Math.abs(v) / half;
  const toe = 1 + 1.5 * slideNoise(v * 0.42, 1, seed) + 2.3 * (v / 9.8) ** 2;
  const body = ease(toe - 0.3, toe + 5.2, l) * (1 - 0.86 * ease(6.5, 13.5, l));
  const inside = (1 - ease(0.45, 1, across)) * (1 - ease(TO - 4, TO - 0.5, l));
  const lumps =
    0.62 +
    0.5 * slideNoise(l * 0.62, v * 0.62, seed + 1) +
    0.24 * slideNoise(l * 1.7, v * 1.7, seed + 2);
  // Soil pushed aside leaves low ridges along the chute.
  const ridge =
    (1 - ease(TO - 4, TO - 0.5, l)) *
    0.34 *
    ease(10, 15, l) *
    ease(0.4, 0.68, across) *
    (1 - ease(0.72, 1, across));
  const edge = Math.max(ease(0.82, 1.08, across), 1 - ease(toe - 0.7, toe + 0.2, l));
  return (
    2.05 * body * inside * lumps + ridge * lumps + 0.07 - 0.42 * edge - 0.4 * ease(TO - 3, TO, l)
  );
}
