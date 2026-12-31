import { hem as stops } from "./hem.mjs";
import { paintRear } from "./folds.mjs";
import { chart, counts, stations, step, ends } from "./comb.mjs";
// Polar chart with a continuous crown. All paint is specified in this file.
import sharp from "sharp";
import { writeFileSync } from "node:fs";
import { roots } from "./form.mjs";
const X = (a) => 12 + (a + 95) * 2.77;
function polar(a, t) {
  const q = (a * Math.PI) / 180;
  return [Math.sin(q) * t, Math.cos(q) * t];
}
export const mainUV = (a, t) => {
  const [x, y] = polar(a, t);
  return [(512 + x * 3.15) / 1024, (397 + y * 2.42) / 1024];
};
export const liningUV = (a, t) => [X(a) / 1024, (803 + 48 * t) / 1024];
export const accentUV = (k, t, u) => [
  (13 + 494 * t + 508 * (k % 2)) / 1024,
  (870 + Math.floor(k / 2) * 54 + u * 33) / 1024,
];
function scale(stops, dir = "y") {
  return (
    '<linearGradient x1="0%" y1="0%" x2="' +
    (dir === "x" ? 100 : 0) +
    '%" y2="' +
    (dir === "y" ? 100 : 0) +
    '%">' +
    stops.map(([p, c]) => '<stop offset="' + p + '%" stop-color="#' + c + '"/>').join("") +
    "</linearGradient>"
  );
}
export async function makeAtlas() {
  const defs = [],
    art = [];
  function ink(key, stops, dir) {
    defs.push(scale(stops, dir).replace("Gradient ", 'Gradient id="' + key + '" '));
    return "url(#" + key + ")";
  }
  const path = (d, c, o = 1) =>
    art.push('<path d="' + d + '" fill="' + c + '" opacity="' + o + '"/>');
  const dark = "#595459",
    lead = "#524f54",
    light = "#fff";
  const tones = [
    [0, "e2e0e1"],
    [23, "dddbdb"],
    [36, "c9c7c7"],
    [48, "aba8a8"],
    [59, "9f9c9c"],
    [75, "999696"],
    [100, "8a8687"],
  ];
  defs.push(
    '<radialGradient id="silver">' +
      tones.map(([p, c]) => '<stop offset="' + p + '%" stop-color="#' + c + '"/>').join("") +
      "</radialGradient>",
  );
  art.push('<g transform="translate(512 397) scale(3.15 2.42)">');
  path("M-162 -162H162V162H-162Z", "url(#silver)");
  // Write curved contours in the same polar chart used by the crown.
  // Straight triangular wedges look jagged where the surface turns quickly.
  function ribbon(points, color = lead, opacity = 0.32) {
    const pt = ([a, t]) =>
      polar(a, t)
        .map((n) => n.toFixed(2))
        .join(" ");
    const halfway = (p, q) => [0.5 * (p[0] + q[0]), 0.5 * (p[1] + q[1])];
    let d = "M" + pt(points[0]);
    for (let i = 1; i < points.length - 1; i++) {
      d += "Q" + pt(points[i]) + " " + pt(halfway(points[i], points[i + 1]));
    }
    path(d + "L" + pt(points.at(-1)) + "Z", color, opacity);
  }
  const point = (a, t) =>
    polar(a, t)
      .map((n) => n.toFixed(2))
      .join(" ");
  function blade(p, c = lead, o = 0.4) {
    o *= p[0][0] > 25 ? 0.32 : 0.58;
    const [start, outA, outB, tip, inA, inB] = p.map((v) => point(...v));
    path(
      "M" + start + "C" + outA + " " + outB + " " + tip + "C" + inA + " " + inB + " " + start + "Z",
      c,
      o,
    );
  }
  // Trace across the same irregular rows as the actual panel on the scalp.
  // Interpolate UVs along adjacent paths instead of projecting onto an image.
  const rails = counts.map((width, k) =>
    Array.from({ length: width + 1 }, (_, i) => {
      const u = i / width,
        N = stations(k, u);
      return Array.from({ length: N + 1 }, (_, j) => {
        const v = j === N ? 1 : step(k, u, j / N);
        return [v, ...polar(...chart(k, u, v))];
      });
    }),
  );
  const along = (k, u, t) => {
    if (t > 1) {
      const [a, l] = chart(k, u, 1);
      return point(a, l + (t - 1) * (ends[k] - l));
    }
    const trace = (row) => {
      const i = Math.max(
        1,
        row.findIndex(([q]) => q >= t),
      );
      const [s, x, y] = row[i - 1],
        [e, b, c] = row[i];
      return [x + ((b - x) * (t - s)) / (e - s), y + ((c - y) * (t - s)) / (e - s)];
    };
    const col = Math.max(0, Math.min(counts[k], u * counts[k])),
      i = Math.min(counts[k] - 1, Math.floor(col));
    const a = trace(rails[k][i]),
      b = trace(rails[k][i + 1]);
    return a.map((x, axis) => (x + (b[axis] - x) * (col - i)).toFixed(3)).join(" ");
  };
  // Keep the transverse light band broad. Give each valley one contour and
  // a diffuse penumbra using the same UV path. Both end in a tangent.
  const bands = { ambient: [], light: [], crease: [] };
  const curve = (pts) => {
    const coord = (p) => p.map((x) => x.toFixed(3)).join(" ");
    let d = "M" + coord(pts[0]);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[Math.max(0, i - 1)],
        b = pts[i],
        c = pts[i + 1],
        d2 = pts[Math.min(i + 2, pts.length - 1)];
      d +=
        "C" +
        coord(b.map((x, j) => x + (c[j] - a[j]) / 6)) +
        " " +
        coord(c.map((x, j) => x - (d2[j] - b[j]) / 6)) +
        " " +
        coord(c);
    }
    return d;
  };
  // The two sides follow slightly different paths. Keep the lifted ear
  // sweeps in the same light as their parent instead of outlining them.
  for (let k = 0; k < counts.length; k++) {
    const left = k < 6 || k >= 16,
      rear = k >= 14 && k <= 18,
      lifted = [0, 1, 20].includes(k),
      fringe = k >= 3 && k <= 8;
    const strength = [
      0.9, 0.84, 0.94, 0.88, 0.96, 0.85, 0.62, 0.96, 0.65, 0.84, 0.63, 0.92, 0.74, 0.7, 0.17, 0.24,
      0.21, 0.18, 0.27, 0.75, 0.78,
    ][k];
    const n = (u, t) =>
      along(k, left ? 1 - u : u, t)
        .split(" ")
        .map(Number);
    function sweep(layer, start, end, center, breadth, pigment, opacity, bias = 0) {
      const side = (s, hand) => {
        const radius =
          Math.pow(Math.max(0, Math.sin(s * Math.PI)), 0.94) * (1 + bias * (2 * s - 1));
        const u = center(s) + hand * radius * breadth;
        return n(Math.max(0, Math.min(1, u)), start + (end - start) * s);
      };
      const steps = [0, 0.17, 0.35, 0.52, 0.7, 0.87, 1];
      const l = steps.map((s) => side(s, -1)),
        r = steps
          .slice()
          .reverse()
          .map((s) => side(s, 1));
      const d = curve(l) + curve(r).replace(/^M[^C]+/, "") + "Z";
      bands[layer].push([d, pigment, opacity * strength]);
    }
    const end = [
      1.75, 1.84, 1.74, 1.64, 1.62, 1.7, 1.7, 1.67, 1.64, 1.86, 1.64, 1.7, 1.5, 1.35, 0.83, 0.75,
      0.72, 0.7, 0.8, 1.12, 1.73,
    ][k];
    sweep("ambient", 0.07, Math.min(end, 1.38), (s) => 0.43 + 0.12 * s, 0.39, light, 0.054);
    if (rear) continue;
    const floor = [
      0.64, 0.76, 0.46, 0.86, 0.44, 0.77, 0.9, 0.42, 0.78, 0.32, 0.62, 0.49, 0.61, 0.72, 0, 0, 0, 0,
      0, 0.7, 0.7,
    ][k];
    const lift = (s) => 0.954 - 0.101 * s - 0.032 * Math.sin(s * Math.PI);
    // Each dark stroke thins before the free tip. Vary which edge recedes.
    const flank = (s) => 0.007 + 0.06 * Math.sin(Math.PI * s) + 0.004 * s * s;
    const edge = [0, 2, 5, 7, 9, 12, 19].includes(k) ? flank : lift;
    const weight = lifted ? 0.93 : 1;
    sweep("ambient", floor - 0.18, end + 0.12, edge, 0.186, dark, 0.072 * weight);
    if (lifted) sweep("crease", 0.82, 1.91, (s) => 0.94 - 0.1 * s, 0.101, lead, 0.301, 0.24);
    if (![0, 2, 9, 10, 11, 20].includes(k))
      sweep("crease", floor - 0.077, end + 0.18, edge, 0.081, lead, 0.322 * weight, 0.25);
    if ([3, 4, 8, 10, 13].includes(k)) {
      const other = edge === flank ? lift : flank;
      sweep("ambient", 0.72, end + 0.21, other, 0.22, dark, 0.097);
      sweep("crease", 0.92, end + 0.09, other, 0.077, lead, 0.222, 0.31);
    }
    // Sparse broken satin highlights near the turn of the silver.
    const v = [
      0.79, 0.93, 0.974, 1.062, 1.12, 1.143, 1.25, 1.112, 0.985, 0.917, 0.808, 0.765, 0.711, 0.688,
      0, 0, 0, 0, 0, 0.64, 0.68,
    ][k];
    if (![0, 4, 12, 19].includes(k)) {
      const arc = [
        0.014, 0.032, 0.12, 0.135, 0.145, 0.165, 0.094, 0.15, 0.125, 0.145, 0.165, 0.145, 0.04,
        0.083, 0, 0, 0, 0, 0, 0.1, 0.064,
      ][k];
      const shine = [
        [0.11, 0.018],
        [0.24, -0.012],
        [0.31, -0.064],
        [0.42, -0.012],
        [0.63, -0.039],
        [0.75, 0.009],
        [0.9, -0.033],
        [0.84, 0.052],
        [0.71, 0.032],
        [0.46, 0.081],
        [0.37, 0.045],
        [0.17, 0.06],
      ];
      const d =
        "M" +
        shine
          .map(([u, t]) =>
            n(u, v + (fringe ? t * 1.06 : t * 0.72) + 0.037 * (u - 0.5) * Math.sin(k * 3.1)).join(
              " ",
            ),
          )
          .join("L") +
        "Z";
      bands.light.push([d, light, arc * 0.73]);
    }
    // Draw the short cast shadow of a bent tip on the adjacent panel.
    if ([0, 2, 9, 10, 11].includes(k)) {
      const p0 = [0.54, 0.22, 0.47, 0, 0, 0, 0, 0, 0.24, 0.553, 0.31, 0.42][k];
      const d = k === 0 || k === 2 ? 1.65 : k === 10 ? 1.21 : 1.54;
      const path = (s) => 0.007 + 0.079 * Math.sin(s * Math.PI) + 0.16 * s ** 4;
      sweep("crease", p0, d, path, 0.107, lead, 0.376, 0.18);
      sweep("ambient", p0, d, (s) => path(s) + 0.05, 0.12, dark, 0.09);
    }
  }
  // Projected from the lower contours of our Embun 2.5 side curls into
  // the UV chart of the panels underneath. Close each crescent tangentially.
  // A sharp lip sits beside a low-opacity penumbra, never a full outline.
  for (const [d, alpha] of [
    [
      "M-82 -34 C-102 -18 -112 8 -94 21 Q-81 30 -65 26 C-89 25 -95 14 -98 -1 C-101 -9 -93 -24 -82 -34 Z",
      0.36,
    ],
    ["M-63 23 C-74 33 -64 43 -56 44 Q-50 45 -39 41 C-60 43 -70 35 -63 23 Z", 0.312],
    ["M-37 -41 Q-80 -28 -61 7 Q-66 -28 -37 -41 Z", 0.109],
    ["M84 2 Q96 4 111 -7 Q125 -13 123 -23 Q122 -16 108 -12 Q99 -6 84 2 Z", 0.245],
  ]) {
    bands.crease.push([d, lead, alpha * 0.465]);
    bands.ambient.push([d, dark, alpha * 0.42]);
  }
  for (const [name, softness] of [
    ["ambient", 2.06],
    ["crease", 0.44],
    ["light", 0.49],
  ]) {
    defs.push(
      '<filter id="' +
        name +
        '" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="' +
        softness +
        '"/></filter>',
    );
    art.push('<g filter="url(#' + name + ')">');
    for (const values of bands[name]) path(...values);
    art.push("</g>");
  }
  art.push('<g filter="url(#crease)">');
  // Open and close the shadow at the part with two tapered arcs.
  // Their control points are sampled on the same rail UVs as the crown.
  const xy = (k, u, t) => along(k, u, t).split(" ").map(Number);
  const pp = ([x, y]) => x.toFixed(3) + " " + y.toFixed(3);
  function junction(k, run, wide, power, turn) {
    const left = k <= 5 || k >= 16,
      u = left ? 1 : 0,
      sgn = left ? -1 : 1;
    const [x, y] = xy(k, u, 0);
    const P = (t, shift = 0, across = 0) => {
      let [a, b] = xy(k, u, t * run);
      return pp([a + across * sgn, b + shift]);
    };
    const a = pp([x, y + wide * 0.94]),
      b = pp([x, y - wide * 0.63]);
    const shape =
      "M" +
      a +
      "C" +
      P(0.034, 0.07 * wide) +
      " " +
      P(0.44, 0.06 * wide + turn) +
      " " +
      P(1, turn) +
      "C" +
      P(0.61, -wide * 0.34 + turn) +
      " " +
      P(0.16, -wide * 0.51) +
      " " +
      b +
      "Q" +
      P(0.02, 0, -0.54) +
      " " +
      a +
      "Z";
    path(shape, lead, power * 0.63);
  }
  const branches = [
    [20, 0.38, 2.4, 0.34, -1.4],
    [0, 0.72, 2.65, 0.41, 1.02],
    [1, 0.6, 3.85, 0.5, -1.3],
    [2, 0.84, 2.94, 0.49, -1.3],
    [3, 0.84, 2.32, 0.48, -1.4],
    [4, 0.91, 1.96, 0.55, -0.8],
    [7, 0.85, 2.28, 0.52, -0.4],
    [8, 0.39, 3.68, 0.48, -2.8],
    [9, 0.64, 4.6, 0.51, -1.9],
    [10, 0.384, 3.16, 0.44, -2.65],
    [11, 0.64, 2.67, 0.51, -3.1],
    [12, 0.31, 2.49, 0.27, -2.3],
    [13, 0.3, 3.43, 0.47, -4.3],
  ];
  for (const [k, run, width, alpha, turn] of branches) junction(k, run, width, alpha, turn);
  // The central seam leans slightly aft and vanishes as the last roots fan out.
  const row = [];
  for (let k = 6; k <= 14; k++) {
    const count = counts[k];
    for (let c = 0; c < count; c++) row.push(xy(k, c / count, 0));
  }
  const bank = (d) =>
    row.map(([x, y], j) =>
      pp([
        x +
          d *
            (0.045 +
              Math.sin((Math.PI * j) / (row.length - 1)) ** 0.53 *
                (0.74 + 0.41 * Math.cos(1.69 * j))),
        y,
      ]),
    );
  path("M" + bank(1).concat(bank(-1).reverse()).join("L") + "Z", lead, 0.169);

  // Soft fork at the last pair of roots.
  path(
    "M1.2 2 Q-2 -4 -14 -11 Q-6 -8 -2 -7 L-4 -12 Q3 -3 12 -16 Q6 -7 5 -5 L11 -7 Q2 -3 1.2 2Z",
    lead,
    0.182,
  );
  art.push("</g>");
  // Delicate warm streak on the turned lock at the left eyebrow.
  const auburn = ink("streak", [
    [0, "aca7a6"],
    [41, "989494"],
    [64, "795e5c"],
    [87, "684848"],
    [100, "513233"],
  ]);
  ribbon(
    [
      [-25.1, 77],
      [-24.1, 85],
      [-23.1, 89.5],
      [-21, 93],
      [-19, 92],
      [-18, 89],
      [-17, 83],
      [-16.2, 78],
      [-15.8, 124],
      [-25.2, 124],
    ],
    auburn,
    0.96,
  );
  art.push('<g filter="url(#crease)">');
  paintRear(art, (d, c, a) => path(d, c, a * 0.79));
  art.push("</g>");
  const chestnut = ink("cocoa", [
    [0, "784e44"],
    [38, "6e4640"],
    [67, "643d38"],
    [100, "593431"],
  ]);
  // Chestnut is recessed below continuous silver sweeps at the temple.
  // End each cubic on a point of contrast, so the grey locks turn into the
  // brown undercut in profile instead of creating a zigzag at ear height.
  const hemline = [[109, 148], ...stops, [241, 120], [248, 111], [250, 126], [256, 120]];
  const trace = hemline.map(([a, l]) => point(a, l)).join("L");
  let hem = "M" + trace;
  for (let a = 257; a >= 107; a -= 6) hem += "L" + point(a, 161);
  path(hem + "Z", chestnut);
  const lower = hemline
    .slice()
    .reverse()
    .map(([a, l]) => point(a, l + 1.42))
    .join("L");
  path("M" + trace + "L" + lower + "Z", "#46282a", 0.19);
  const upper = hemline
    .slice()
    .reverse()
    .map(([a, l]) => point(a, l - 4.16))
    .join("L");
  path("M" + trace + "L" + upper + "Z", "#64575b", 0.16);
  art.push('<g filter="url(#crease)">');
  // Continue the shadow through the lip of each exposed silver tip,
  // following the actual crease across the second ring on the lower lock.
  for (const [start, n, turn] of [
    [4, 3, -1],
    [9, 3, -1],
    [13, 2, 1],
    [18, 1, 1],
    [22, 1, 1],
  ]) {
    const b = stops[start + n],
      c = stops[start + n + 1];
    const [az, r] = b;
    const foot = point(az, r - 0.2),
      root = point(az + turn * 7, r - 18);
    const edge = turn > 0 ? c : stops[start + n - 1];
    path(
      "M" +
        foot +
        "Q" +
        point(az - turn * 0.44, r - 5) +
        " " +
        root +
        "Q" +
        point(az + turn * 3.52, r - 9) +
        " " +
        point(edge[0], edge[1] - 1.2) +
        "Z",
      lead,
      0.17,
    );
    path(
      "M" +
        foot +
        "Q" +
        point(az - turn * 1.6, r - 5) +
        " " +
        point(az - turn * 6, r - 13) +
        "L" +
        point(az - turn * 2.9, r - 4) +
        "Z",
      light,
      0.12,
    );
  }
  // The lower fold turns with its matching crease in each panel.
  for (const [az, r, apex, hand] of [
    [133, 121.5, 95, -1],
    [155, 118.9, 101, -1],
    [172, 119.6, 105, 1],
    [194, 119.9, 108, -1],
    [213, 116.9, 100, 1],
    [235, 114, 89, 1],
  ]) {
    const trail = az + hand * 6;
    const start = point(trail, apex),
      end = point(az, r + 2);
    path(
      "M" +
        start +
        "Q" +
        point(az - hand * 0.65, r - 9) +
        " " +
        end +
        "Q" +
        point(az - hand * 3.8, r - 8) +
        " " +
        start +
        "Z",
      lead,
      0.18,
    );
    path(
      "M" +
        point(az - hand * 5, r - 9) +
        "Q" +
        point(az - hand * 2, r + 1) +
        " " +
        point(az - hand * 5, r + 4) +
        "L" +
        point(az, r - 1) +
        "Z",
      lead,
      0.18,
    );
  }
  for (const [a, b, h, d] of [
    [151, 146, 130, 148],
    [167, 163, 124, 150],
    [189, 192, 126, 153],
    [204, 202, 127, 148],
    [223, 229, 119, 144],
  ]) {
    blade(
      [
        [a, h],
        [a + 4, h + 10],
        [b - 4, d - 6],
        [b, d],
        [b, d - 4],
        [a - 2, h + 7],
      ],
      "#2e171e",
      0.78,
    );
    blade(
      [
        [a - 6, h + 1],
        [a - 2, h + 6],
        [b - 8, d - 8],
        [b - 4, d - 1],
        [b - 3, d - 4],
        [a + 1, h + 8],
      ],
      "#c68974",
      0.39,
    );
  }

  art.push("</g></g>");
  const under = ink("return", [
    [0, "716b6d"],
    [26, "797477"],
    [74, "898689"],
    [100, "979496"],
  ]);
  path("M0 794H1024V856H0Z", under);
  // Darken the inside of the fringe where it curls away from the forehead.
  path("M93 819Q170 822 240 836L225 848Q164 831 93 819Z", "#503e40", 0.13);
  path("M90 849Q157 827 178 819Q125 849 90 849Z", "#b3acaa", 0.21);
  path("M395 818Q428 827 479 849Q407 831 395 818Z", "#635454", 0.105);
  // A narrow patch reserved for the turned return behind the part.
  const recess = ink("recess", [
    [0, "bab2b3"],
    [35, "ada8a8"],
    [67, "9b9698"],
    [98, "827d81"],
  ]);
  path("M246 798H304V825H246Z", recess);
  path("M251 822Q269 818 287 800Q267 814 251 813Z", lead, 0.27);
  path("M257 819Q282 810 289 799Q282 808 257 815Z", light, 0.1);
  path("M558 794H996V856H558Z", "#69403d", 0.94);
  for (const [k, colors] of [
    ["crest", ["d8d6d6", "d9d8d8", "bdbbbc", "9e9a9a", "949091"]],
    ["out", ["d0cdce", "cdc9ca", "c1bcbd", "b4afb0", "979496"]],
    ["frame", ["b3b1b1", "aaa8a9", "a7a4a5", "939092", "908c8e"]],
    ["wing", ["b5b3b3", "b9b7b7", "afaead", "a5a0a1", "949091"]],
    ["wisp", ["b4b0b0", "aba8a8", "9e9b9b", "959192", "848081"]],
    ["turn", ["b1acac", "a4a0a0", "9a9697", "918b8f", "786f77"]],
  ].entries()) {
    const [key, list] = colors;
    const pigment = ink(
      key,
      list.map((c, i) => [i * 25, c]),
      "x",
    );
    art.push(
      '<g transform="translate(' + 508 * (k % 2) + " " + (859 + Math.floor(k / 2) * 54) + ')">',
    );
    path("M0 0H510V54H0Z", pigment);
    path("M0 5 Q170 30 500 9L510 0H0Z", light, k >= 1 ? 0.035 : 0.066);
    path("M0 54V32Q140 54 266 28Q210 48 510 34V54Z", dark, k === 4 ? 0.1 : k === 5 ? 0.14 : 0.085);
    if (k === 1 || k === 3) {
      path("M8 11Q257 13 505 27Q346 6 228 7L8 7Z", lead, 0.127);
      path("M4 54L5 42Q188 43 237 36Q331 28 508 43L510 54Z", lead, 0.121);
      path("M13 30Q82 29 125 19L202 16Q123 27 13 30Z", light, 0.088);
    }
    art.push("</g>");
  }
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs>' +
    defs.join("") +
    '</defs><rect width="1024" height="1024" fill="#938c97"/>' +
    art.join("") +
    "</svg>";
  writeFileSync("Embun26.svg", svg);
  const png = await sharp(Buffer.from(svg), { density: 144 })
    .resize(1024)
    .removeAlpha()
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
  writeFileSync("Atlas.png", png);
  return png;
}
