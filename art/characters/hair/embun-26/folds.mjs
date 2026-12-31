// Rear scalp chart. Distances in the flattened polar coordinate system.
// Each cubic is shared by the Blender edge constraints and the paint pass.
// [x0,y0,x1,y1,x2,y2,x3,y3], sections, signed bank width, rise, shade
const designs = [
  [[-14, 42, -16, 60, -14, 81, -4, 97], 12, 1.33, 0.05, 0.34],
  [[4, 21, 24, 30, 11, 80, -4, 97], 14, -1.78, 0.068, 0.375],
  [[-33, 59, -33, 79, -10, 100, 15, 108], 15, 3.98, 0.116, 0.56],
  [[26, 69, 19.7, 83, 9, 97, 2.3, 100.2], 9, -3.08, 0.084, 0.49],
  [[-1.9, 102.5, -9, 106, -19, 108, -28, 104.1], 6, -1.57, 0.045, 0.4],
  [[26, 69, 23.9, 74, 29.4, 81, 26, 87], 5, 1.7, 0.051, 0.434],
  [[-41, 71, -46, 87, -39, 104, -17, 112], 10, 2.16, 0.077, 0.44],
  [[-58, 45, -61, 76, -54, 96, -35, 108], 11, 2.12, 0.072, 0.35],
  [[-68, 48, -74, 65, -69, 83, -56, 97], 9, 1.96, 0.069, 0.36],
  [[46, 55, 60, 76, 44, 103, 16, 111], 14, -5.55, 0.121, 0.6],
  [[30, 85, 30, 93, 25, 99, 17, 104], 6, -1.52, 0.065, 0.33],
  [[64, 51, 70, 75, 56, 92, 40, 105], 9, -2.08, 0.075, 0.39],
  [[71, 36, 77, 50, 74, 64, 72, 74], 7, -1.79, 0.059, 0.32],
  [[-47, 76, -49, 85, -46, 94, -40, 99], 5, 1.41, 0.052, 0.33],
];
function evalArc([x, y, x1, y1, x2, y2, x3, y3], t) {
  const s = 1 - t;
  const base = (a, b, c, d) =>
    s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
  const dir = (a, b, c, d) => s * s * (b - a) + 2 * s * t * (c - b) + t * t * (d - c);
  const dx = dir(x, x1, x2, x3),
    dy = dir(y, y1, y2, y3),
    len = Math.hypot(dx, dy);
  return [base(x, x1, x2, x3), base(y, y1, y2, y3), dy / len, -dx / len];
}
// The narrow fork lands on the upper bank. Join both branches to the
// same Y vertex. The second sweep resumes on the opposite side of the lip.
for (const [f, station, bank] of [
  [0, 11, true],
  [1, 11, true],
  [3, 12, true],
  [4, 12, false],
]) {
  const [curve, count, width] = designs[2];
  const t = station / count,
    [x, y, s, c] = evalArc(curve, t);
  const d = bank ? width * Math.sin(t * Math.PI) ** 0.77 : 0;
  designs[f][0].splice(f === 4 ? 0 : 6, 2, x + d * s, y + d * c);
}
export const folds = designs.map(([arc, N, w, depth, shade]) => {
  function sample(t) {
    const [x, y, s, c] = evalArc(arc, t);
    const taper = Math.sin(Math.PI * t) ** 0.77;
    return { x, y, dx: w * s * taper, dy: w * c * taper, taper };
  }
  return {
    rail: Array.from({ length: N + 1 }, (_, i) => sample(i / N)),
    sample,
    depth,
    shade,
  };
});
export function paintRear(art, path) {
  art.push('<g transform="rotate(180)">');
  for (const { sample, shade } of folds) {
    const ribbon = (a, b, c, alpha) => {
      const p = [],
        q = [];
      for (let i = 0; i <= 36; i++) {
        const { x, y, dx, dy } = sample(i / 36);
        const xy = (k) => (x + k * dx).toFixed(2) + " " + (y + k * dy).toFixed(2);
        p.push(xy(a));
        q.push(xy(b));
      }
      path("M" + p.concat(q.reverse()).join("L") + "Z", c, alpha);
    };
    ribbon(-1.24, 1.06, "#615b62", shade * 0.24);
    ribbon(-0.32, 0.76, "#4b454d", shade * 0.65);
    ribbon(0.94, 1.68, "#fff9fc", 0.045);
  }
  art.push("</g>");
}
