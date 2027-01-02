import { cottonDye, shirtDrape, sleeveDye, rolledBand, shirtFinish } from "./arsa-tailoring";
import { MathUtils } from "three";
import {
  mix,
  panel,
  shell,
  sleeveGuide,
  tau,
  type ClothBuilder,
  type Point,
  type Section,
  type Style,
} from "./collection-pattern";

// Trace only the fabric in each view. The collar and sleeve marks sit at
// different heights on each sheet, so front and back use independent UVs.
type Pattern = { front: Point[]; back: Point[] };
function pattern(style: Style, female: boolean): Pattern | undefined {
  switch (style) {
    case "arsa":
    case "neutral":
      return undefined;
    case "basic-casual":
      return female
        ? {
            front: [
              [304, 263, 395],
              [331, 247, 410],
              [415, 262, 397],
              [471, 265, 393],
              [492, 261, 397],
            ],
            back: [
              [290, 726, 857],
              [340, 715, 870],
              [407, 728, 860],
              [486, 731, 857],
            ],
          }
        : {
            front: [
              [281, 255, 447],
              [341, 242, 459],
              [437, 251, 443],
              [536, 259, 441],
              [640, 246, 455],
            ],
            back: [
              [254, 708, 857],
              [310, 680, 880],
              [430, 693, 871],
              [540, 702, 856],
              [648, 674, 885],
            ],
          };
    case "toko-cung-starter":
      return female
        ? {
            front: [
              [287, 278, 389],
              [320, 255, 412],
              [370, 258, 406],
              [430, 259, 396],
              [482, 263, 394],
            ],
            back: [
              [272, 751, 843],
              [307, 714, 877],
              [401, 724, 864],
              [482, 734, 859],
            ],
          }
        : {
            front: [
              [254, 291, 426],
              [311, 263, 454],
              [402, 263, 448],
              [521, 265, 447],
              [642, 242, 455],
            ],
            back: [
              [236, 738, 818],
              [276, 674, 888],
              [435, 691, 867],
              [519, 700, 856],
              [639, 676, 885],
            ],
          };
    case "mampang-65":
      return female
        ? {
            front: [
              [291, 287, 376],
              [314, 245, 418],
              [394, 254, 405],
              [477, 243, 418],
              [524, 248, 412],
            ],
            back: [
              [276, 747, 844],
              [305, 706, 884],
              [412, 719, 871],
              [485, 711, 886],
              [528, 713, 874],
            ],
          }
        : {
            front: [
              [251, 290, 416],
              [285, 246, 465],
              [410, 257, 455],
              [509, 249, 452],
              [559, 235, 458],
              [622, 240, 455],
            ],
            back: [
              [233, 748, 818],
              [278, 667, 894],
              [445, 692, 878],
              [565, 672, 889],
              [621, 681, 884],
            ],
          };
    case "midnight-comet":
      return female
        ? {
            front: [
              [287, 256, 399],
              [338, 245, 412],
              [437, 251, 405],
              [539, 224, 427],
              [582, 227, 422],
            ],
            back: [
              [268, 718, 881],
              [308, 709, 882],
              [395, 724, 873],
              [474, 726, 874],
              [561, 710, 888],
              [608, 709, 885],
            ],
          }
        : {
            front: [
              [245, 268, 443],
              [299, 252, 452],
              [433, 264, 447],
              [500, 246, 450],
              [581, 232, 461],
              [637, 241, 451],
            ],
            back: [
              [221, 704, 858],
              [273, 686, 878],
              [348, 688, 878],
              [477, 685, 883],
              [580, 671, 893],
              [649, 683, 880],
            ],
          };
    case "bromo-sunrise":
      return female
        ? {
            front: [
              [270, 289, 365],
              [314, 243, 414],
              [395, 247, 403],
              [465, 242, 411],
              [526, 242, 408],
            ],
            back: [
              [271, 756, 837],
              [307, 710, 878],
              [418, 726, 865],
              [525, 731, 865],
            ],
          }
        : {
            front: [
              [224, 310, 392],
              [277, 245, 459],
              [383, 267, 428],
              [450, 268, 430],
              [515, 249, 456],
              [569, 242, 454],
            ],
            back: [
              [220, 752, 820],
              [278, 671, 891],
              [382, 688, 879],
              [502, 689, 884],
              [569, 682, 883],
            ],
          };
  }
}

export function drawTop(d: ClothBuilder, style: Style, female: boolean) {
  const print = pattern(style, female);
  const formal = style === "arsa";
  const neutral = "#737f93";
  const plain = style === "neutral";
  const crewNeck = plain || style === "basic-casual";
  const hoodie = style === "midnight-comet",
    varsity = style === "mampang-65",
    vest = style === "bromo-sunrise";
  const polo = style === "toko-cung-starter";
  const long = hoodie || varsity;
  const tucked = female && !long && !vest;
  // Extend tucked shirts past the lowest point of the curved skirt rim.
  const hem = formal
    ? 1.06
    : tucked
      ? 1.056
      : vest
        ? female
          ? 1.084
          : 1.038
        : long
          ? female
            ? 1.045
            : 0.983
          : style === "neutral"
            ? 0.924
            : 0.93;
  const guide = sleeveGuide(female);
  const radius = (female ? 0.09 : 0.094) + (hoodie ? 0.012 : varsity ? 0.006 : 0);
  const highSeam = radius - (varsity ? 0.007 : 0.011);
  const top = formal ? 1.617 : hoodie ? 1.641 : vest ? 1.626 : varsity || polo ? 1.617 : 1.601;
  // The shoulder is shared by a dropped sleeve and the body. Ease is greatest
  // across the ribs and gathered at the band, not a uniform scale of the rig.
  const ease = hoodie ? 0.021 : varsity ? 0.014 : vest ? 0.006 : 0;
  const shoulder = (female ? 0.235 : 0.25) + ease;
  const chest = (female ? 0.236 : formal ? 0.248 : 0.252) + ease;
  const front = female ? 0.016 : 0.009;
  const depth = (female ? 0.151 : 0.153) + ease;
  const back = (female ? (tucked ? 0.221 : 0.226) : 0.246) + ease;
  const hip = formal ? 0.192 : tucked ? 0.197 : (female ? 0.229 : 0.251) + ease;
  const hemDepth = formal
    ? 0.132
    : tucked
      ? 0.139
      : (female ? 0.165 : polo || style === "basic-casual" ? 0.195 : 0.172) + ease;
  const gather = hoodie ? 0.009 : varsity ? 0.005 : tucked ? 0.003 : 0.002;
  const inner = hoodie ? 0.154 : 0.113;
  const outer = shoulder - 0.024;
  // The yoke rises to the same line as the high seam of the sleeve.
  // Fade the adjustment towards the centre and below the armhole.
  function yoke(x: number, y: number) {
    const across = MathUtils.smoothstep(Math.abs(x), inner - 0.01, outer);
    const high = mix(top - 0.018, 1.553, across);
    const slope = (female ? 0 : 0.008) - (female ? 0.024 : 0.014) * across;
    const rise = Math.max(0, guide.height + highSeam + slope - high);
    const neck = !formal && !long && !vest && !polo ? (female ? 0.028 : 0.023) : 0;
    const reach = MathUtils.smoothstep(Math.abs(x), 0.04, 0.111);
    return y + mix(neck, rise, reach) * MathUtils.smoothstep(y, 1.431, 1.55);
  }
  const rows: Section[] = [
    // Turn the cut edge inside the neck to close the opening on neck turns.
    [top, 0.052, 0.052],
    [top - 0.018, inner, hoodie ? 0.13 : 0.104],
    [1.553, outer, 0.128 + ease],
    [1.511, shoulder, 0.14 + ease, front * 0.42],
    [1.406, chest, depth, front],
    [1.315, formal ? 0.24 : chest - 0.007, depth - 0.002, front * 0.68],
    [1.224, formal ? 0.233 : back, depth - 0.005, front * 0.34],
    ...(formal
      ? ([
          [1.172, 0.228, 0.153],
          [1.14, 0.225, 0.155],
          [1.119, 0.223, 0.15],
          [1.096, 0.204, 0.137],
        ] as Section[])
      : []),
    ...(!formal
      ? ([
          [hem + 0.106, tucked ? 0.213 : hip + gather * 0.65, hemDepth + gather * 0.62],
          [hem + 0.082, tucked ? 0.209 : hip + gather * 0.8, hemDepth + gather * 0.72],
          [hem + 0.063, tucked ? 0.205 : hip + gather * 0.57, hemDepth + gather * 0.44],
          [hem + 0.044, tucked ? 0.201 : hip, hemDepth],
        ] as Section[])
      : []),
    [hem + 0.013, hip, hemDepth],
    [hem, hip - 0.004, hemDepth - 0.004],
    [hem - 0.006, hip * 0.82, hemDepth * 0.82],
  ];
  // Two half armholes, from the shoulder down to the gusset. UVs are
  // separate but both panels use these exact points and the same weights.
  const first = 3,
    segments = 10;
  const columns = 26,
    levels = 34;
  const panels: number[] = [];
  function armhole(side: number, face: number, step: number): Point {
    const angle = (Math.PI * step) / segments;
    const f = (1 - Math.cos(angle)) / 2;
    const bridge = Math.sin(angle);
    const x = mix(guide.shoulder - (female ? 0.018 : 0.026), chest - 0.005, f);
    // Convert arm-space radii to spine-space heights at the sewing line.
    const h = guide.height + mix(highSeam, -radius - 0.007, f) * (female ? 0.82 : 0.91);
    return [
      side * (x - 0.015 * bridge),
      h,
      face * (radius + 0.009) * bridge - (female ? 0.006 * f : 0.011),
    ];
  }
  for (const face of [-1, 1]) {
    const body = shell(rows, face, ([x, y, z], u, v) => {
      const arc = Math.sin(Math.PI * u);
      // Add relief where fabric actually leaves the body, not on the print.
      if (hoodie && face < 0 && v < 0.31)
        z -=
          (female ? mix(0.097, 0.122, MathUtils.smoothstep(v, 0.14, 0.24)) : 0.127) *
          arc *
          Math.sin((Math.PI * (v + 0.06)) / 0.37) ** 0.6;
      if (vest && face > 0 && v > 0.49 && v < 0.91)
        z += 0.028 * Math.sin(((v - 0.49) * Math.PI) / 0.42) * Math.sin(2 * Math.PI * u) ** 2;
      if (formal) z += face * shirtDrape(x, y);
      const absX = Math.abs(x);
      const rolled = (low: number, high: number, w: number) =>
        MathUtils.smoothstep(absX, low - w, low) * (1 - MathUtils.smoothstep(absX, high, high + w));
      if (face > 0 && vest) {
        // Two padded panels with a recessed shirt between the zipper tapes.
        const pocket =
          MathUtils.smoothstep(v, 0.49, 0.56) * (1 - MathUtils.smoothstep(v, 0.84, 0.9));
        const flap = MathUtils.smoothstep(v, 0.49, 0.53) * (1 - MathUtils.smoothstep(v, 0.56, 0.6));
        z +=
          0.014 * rolled(0.09, 0.172, 0.035) +
          (0.018 * pocket + 0.011 * flap) * rolled(0.1, 0.18, 0.023);
      }
      if (face > 0 && varsity)
        z += 0.009 * rolled(0.064, 0.092, 0.022) * MathUtils.smoothstep(v, 0, 0.22);
      if (face > 0 && hoodie) {
        // Relief dies away before the rib. Keep the orbit clear of the upper seam.
        z +=
          0.026 *
          rolled(0, 0.116 + 0.19 * (v - 0.57), 0.042) *
          MathUtils.smoothstep(v, 0.56, 0.65) *
          (1 - MathUtils.smoothstep(v, 0.84, 0.91));
      }
      const gather = Math.sin(5 * Math.PI * u) * (long ? 0.004 : 0.003);
      // The sewn rib bends with the waist, but the folds stop above it.
      const edge =
        Math.max(0, (v - 0.68) / 0.32) * (long ? Math.min(1, Math.max(0, (0.91 - v) / 0.1)) : 1);
      const drop = !female && (polo || style === "basic-casual") ? 0.013 * arc ** 2 : 0;
      return [x, yoke(x, y) + (gather * arc + 0.005 * (1 - arc) - drop) * edge, z];
    });
    function crew(u: number, f: number): Point {
      const a = (u - 0.5) * Math.PI;
      const arc = Math.cos(a);
      const outside = Math.max(f, 0);
      const r = (female ? 0.09 : 0.095) + 0.028 * outside + 0.06 * Math.min(0, f);
      const y =
        1.618 +
        (female ? 0.018 : 0.026) * (1 - arc * arc) -
        0.011 * outside -
        (face > 0 ? 0.041 + 0.012 * outside : 0.008) * Math.max(0, arc) ** 1.6 -
        Math.min(0, f) * (0.024 + 0.021 * arc);
      return [
        face * r * Math.sin(a),
        y,
        face * arc * (0.104 + 0.022 * outside + 0.076 * Math.min(f, 0)),
      ];
    }
    function shape(u: number, v: number): Point {
      const j = v * levels;
      if (!crewNeck || j >= 8) return torso(u, v);
      // Open a round neck rather than letting the centre of the yoke
      // close across the rib. Hold every shared armhole point fixed.
      const edge = Math.abs(2 * u - 1);
      const finish = mix(8, first, MathUtils.smoothstep(edge, 0.36, 1));
      if (j >= finish) return torso(u, v);
      const [x, y, z] = crew(u, 1);
      const [ex, ey, ez] = torso(u, finish / levels);
      const w = j / finish;
      return [mix(x, ex, w), mix(y, ey, w), mix(z, ez, w)];
    }
    function torso(u: number, v: number): Point {
      const [x, y, z] = body(u, v);
      const j = v * levels;
      const t = Math.abs(2 * u - 1);
      if (j >= first + segments + 6) return [x, y, z];
      const side = Math.sign(x);
      if (j < first) {
        // Leave the neck edge in place, taper the yoke into the first
        // shared point without folding it over the armhole.
        const [tx, ty] = armhole(side, face, 0);
        const limit = (j / first) ** 0.5;
        const high = mix(top + (female ? 0.013 : 0.032), ty, j / first);
        return [
          mix(
            x,
            MathUtils.clamp(x, -Math.abs(tx) * limit, Math.abs(tx) * limit),
            MathUtils.smoothstep(t, 0.35, 0.9),
          ),
          mix(y, high, (MathUtils.smoothstep(t, 0.52, 1) * j) / first),
          z,
        ];
      }
      if (j <= first + segments && t === 1) return armhole(side, face, Math.round(j - first));
      const step = Math.min(segments, Math.round(j - first));
      const [rx, ry, rz] = armhole(side, face, step);
      const edge = MathUtils.smoothstep(t, 0.38, 1);
      const fade = 1 - MathUtils.smoothstep(j, first + segments, first + segments + 6);
      const w = edge * fade;
      const offset = body(u > 0.5 ? 1 : 0, v)[2];
      const span = Math.sin((Math.PI * t) / 2);
      return [
        mix(x, rx * span, w),
        mix(y, ry, w),
        z +
          (rz - offset) * span ** 3 * fade -
          (z - offset) * span ** 2 * 0.62 * Math.sin((Math.PI * step) / segments) * fade,
      ];
    }
    const chart = print && panel(face > 0 ? print.front : print.back);
    // Landmarks in the panel atlas are measured on the sewn surface.
    // Use the actual height of the dropped yoke instead of the row index.
    // Compress only blank side margins where the print turns under the arm.
    function artwork(u: number, v: number, point?: Point): [number, number] {
      const [x, y] = point ?? shape(u, v);
      const tx = face * x;
      const h = MathUtils.clamp((top - y) / (top - hem), 0, 1);
      const [px, py] = chart!(u, v);
      const across = (scale: number, border: number) =>
        MathUtils.clamp(tx * scale, -border, border);
      if (varsity && face < 0) {
        const cx = female ? 795 : 786;
        const sx = female ? 403 : 469;
        const extent = female ? 72 : 88;
        return [
          cx + across(sx, extent),
          Math.min(female ? 486 : 569, (female ? 286 : 249) + h * (female ? 225 : 329)),
        ];
      }
      if (hoodie && face < 0) {
        // Keep the tail of the comet inside the side seams.
        const cx = female ? 797 : 783;
        return [cx + across(female ? 398 : 441, female ? 73 : 94), py];
      }
      if (vest && face < 0)
        return [(female ? 793 : 786) + across(female ? 426 : 497, female ? 83 : 102), py];
      if (face < 0) return [px, py];
      if (vest) {
        const cx = female ? 327 : 355;
        const half = female ? 109 : 137;
        const band = MathUtils.smoothstep(h, 0, 0.14);
        const row = mix(female ? 278 : 238, female ? 539 : 586, h);
        return [mix(px, cx + across(female ? 475 : 590, half), band), mix(py, row, band)];
      }
      if (polo) {
        // Untwist the button tape, then place the C on a separate horizontal scale.
        const b = MathUtils.smoothstep(h, 0.4, 0.57);
        const cx = female ? 336 : mix(364, 378, MathUtils.smoothstep(h, 0, 0.17));
        const fw = female ? 335 : 354;
        const dx = tx * fw;
        const emblem = MathUtils.smoothstep(tx, 0.045, 0.095);
        const src = mix(
          cx + dx,
          (female ? 385 : 427) + (tx - (female ? 0.126 : 0.129)) * (female ? 345 : 367),
          emblem,
        );
        const sy = mix(female ? 281 : 249, female ? 531 : 584, h);
        return [
          mix(MathUtils.clamp(src, female ? 261 : 277, female ? 405 : 449), px, b),
          mix(sy, py, b),
        ];
      }
      if (varsity) {
        const cx = female ? 332 : 365;
        const shift = MathUtils.smoothstep(h, 0.46, 0.62);
        const mark = MathUtils.smoothstep(tx, 0.065, 0.105) * (1 - shift);
        const x0 = cx + across(female ? 432 : 537, female ? 98 : 129);
        const xy = mix(
          x0,
          (female ? 389 : 432) + (tx - (female ? 0.137 : 0.125)) * (female ? 426 : 411),
          mark,
        );
        const sy = mix(female ? 289 : 257, female ? 497 : 584, h);
        const markY = mix(female ? 278 : 250, female ? 522 : 616, h);

        const y0 = mix(sy, markY, mark);
        return [xy, Math.min(y0, female ? 493 : 575)];
      }
      return [px, py];
    }
    panels.push(d.grid(columns, levels, shape, chart ? artwork : formal ? cottonDye : neutral));
    if (formal) shirtFinish(d, shape, face);
    // The elastic hem and the turned edge of the short jacket are separate
    // from the cloth above. Narrow raised rows catch light as the avatar turns.
    if (hoodie || (varsity && face < 0)) {
      const bands = hoodie
        ? ["#2a1c36", "#33213e", "#25182f"]
        : ["#661a29", "#fae5c6", "#792132", "#fae5c6", "#621526"];
      bands.forEach((tint, i) =>
        d.grid(
          26,
          1,
          (u, v) => {
            const [x, y, z] = shape(u, mix(0.922, 0.985, (i + v) / bands.length));
            return [x * 1.027, y, z * 1.027];
          },
          tint,
        ),
      );
    }
    if (varsity && face > 0) {
      // The two front ribs terminate at the snap tape on either side.
      for (const side of [-1, 1]) {
        ["#76182c", "#fae5c6", "#792132", "#fae5c6", "#681831"].forEach((color, j) => {
          d.grid(
            10,
            1,
            (u, v) => {
              const [x, y, z] = shape(
                0.5 + side * (0.135 + 0.365 * u),
                mix(0.898, 0.985, (j + v) / 5),
              );
              return [x * 1.026, y, z * 1.034];
            },
            color,
          );
        });
      }
    }
    if (crewNeck) {
      // The facing rolls inward to meet the existing neck, then the
      // visible knit runs to the first row of the shirt on the same grid.
      const band = (a: number, b: number, color: string) =>
        d.grid(columns, 1, (u, v) => crew(u, mix(a, b, v)), color);

      band(-0.16, 0, plain ? "#445067" : female ? "#bd5b72" : "#b4a4af");
      band(0, 0.25, plain ? "#a2afc3" : female ? "#ffb3bc" : "#fffaf6");
      band(0.25, 0.81, plain ? "#8493ab" : female ? "#ef98a8" : "#f1e9ec");
      band(0.81, 1, plain ? "#4e5c74" : female ? "#ad516b" : "#ac9fae");
    }
    // Knit edging around the jacket neck, the polo fold and the raised hood.
    // Its inner lip sits over the same neck opening on both rigs.
    if (varsity || hoodie || polo || vest) {
      const trim = varsity ? "#762033" : hoodie ? "#38213e" : vest ? "#26413b" : "#952f31";
      const height = hoodie ? (female ? 0.072 : 0.08) : vest ? 0.053 : varsity ? 0.047 : 0.036;
      const collar = (u: number, v: number): Point => {
        const a = Math.PI * (u - 0.5);
        const fold = face > 0 ? 1 - Math.cos(a) ** 4 : 1;
        const r =
          (hoodie ? (female ? 0.157 : 0.165) : varsity ? 0.118 : 0.108) -
          v * (hoodie ? 0.012 : 0.018);
        const x = face * r * Math.sin(a);
        const y = top - 0.022 + v * height * fold;
        // Carry the trim with the seam, with less lift at the collar.
        return [x, mix(y, yoke(x, y), 0.55), face * r * Math.cos(a)];
      };
      d.grid(24, 4, collar, trim);
      if (varsity)
        for (const start of [0.43, 0.72])
          d.grid(
            24,
            1,
            (u, v) => {
              const [x, y, z] = collar(u, start + v * 0.12);
              return [x * 1.016, y, z * 1.016];
            },
            "#fff0db",
          );
    }
  }
  for (const side of [-1, 1]) {
    // Horizontal sections, shoulder = 0, elbow = .5, wrist = 1. The
    // pattern starts at the armhole shared with the shoulder yoke.
    // Add the ease under the arm, keeping the upper contour almost level.
    const end = formal ? 0.635 : long ? 0.969 : female ? 0.405 : 0.448;
    const span = (t: number) =>
      guide.shoulder + 2 * (Math.min(t, 0.5) * guide.upper + Math.max(0, t - 0.5) * guide.lower);
    const cuff = formal ? 0.084 : long ? (hoodie ? 0.07 : 0.066) : radius - (polo ? 0.003 : 0);
    // Give each section independent distances above and below the arm.
    // shell() traverses its stations in descending order, hence -t.
    const section = (t: number, high: number, low: number, depth: number): Section => [
      -t,
      (high + low) / 2,
      depth,
      0,
      (side * (high - low)) / 2,
    ];

    const cuffHigh = formal || long ? cuff : highSeam;
    const cuffLow = formal || long ? cuff : radius;
    const arm: Section[] = [
      section(-0.028, highSeam, radius + 0.005, radius * 1.115),
      section(0.115, highSeam, radius + (varsity ? 0.006 : 0.003), radius * 1.035),
      section(0.245, highSeam, radius + (varsity ? 0.007 : 0.003), radius),
      ...(formal
        ? [
            section(0.455, 0.082, 0.091, 0.091),
            section(0.49, 0.082, 0.09, 0.084),
            section(0.514, 0.083, 0.089, 0.081),
          ]
        : []),
      ...(long
        ? [
            section(0.48, highSeam - 0.004, radius - 0.002, radius * 0.96),
            section(0.853, highSeam - 0.012, radius - 0.013, radius * 0.89),
            section(0.884, cuff, cuff, cuff * 1.035),
          ]
        : []),
      section(end - 0.074, cuffHigh, cuffLow, formal ? 0.083 : cuff * 1.035),
      section(end - 0.016, cuffHigh, cuffLow, cuff * 1.025),
      section(end, cuffHigh, cuffLow, cuff * 1.025),
    ];
    for (const face of [-1, 1]) {
      const cloth = shell(arm, face, ([r, station, z]) => {
        const t = -station;
        return [side * span(t), guide.height + side * r, z];
      });
      const cut = (u: number, v: number): Point => {
        const start = armhole(side, face, Math.round(segments * (side * face > 0 ? 1 - u : u)));
        if (v === 0) return start;
        const point = cloth(u, v);
        // Stagger the inside edge outwards so it cannot cross the side
        // seam of the torso when the underarm is wider than the shoulder.
        const offset = (Math.abs(start[0]) - span(-0.028)) * (1 - MathUtils.smoothstep(v, 0, 0.32));
        point[0] += side * offset;
        return point;
      };
      // An independent T-pose derivative is woven into the left margin of
      // each atlas at build time. The two half sleeves share the same course.
      const sleeve =
        print &&
        ((u: number, v: number): [number, number] => [
          143.5 + 42 * side * face * Math.sin((u - 0.5) * Math.PI),
          206 + 243 * v,
        ]);
      const rim = d.grid(
        segments,
        long ? 28 : formal ? 22 : 16,
        cut,
        sleeve ?? (formal ? sleeveDye : neutral),
        side,
        "top",
        true,
        true,
      );
      if (d.join) {
        const firstRow =
          panels[face > 0 ? 1 : 0]! + first * (columns + 1) + (side * face > 0 ? columns : 0);
        for (let i = 0; i <= segments; i++) {
          d.join(firstRow + i * (columns + 1), rim + (side * face > 0 ? segments - i : i));
        }
      }
      // A rolled-in facing gives the opening thickness and a shaded interior.
      if (formal) rolledBand(d, cut, side, guide.height);
      const lining = formal
        ? "#a3a5b1"
        : plain
          ? "#48566d"
          : hoodie
            ? "#27172f"
            : varsity || polo
              ? "#782331"
              : vest
                ? "#b16a21"
                : female
                  ? "#9e485b"
                  : "#bcb6bb";
      d.grid(
        segments,
        3,
        (u, v) => {
          const [x, y, z] = cut(u, 1);
          const f = 1 - (long ? 0.34 : 0.37) * v;
          return [x - side * 0.018 * v * v, mix(guide.height, y, f), z * f];
        },
        lining,
        side,
        "top",
        true,
      );
      if (style === "basic-casual" || vest) {
        // Turned short sleeve. Smoothly roll the end without widening the seam.
        d.grid(
          segments,
          3,
          (u, v) => {
            const [x, y, z] = cut(u, mix(female && !vest ? 0.84375 : 0.90625, 1, v));
            const r = 1.017 + 0.013 * Math.sin(v * Math.PI);
            return [x, mix(guide.height, y, r), z * r];
          },
          vest ? "#fcb73d" : female ? "#ee96a3" : "#fdf5f4",
          side,
          "top",
          true,
        );
      }
      if (long || polo) {
        const bands = varsity
          ? ["#801f2c", "#ffe6c9", "#842334", "#ffe6c9", "#7a1925"]
          : polo
            ? ["#942b2c", "#ffe6ca", "#942b2c", "#ffecd3"]
            : ["#2b1836", "#36203e", "#2b1836"];
        bands.forEach((tint, i) =>
          d.grid(
            segments,
            1,
            (u, v) => {
              const [x, y, z] = cut(u, mix(polo ? 0.8125 : 25 / 28, 1, (i + v) / bands.length));
              return [x, mix(guide.height, y, 1.032), z * 1.032];
            },
            tint,
            side,
            "top",
            true,
          ),
        );
      }
    }
    if (polo) {
      // A pair of folded red points sit over the placket.
      d.grid(
        5,
        4,
        (u, v) => {
          const x = side * mix(0.018 + 0.083 * u, 0.121, v);
          const y = mix(1.603 + 0.021 * u, 1.548, v) - 0.005 * Math.sin(u * Math.PI);
          return [
            x,
            mix(y, yoke(x, y), 0.5 - v * 0.45),
            mix(0.113 - 0.067 * u * u, 0.124, v) + 0.016 * Math.sin(v * Math.PI),
          ];
        },
        "#a53931",
      );
    }
    if (vest && side > 0) {
      const watch = (u: number, v: number): Point => {
        const station = 0.834 + v * 0.076;
        return [
          span(station),
          guide.height + (female ? 0.056 : 0.06) * Math.cos(tau * u),
          (female ? 0.064 : 0.069) * Math.sin(tau * u),
        ];
      };
      d.grid(16, 2, watch, "#504128", side, "top", true);
      for (const [radius, z, color] of [
        [0.038, 0.066, "#c6a165"],
        [0.029, 0.072, "#282834"],
        [0.005, 0.08, "#f3d69b"],
      ] as const)
        d.grid(
          18,
          3,
          (u, v) => [
            span(0.872) - radius * Math.sin(tau * u) * v,
            guide.height + 0.015 + radius * Math.cos(tau * u) * v,
            z + 0.01 * (1 - v * v),
          ],
          color,
          side,
          "top",
          true,
        );
    }
  }
}
