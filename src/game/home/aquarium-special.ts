import type { AssetPart } from "@/game/assets/parts";
import { part } from "./decor-part";
import { circle, cyl, front, glow, orb, rod, shape, sides, type Point } from "./lamp-details";

const pearl = "#f3f6f3",
  silver = "#b9cbd6",
  slate = "#536881",
  water = "#77d7eb";
const ice = new Set(["esbekul", "esbekum", "esbekus"]);
const timber = new Set(["pohontuaxl", "pohontual", "pohontuam", "pohontuas"]);
const pavilion = new Set(["lauthanoktinggi", "lauthanokbesar", "lauthanokkecil"]);

// Fractions of the outer dimensions. Keep swimmers in front of scenery and
// inside the narrowest section of the bowl for the full vertical excursion.
export function specialSwimBounds(id: string) {
  if (ice.has(id)) return { bottom: 0.15, top: 0.83, width: 0.71, depth: 0.66 };
  if (timber.has(id)) return { bottom: 0.32, top: 0.89, width: 0.83, depth: 0.76 };
  if (pavilion.has(id)) return { bottom: 0.31, top: 0.72, width: 0.72, depth: 0.36 };
  switch (id) {
    case "ufopersegi":
      return { bottom: 0.34, top: 0.88, width: 0.81, depth: 0.5 };
    case "ufobiru":
      return { bottom: 0.54, top: 0.78, width: 0.4, depth: 0.28 };
    case "lautvalentine":
      return { bottom: 0.35, top: 0.87, width: 0.83, depth: 0.39 };
    case "lautraksasa":
      return { bottom: 0.27, top: 0.89, width: 0.84, depth: 0.3 };
    case "lautbulat":
      return { bottom: 0.24, top: 0.88, width: 0.74, depth: 0.32 };
    case "lautbesar":
    case "lautkecil":
      return { bottom: 0.33, top: 0.87, width: 0.83, depth: 0.35 };
    default:
      return undefined;
  }
}

// Profiles run from the underside to the lid. Only the water volume is
// transparent, to keep front and back panes from fighting for draw order.
function tiers(w: number, d: number, h: number, round = false) {
  return (lo: number, hi: number, size: number, color: string) =>
    shape(
      [0, ((lo + hi) * h) / 2, 0],
      [w * size, (hi - lo) * h, d * size],
      color,
      round ? "cylinder" : "box",
    );
}
function tank(
  w: number,
  d: number,
  h: number,
  bottom: number,
  top: number,
  size: number,
  color = water,
  round = false,
) {
  return part(
    [0, ((top + bottom) * h) / 2, 0],
    [w * size, (top - bottom) * h, d * size],
    color,
    "window",
    round ? "cylinder" : "box",
  );
}

function glacier(w: number, d: number, h: number) {
  const slab = tiers(w, d, h);
  const parts = [
    slab(0, 0.065, 0.93, "#69badf"),
    slab(0.065, 0.097, 0.95, "#b3f2fb"),
    part([0, h * 0.505, 0], [w * 0.88, h * 0.82, d * 0.88], "#47d5e7", "window", "bevel"),
    part([0, h * 0.925, 0], [w * 0.96, h * 0.085, d * 0.96], "#b3f2fb", "paint", "bevel"),
    part([0, h * 0.967, 0], [w * 0.97, h * 0.066, d * 0.97], "#f8ffff", "paint", "bevel"),
  ];
  const chips = Math.ceil((w / d) * 3);
  for (const sign of sides) {
    for (let i = 0; i <= chips; i++) {
      const x = ((0.8 * i) / chips - 0.4) * w,
        z = sign * d * 0.432;
      const tip = i % 2 === 0 ? 0.8 : 0.87;
      parts.push(rod([x, h * 0.94, z], [x + d * 0.017, h * tip, z], d * 0.115, "#eaffff", "cone"));
    }
    for (const side of sides) {
      const x = sign * w * 0.412,
        z = side * d * 0.411;
      parts.push(
        rod([x, 0.058 * h, z], [x - sign * d * 0.036, h * 0.365, z], d * 0.145, "#80dff8", "cone"),
        rod(
          [x - sign * d * 0.09, h * 0.052, z],
          [x - sign * d * 0.151, h * 0.207, z + side * d * 0.028],
          d * 0.11,
          "#a9f8ff",
          "cone",
        ),
        rod(
          [x, h * 0.053, z - side * d * 0.083],
          [x, h * 0.262, z - side * d * 0.163],
          d * 0.114,
          "#54b8ea",
          "cone",
        ),
        rod([x, 0.924 * h, z], [x, 0.674 * h, z], d * 0.152, "#dbfcff", "cone"),
      );
    }
    parts.push(
      orb(sign * w * 0.247, h * 0.95, sign * d * 0.374, d * 0.364, "#e6fcff", h * 0.088, d * 0.228),
    );
    parts.push(
      rod(
        [sign * w * 0.43, h * 0.934, 0],
        [sign * w * 0.436, h * 0.762, d * 0.028],
        d * 0.115,
        "#f4ffff",
        "cone",
      ),
    );
  }
  return parts;
}

function woodCabinet(w: number, d: number, h: number) {
  const dark = "#61382d",
    cherry = "#985636",
    maple = "#cf8853",
    slab = tiers(w, d, h);
  const parts = [
    slab(0, 0.038, 0.97, dark),
    slab(0.038, 0.212, 0.94, cherry),
    slab(0.212, 0.24, 1, maple),
    slab(0.24, 0.259, 0.987, dark),
    slab(0.259, 0.273, 0.931, "#eed6aa"),
    tank(w, d, h, 0.273, 0.926, 0.9, "#a6e2ef"),
    slab(0.926, 0.946, 0.977, dark),
    slab(0.946, 0.982, 1, cherry),
    slab(0.982, 0.996, 0.96, maple),
    slab(0.996, 1, 0.882, cherry),
  ];
  const t = Math.min(w, d, h) * 0.029;
  for (const x of sides)
    for (const z of sides) {
      parts.push(
        shape([x * w * 0.452, h * 0.594, z * d * 0.452], [t * 1.64, h * 0.68, t * 1.64], cherry),
      );
    }
  for (const cross of [false, true]) {
    const edge = cross ? d : w,
      depth = cross ? w : d;
    for (const side of sides) {
      const strip = (x: number, y: number, z: number, width: number, height: number, c: string) =>
        part(
          cross ? [z * side, y, x] : [x, y, z * side],
          cross ? [t * 0.42, height, width] : [width, height, t * 0.42],
          c,
          "wood",
          "box",
        );
      parts.push(
        strip(0, h * 0.123, depth * 0.473, edge * 0.852, h * 0.123, dark),
        strip(0, h * 0.123, depth * 0.477, edge * 0.811, h * 0.088, "#b06a43"),
      );
      for (const s of sides) {
        for (const step of [0, 1, 2]) {
          const pitch = t * 1.59,
            reach = (3 - step) * pitch;
          for (const up of sides) {
            const y = (up > 0 ? 0.259 : 0.926) * h - up * 0.31 * t;
            const inset = step * pitch,
              z = depth * 0.462;
            parts.push(
              strip(
                s * (edge * 0.45 - reach + pitch * 0.5),
                y + up * (inset + pitch),
                z,
                pitch + t * 0.62,
                t * 0.62,
                maple,
              ),
              strip(
                s * (edge * 0.45 - reach),
                y + up * (inset + pitch * 0.5),
                z,
                0.62 * t,
                pitch - 0.62 * t,
                maple,
              ),
            );
          }
        }
      }
      for (const offset of [-0.3, 0, 0.3]) {
        if (!cross)
          parts.push(
            glow(cyl(w * offset, 0.274 * h, side * d * 0.315, t * 2.6, 0.005 * h, silver)),
          );
      }
    }
  }
  return parts;
}

// Low relief for the foreground, taller sea fans and stone spires at the back.
function fan(x: number, y: number, z: number, size: number, color: string) {
  const branch = (px: number, py: number, qx: number, qy: number) =>
    rod(
      [x + size * px, y + size * py, z],
      [x + size * qx, y + size * qy, z],
      size * 0.092,
      color,
      "cone",
    );
  const parts = [branch(0, 0, 0, 0.96)];
  for (const s of sides) {
    const tip = s > 0 ? 0.88 : 0.73;
    parts.push(
      branch(0, 0.14, 0.245 * s, 0.44),
      branch(0.245 * s, 0.398, 0.216 * s, tip),
      branch(0.241 * s, 0.47, 0.406 * s, 0.59),
      branch(0.404 * s, 0.56, 0.414 * s, 0.76),
      branch(0, 0.62, 0.117 * s, 0.808),
    );
  }
  return parts;
}
function leaves(x: number, y: number, z: number, size: number) {
  return [-1, 0, 1].map((s) =>
    rod(
      [x, y, z],
      [x + size * s * 0.28, y + size * (1 - 0.24 * Math.abs(s)), z + size * 0.08],
      size * 0.178,
      s === 0 ? "#90c951" : "#4bab7c",
      "cone",
    ),
  );
}
function starfish(x: number, y: number, z: number, r: number) {
  return circle(5).map((a) =>
    rod(
      [x, y, z],
      [x + Math.sin(a) * r, y + r * 0.035, z + Math.cos(a) * r],
      r * 0.61,
      "#ff8177",
      "cone",
    ),
  );
}
function rocks(x: number, y: number, z: number, size: number) {
  return [
    shape([x, y + size * 0.19, z], [size * 0.66, size * 0.45, size * 0.45], "#8695a8", "cone", {
      rz: -0.16,
    }),
    shape(
      [x - size * 0.21, y + size * 0.14, z + size * 0.09],
      [size * 0.48, size * 0.31, size * 0.43],
      "#b1bdc7",
      "cone",
      { rz: 0.29 },
    ),
    orb(x + size * 0.23, y + size * 0.067, z + size * 0.18, size * 0.32, "#d3d8d3", size * 0.18),
  ];
}

function flyingSaucer(w: number, d: number, h: number) {
  const disc = tiers(w, d, h, true);
  const blue = "#2e5ec6",
    trim = "#4b90ef",
    aqua = "#56ddfa",
    y = h * 0.41;
  const parts = [
    disc(0, 0.04, 0.59, slate),
    shape([0, h * 0.098, 0], [w * 0.68, h * 0.116, d * 0.68], blue, "taper", { rx: Math.PI }),
    glow(disc(0.156, 0.183, 0.48, aqua), "#94fcff"),
    disc(0.183, 0.232, 0.42, slate),
    shape([0, h * 0.277, 0], [w * 0.975, h * 0.09, d * 0.975], trim, "taper"),
    disc(0.322, 0.348, 1, pearl),
    glow(disc(0.348, 0.368, 0.99, aqua), "#89fdff"),
    disc(0.368, 0.405, 0.91, blue),
    disc(0.405, 0.41, 0.74, "#9ff2eb"),
    part([0, y, 0], [w * 0.747, h * 1.12, d * 0.747], water, "window", "dome"),
    disc(0.948, 0.972, 0.22, blue),
    disc(0.972, 0.99, 0.168, pearl),
    glow(disc(0.99, 1, 0.11, aqua), "#aeffff"),
    ...rocks(w * 0.153, y, -d * 0.123, d * 0.193),
    ...fan(-w * 0.136, y, -d * 0.167, d * 0.219, "#f383ab"),
    ...leaves(w * 0.026, y, -d * 0.22, d * 0.154),
    ...starfish(w * 0.066, y + 0.012, d * 0.228, d * 0.062),
  ];
  for (const a of circle(8)) {
    const x = Math.sin(a) * w,
      z = Math.cos(a) * d;
    parts.push(
      rod(
        [x * 0.32, h * 0.028, z * 0.32],
        [x * 0.215, h * 0.175, z * 0.215],
        w * 0.036,
        trim,
        "box",
      ),
      shape([x * 0.435, h * 0.387, z * 0.435], [w * 0.076, h * 0.043, d * 0.065], pearl, "box", {
        ry: a,
      }),
      glow(
        shape([x * 0.45, h * 0.411, z * 0.45], [w * 0.044, h * 0.011, d * 0.024], aqua, "box", {
          ry: a,
        }),
        "#abffff",
      ),
    );
  }
  return parts;
}
function lunarCube(w: number, d: number, h: number) {
  const slab = tiers(w, d, h),
    y = h * 0.112,
    x = w * 0.18,
    z = -d * 0.126,
    radius = 0.187 * w;
  const parts = [
    slab(0, 0.057, 0.964, pearl),
    slab(0.057, 0.074, 1, silver),
    glow(slab(0.074, 0.092, 0.987, "#95d8fd"), "#a6f6ff"),
    slab(0.092, 0.112, 0.913, "#f3c678"),
    tank(w, d, h, 0.112, 0.934, 0.927),
    slab(0.934, 0.954, 0.962, slate),
    glow(slab(0.954, 0.965, 1, "#95d8fd"), "#a6f6ff"),
    slab(0.965, 1, 0.99, pearl),
    ...leaves(-w * 0.359, y, -d * 0.268, d * 0.196),
    ...fan(-w * 0.25, y, -d * 0.28, d * 0.284, "#f3596a"),
    ...rocks(-w * 0.205, y, -d * 0.045, d * 0.264),
    ...starfish(w * 0.034, y + 0.024, d * 0.23, d * 0.082),
  ];
  // A tilted, half-buried miniature saucer with copper portholes.
  const tilt = -0.257,
    hub = y + radius * 0.39;
  const hull = (
    diameter: number,
    thickness: number,
    rise: number,
    color: string,
    sh: "taper" | "cylinder" | "dome",
  ) =>
    shape(
      [x - radius * rise * Math.sin(tilt), hub + radius * rise * Math.cos(tilt), z],
      [diameter * radius, thickness * radius, diameter * radius],
      color,
      sh,
      { rz: tilt },
    );
  parts.push(
    hull(1.85, 0.34, -0.18, "#915d51", "taper"),
    hull(2, 0.18, 0.045, "#e6a171", "cylinder"),
    hull(1.85, 0.151, 0.179, pearl, "cylinder"),
    hull(1.2, 0.86, 0.247, "#c1adef", "dome"),
  );
  for (const a of circle(10)) {
    const offset = radius * Math.sin(a);
    parts.push(
      glow(
        cyl(
          x + offset * Math.cos(tilt),
          hub + offset * Math.sin(tilt) + 0.035 * radius,
          z + radius * Math.cos(a),
          0.132 * radius,
          0.105 * radius,
          "#ffeed0",
        ),
      ),
    );
  }
  for (const s of [-2, -1, 0, 1, 2]) {
    parts.push(
      rod(
        [-w * 0.25, y, d * 0.204],
        [-w * 0.25 + w * 0.038 * s, y + h * 0.064, d * 0.129 + d * 0.013 * s * s],
        d * 0.036,
        s % 2 === 0 ? "#ffe6c7" : "#ffbaa9",
        "cone",
      ),
    );
  }
  return parts;
}

function valentine(w: number, d: number, h: number) {
  const slab = tiers(w, d, h),
    navy = "#302639",
    red = "#e6405c",
    y = h * 0.232;
  const parts = [
    slab(0, 0.028, 1, navy),
    slab(0.028, 0.044, 0.994, red),
    slab(0.044, 0.057, 0.993, pearl),
    slab(0.057, 0.189, 0.967, navy),
    slab(0.189, 0.201, 0.993, red),
    slab(0.201, 0.216, 1, navy),
    slab(0.216, 0.232, 0.924, "#a7be52"),
    tank(w, d, h, 0.232, 0.914, 0.936, "#91dae2"),
    slab(0.914, 0.93, 0.971, red),
    slab(0.93, 0.984, 1, navy),
    slab(0.984, 1, 0.954, "#514359"),
    ...fan(-w * 0.31, y, -d * 0.25, h * 0.325, "#ffaf62"),
    ...leaves(w * 0.316, y, -d * 0.25, h * 0.397),
    ...rocks(-w * 0.302, y, -d * 0.19, d * 0.211),
    ...rocks(w * 0.362, y, -d * 0.165, d * 0.164),
  ];
  const archZ = -d * 0.234,
    r = h * 0.202;
  for (const sign of sides) {
    // Mirror two rounded lobes into a continuous, open heart silhouette.
    parts.push(
      shape(
        [sign * r * 0.695, y + r * 1.62, archZ],
        [1.825 * r, 1.825 * r, 1.2 * r],
        "#ed477e",
        "arch",
        { rz: (-sign * Math.PI) / 4 },
      ),
      rod([sign * 0.13 * r, y + r * 2.184, archZ], [0, y + r * 2.073, archZ], r * 0.176, "#ed477e"),
      rod([sign * 1.27 * r, y + 1.08 * r, archZ], [0, y + 0.03 * r, archZ], r * 0.191, "#ed477e"),
      ...leaves(sign * w * 0.054, y, archZ, h * 0.11),
      cyl(sign * w * 0.309, y + 0.006, d * 0.184, d * 0.25, 0.012, "#c4d673", d * 0.118),
    );
  }
  const shades = ["#ff6472", "#ffe263", "#90e7a4", "#c797ff"];
  const step = w / 15,
    u = h * 0.039;
  for (let i = -6; i <= 6; i++) {
    const x = step * i,
      color = shades[(i + 6) % 4]!;
    for (const s of sides) {
      parts.push(
        shape(
          [x + s * 0.326 * u, h * 0.116, d * 0.488],
          [0.942 * u, 1.49 * u, 0.215 * u],
          color,
          "box",
          { rz: (-s * Math.PI) / 4 },
        ),
        shape(
          [x + s * 0.523 * u, h * 0.126, d * 0.488],
          [0.952 * u, 0.22 * u, 0.952 * u],
          color,
          "cylinder",
          front,
        ),
      );
    }
  }
  return parts;
}

function hanok(id: string, w: number, d: number, h: number) {
  const navy = "#2f3c54",
    roof = "#52657d",
    red = "#984231",
    teal = "#417672",
    stone = "#dcd6cd";
  const slab = tiers(w, d, h),
    y = 0.197 * h;
  const parts = [
    slab(0, 0.041, 0.928, stone),
    slab(0.041, 0.061, 0.887, "#98877d"),
    slab(0.061, 0.137, 0.845, teal),
    slab(0.137, 0.169, 0.903, red),
    slab(0.169, 0.182, 0.87, navy),
    slab(0.182, 0.197, 0.814, "#e9dbaf"),
    tank(w, d, h, 0.197, 0.756, 0.827, "#81d0de"),
    slab(0.756, 0.78, 0.854, red),
    slab(0.78, 0.796, 0.907, teal),
    slab(0.796, 0.813, 0.971, navy),
    ...leaves(-w * 0.289, y, -d * 0.272, h * 0.223),
    ...leaves(w * 0.285, y, -d * 0.277, h * 0.27),
    ...rocks(w * 0.136, y, -d * 0.292, d * 0.286),
  ];
  // Eaves with upward tips, tiled hips and a short ridge.
  for (let i = 0; i < 7; i++) {
    const x = 0.946 - i * 0.084,
      z = 0.966 - i * 0.131;
    parts.push(
      shape([0, h * (0.823 + i * 0.024), 0], [w * x, h * 0.025, d * z], i % 2 === 0 ? roof : navy),
    );
  }
  parts.push(shape([0, h * 0.985, 0], [w * 0.44, h * 0.03, d * 0.091], navy, "bevel"));
  for (const sign of sides) {
    for (const side of sides) {
      const x = sign * w * 0.413,
        z = side * d * 0.413;
      parts.push(
        shape([x, h * 0.465, z], [0.047 * d, h * 0.61, 0.047 * d], red),
        shape([x, h * 0.731, z], [0.07 * d, h * 0.049, 0.07 * d], "#b7875c"),
        shape([x, h * 0.217, z], [0.064 * d, h * 0.063, 0.064 * d], "#aa856a"),
        rod(
          [x, h * 0.809, z],
          [sign * 0.489 * w, h * 0.856, side * 0.479 * d],
          d * 0.026,
          navy,
          "box",
        ),
      );
    }
    for (const cross of [false, true]) {
      const n = cross ? 4 : 6;
      for (let i = 0; i <= n; i++) {
        const p = (i / n - 0.5) * 0.819;
        parts.push(
          shape(
            cross ? [sign * w * 0.422, h * 0.099, p * d] : [p * w, h * 0.099, sign * d * 0.422],
            [d * 0.031, h * 0.077, d * 0.031],
            red,
          ),
        );
      }
    }
    parts.push(
      cyl(w * 0.198 * sign, y + 0.008, d * 0.173, d * 0.163, 0.016, "#78b67d", d * 0.12),
      orb(w * 0.245 * sign, y + 0.014, d * 0.21, d * 0.055, "#ffe5eb", d * 0.04),
    );
  }
  if (id === "lauthanokbesar") {
    const x = -w * 0.143,
      z = -d * 0.293;
    parts.push(
      rod([x, y, z], [x + h * 0.042, y + h * 0.26, z], 0.054 * h, "#724633", "cone"),
      rod(
        [x + h * 0.029, y + h * 0.13, z],
        [x - h * 0.078, y + h * 0.21, z],
        0.043 * h,
        "#724633",
        "cone",
      ),
    );
    for (const s of [-1, 0, 1]) {
      parts.push(
        orb(
          x + s * h * 0.088,
          y + h * (s === 0 ? 0.28 : 0.21),
          z,
          h * 0.164,
          s === 0 ? "#ffb8ce" : "#eb7897",
          h * 0.11,
          h * 0.12,
        ),
      );
    }
  } else if (id === "lauthanoktinggi") {
    for (const s of sides) {
      parts.push(
        shape(
          [s * w * 0.085, y + h * 0.147, -d * 0.302],
          [w * 0.111, h * (s > 0 ? 0.314 : 0.393), d * 0.143],
          "#838d89",
          "bevel",
          { rz: s * 0.131 },
        ),
      );
    }
  } else {
    parts.push(...fan(-w * 0.136, y, -d * 0.301, d * 0.32, "#efa579"));
  }
  return parts;
}

function wreck(w: number, d: number, h: number, y: number) {
  const x = 0.177 * w,
    z = -0.286 * d,
    t = h * 0.162;
  const parts = [
    shape([x, y + t * 0.322, z], [w * 0.298, t * 0.724, d * 0.204], "#995f3d", "taper", {
      rz: -0.148,
    }),
    shape([x, y + t * 0.685, z], [w * 0.312, t * 0.142, d * 0.223], "#552e2a", "box", {
      rz: -0.148,
    }),
    rod([x, y + t * 0.414, z], [x + t * 0.44, y + t * 3.02, z], t * 0.085, "#785141"),
    rod([x - t * 0.563, y + t * 1.851, z], [x + t * 1.166, y + t * 1.667, z], t * 0.074, "#88543e"),
    shape([x + t * 0.777, y + t * 2.624, z], [t * 0.813, t * 0.428, t * 0.048], "#34374b", "box", {
      rz: -0.158,
    }),
    shape([x + t * 1.277, y + t * 2.703, z], [t * 0.285, t * 0.187, t * 0.048], "#34374b", "box", {
      rz: -0.158,
    }),
    ...rocks(w * 0.305, y, -d * 0.247, t * 0.864),
    ...leaves(w * 0.353, y, -d * 0.256, t * 1.471),
  ];
  for (let i = -3; i <= 3; i++) {
    const p: Point = [x + i * t * 0.394, y + t * (0.428 - 0.058 * i), z + t * 0.465];
    parts.push(
      shape(p, [t * 0.215, t * 0.09, t * 0.215], "#f4bc64", "cylinder", front),
      shape(
        [p[0], p[1], p[2] + t * 0.044],
        [t * 0.141, t * 0.04, t * 0.141],
        "#3f3e54",
        "cylinder",
        front,
      ),
    );
  }
  return parts;
}

function reef(id: string, w: number, d: number, h: number) {
  const round = id === "lautbulat",
    giant = id === "lautraksasa",
    cabinet = !round && !giant;
  const slab = tiers(w, d, h, round),
    base = cabinet ? 0.227 : 0.092,
    y = base * h;
  const parts = [
    slab(0, 0.028, 0.964, silver),
    slab(0.028, base - 0.032, cabinet ? 0.982 : 1, pearl),
    slab(base - 0.032, base - 0.022, 0.993, slate),
    slab(base - 0.022, base, 0.93, round ? "#9adbd9" : giant ? "#ead8b2" : "#b6cd9e"),
    tank(w, d, h, base, 0.912, 0.945, water, round),
    slab(0.912, 0.925, 0.966, slate),
    slab(0.925, 0.985, 1, pearl),
    slab(0.985, 1, 0.964, silver),
    ...fan(
      -w * (round ? 0.11 : 0.274),
      y,
      -d * 0.28,
      d * (round ? 0.466 : 0.389),
      round ? "#e978bb" : "#f39166",
    ),
    ...rocks(-w * (round ? 0.133 : 0.28), y, -d * 0.271, d * 0.289),
    ...starfish(-w * 0.253, y + 0.012, d * 0.234, d * 0.067),
  ];
  for (const side of sides) {
    const x = w * (round ? 0.232 : 0.333) * side,
      z = d * (round ? 0.104 : 0.057);
    parts.push(
      ...leaves(x, y, z, d * 0.11),
      cyl(x, y + 0.008, z, d * 0.174, 0.018, "#dacfaf", d * 0.109),
      cyl(x + d * 0.064, y + 0.02, z + d * 0.044, d * 0.044, 0.033, "#e9b895", d * 0.048),
    );
  }
  if (cabinet) {
    const n = id === "lautbesar" ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const px = ((i + 0.5 - n / 2) * w * 0.933) / n;
      parts.push(
        shape([px, 0.112 * h, 0.493 * d], [(w * 0.896) / n, 0.121 * h, d * 0.008], silver),
        shape([px, 0.112 * h, 0.498 * d], [(w * 0.872) / n, 0.103 * h, d * 0.004], "#e4ebeb"),
      );
    }
  }
  if (giant) {
    parts.push(
      ...wreck(w, d, h, y),
      ...fan(-w * 0.178, y, -d * 0.284, d * 0.282, "#ab93d6"),
      ...leaves(-w * 0.356, y, -d * 0.266, d * 0.344),
    );
  } else {
    parts.push(
      ...leaves(w * (round ? 0.177 : 0.293), y, -d * 0.276, d * 0.314),
      ...rocks(w * (round ? 0.108 : 0.016), y, -d * 0.28, d * (round ? 0.19 : 0.296)),
    );
    if (id === "lautbesar") parts.push(...fan(w * 0.148, y, -d * 0.279, d * 0.281, "#d88ac2"));
  }
  for (const s of sides) {
    parts.push(
      cyl(w * 0.127 * s, y + 0.004, d * 0.143, d * 0.191, 0.008, "#e8e3c9", d * 0.087),
      orb(w * 0.158 * s, y + 0.014, d * 0.161, d * 0.053, "#f8d2bf", d * 0.026, d * 0.036),
    );
  }
  return parts;
}

export function specialTank(id: string, w: number, d: number, h: number): AssetPart[] {
  if (ice.has(id)) return glacier(w, d, h);
  if (timber.has(id)) return woodCabinet(w, d, h);
  if (pavilion.has(id)) return hanok(id, w, d, h);
  switch (id) {
    case "ufopersegi":
      return lunarCube(w, d, h);
    case "ufobiru":
      return flyingSaucer(w, d, h);
    case "lautvalentine":
      return valentine(w, d, h);
    case "lautraksasa":
    case "lautbulat":
    case "lautbesar":
    case "lautkecil":
      return reef(id, w, d, h);
    default:
      return [];
  }
}
