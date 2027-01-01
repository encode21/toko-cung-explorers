import {
  mix,
  panel,
  shell,
  tau,
  type ClothBuilder,
  type Point,
  type Section,
  type Style,
} from "./collection-pattern";

// Trace only the fabric in each view. The collar and sleeve marks sit at
// different heights on each sheet, so front and back use independent UVs.
type Pattern = { front: Point[]; back: Point[]; sleeve: Point[] };
function pattern(style: Style, female: boolean): Pattern | undefined {
  switch (style) {
    case "neutral":
      return undefined;
    case "basic-casual":
      return female
        ? {
            front: [
              [295, 263, 395],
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
            sleeve: [
              [309, 229, 242],
              [363, 205, 246],
              [376, 205, 245],
              [398, 197, 242],
            ],
          }
        : {
            front: [
              [269, 255, 447],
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
            sleeve: [
              [289, 224, 237],
              [350, 202, 253],
              [414, 185, 249],
              [435, 181, 242],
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
            sleeve: [
              [312, 230, 237],
              [368, 206, 248],
              [404, 195, 247],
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
            sleeve: [
              [286, 219, 233],
              [355, 200, 257],
              [396, 184, 254],
              [432, 177, 247],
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
            sleeve: [
              [339, 220, 229],
              [395, 202, 242],
              [460, 183, 213],
              [534, 177, 208],
              [580, 171, 206],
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
            sleeve: [
              [306, 214, 222],
              [365, 193, 244],
              [447, 168, 238],
              [506, 159, 212],
              [564, 145, 198],
              [619, 146, 177],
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
            sleeve: [
              [318, 228, 239],
              [381, 209, 246],
              [457, 183, 230],
              [549, 145, 202],
              [596, 150, 199],
              [638, 157, 178],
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
            sleeve: [
              [281, 223, 245],
              [339, 200, 253],
              [414, 179, 243],
              [485, 150, 228],
              [543, 139, 216],
              [598, 148, 185],
              [639, 146, 171],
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
            sleeve: [
              [322, 225, 233],
              [363, 207, 234],
              [400, 198, 226],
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
            sleeve: [
              [301, 219, 226],
              [349, 200, 243],
              [402, 181, 242],
              [424, 186, 233],
            ],
          };
  }
}

export function drawTop(d: ClothBuilder, style: Style, female: boolean) {
  const print = pattern(style, female);
  const neutral = "#737f93";
  const hoodie = style === "midnight-comet",
    varsity = style === "mampang-65",
    vest = style === "bromo-sunrise";
  const polo = style === "toko-cung-starter";
  const long = hoodie || varsity;
  const tucked = female && !long && !vest;
  const hem = tucked
    ? 1.081
    : vest
      ? female
        ? 1.067
        : 1.021
      : long
        ? female
          ? 1.045
          : 0.983
        : 0.924;
  const top = hoodie ? 1.641 : vest ? 1.626 : varsity || polo ? 1.617 : 1.601;
  // The shoulder is shared by a dropped sleeve and the body. Ease is greatest
  // across the ribs and gathered at the band, not a uniform scale of the rig.
  const ease = hoodie ? 0.021 : varsity ? 0.014 : vest ? 0.006 : 0;
  const shoulder = (female ? 0.235 : 0.25) + ease;
  const chest = (female ? 0.236 : 0.252) + ease;
  const front = female ? 0.016 : 0.009;
  const depth = (female ? 0.151 : 0.153) + ease;
  const back = (female ? 0.216 : 0.241) + ease;
  const hip = tucked ? 0.158 : (female ? 0.232 : 0.251) + ease;
  const hemDepth = tucked ? 0.114 : (female ? 0.165 : 0.172) + ease;
  const gather = hoodie ? 0.028 : varsity ? 0.017 : tucked ? 0.025 : 0.005;
  const rows: Section[] = [
    [top, 0.072, 0.074],
    [top - 0.018, hoodie ? 0.154 : 0.113, hoodie ? 0.13 : 0.104],
    [1.553, shoulder - 0.024, 0.128 + ease],
    [1.511, shoulder, 0.14 + ease, front * 0.42],
    [1.406, chest, depth, front],
    [1.315, chest - 0.007, depth - 0.002, front * 0.68],
    [1.224, back, depth - 0.005, front * 0.34],
    [hem + 0.106, hip + gather * 0.72, hemDepth + gather * 0.62],
    [hem + 0.082, hip + gather, hemDepth + gather * 0.72],
    [hem + 0.063, hip + gather * 0.7, hemDepth + gather * 0.44],
    [hem + 0.044, hip, hemDepth],
    [hem + 0.013, hip, hemDepth],
    [hem, hip - 0.004, hemDepth - 0.004],
    [hem - 0.006, hip * 0.82, hemDepth * 0.82],
  ];
  for (const face of [-1, 1]) {
    const shape = shell(rows, face, ([x, y, z], u, v) => {
      const arc = Math.sin(Math.PI * u);
      // Add relief where fabric actually leaves the body, not on the print.
      if (hoodie && face < 0 && v < 0.31)
        z -= 0.097 * arc * Math.sin((Math.PI * (v + 0.06)) / 0.37) ** 0.6;
      if (vest && face > 0 && v > 0.49 && v < 0.91)
        z += 0.025 * Math.sin(((v - 0.49) * Math.PI) / 0.42) * Math.sin(2 * Math.PI * u) ** 2;
      const gather = Math.sin(5 * Math.PI * u + 0.6) * (long ? 0.009 : 0.006);
      // The sewn rib bends with the waist, but the folds stop above it.
      const edge =
        Math.max(0, (v - 0.68) / 0.32) * (long ? Math.min(1, Math.max(0, (0.91 - v) / 0.1)) : 1);
      return [x, y + (gather * arc + 0.005 * (1 - arc)) * edge, z];
    });
    const chart = print && panel(face > 0 ? print.front : print.back);
    // Keep the varsity patch on the front of the chest rather than wrapping
    // the outside edge of the C under the cream sleeve.
    d.grid(
      26,
      34,
      shape,
      chart
        ? (u, v) => {
            const [x, y] = chart(u, v);
            if (!varsity) return [x, y];
            // The two raised cream rows replace the painted ones on the back.
            if (face < 0) return [x, Math.min(y, female ? 485 : 565)];
            // The small area visible between the snaps is the undershirt. Its
            // unbuttoned hem ends above the separate denim waistband.
            if (female && y > 493 && x > 304 && x < 356) return [x, 493];
            const t = Math.min(1, Math.max(0, (v - 0.41) / 0.16));
            const start = female ? 345 : 365;
            const width = female ? 42 : 50;
            const shift = Math.max(0, Math.min(1, (x - start) / 24, (start + width + 45 - x) / 21));
            return [x + shift * (female ? 9 : 17) * (1 - t), y];
          }
        : neutral,
    );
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
    if (hoodie && face < 0) {
      // Curved piping follows the edge of the folded hood across the back.
      d.grid(
        22,
        2,
        (u, v) => {
          const [x, y, z] = shape(
            0.208 + u * 0.584,
            0.112 + 0.045 * Math.sin(Math.PI * u) + 0.006 * v,
          );
          return [x, y, z - 0.0025];
        },
        "#c494df",
      );
    }

    // Knit edging around the jacket neck, the polo fold and the raised hood.
    // Its inner lip sits over the same neck opening on both rigs.
    if (varsity || hoodie || polo || vest) {
      const trim = varsity ? "#762033" : hoodie ? "#38213e" : vest ? "#26413b" : "#952f31";
      const height = hoodie ? 0.072 : vest ? 0.053 : 0.036;
      const collar = (u: number, v: number): Point => {
        const a = Math.PI * (u - 0.5);
        const fold = face > 0 ? 1 - Math.cos(a) ** 4 : 1;
        const r = (hoodie ? 0.157 : 0.108) - v * (hoodie ? 0.012 : 0.018);
        return [face * r * Math.sin(a), top - 0.022 + v * height * fold, face * r * Math.cos(a)];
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
    // Sleeves use the same arm axis as trial-outfit from shoulder to wrist.
    const cy = (y: number) => side * (0.288 + (0.04 * (1.5 - y)) / 0.503);
    const start = 1.517;
    const end = long ? (female ? 1.018 : 1.009) : female ? 1.301 : 1.261;
    const radius = (female ? 0.096 : 0.103) + (hoodie ? 0.022 : varsity ? 0.014 : 0);
    const cuff = long ? (hoodie ? 0.077 : 0.073) : radius + (female ? 0.012 : 0.016);
    const arm: Section[] = [
      [start, 0, 0],
      [1.5, radius * 0.63, radius * 0.74],
      [1.461, radius * 0.94, radius * 0.96],
      [1.407, radius, radius],
      ...(long
        ? ([
            [1.338, radius * 0.98, radius * 1.01],
            [1.289, radius * 1.05, radius * 1.04],
            [1.244, radius * 0.96, radius * 0.99],
            [1.2, radius * 0.995, radius],
            [1.156, radius * 0.94, radius * 0.92],
            [1.121, radius * 1.01, radius * 0.99],
            [end + 0.077, radius * 0.94, radius * 0.96],
            [end + 0.057, cuff + 0.006, cuff + 0.008],
          ] as Section[])
        : []),
      [end + 0.043, cuff, cuff + 0.004],
      [end + 0.009, cuff + 0.003, cuff + 0.005],
      [end, cuff, cuff + 0.002],
    ];
    for (const face of [-1, 1]) {
      const cut = shell(arm, face, ([x, y, z]) => {
        const crown = Math.max(0, (y - 1.412) / (start - 1.412));
        // Shift the outside hem slightly lower, leaving room around the arm.
        const fall = long ? 0 : Math.max(0, (1.38 - y) / (1.38 - end));
        return [x + cy(y) - side * 0.02 * crown, y - side * x * (0.31 * crown + 0.105 * fall), z];
      });
      // Stop the printed pattern above the separate polo ribbing. Otherwise
      // the stripes in the illustration appear a second time on the cuff.
      const sleeveRows = polo ? print?.sleeve.slice(0, -1) : print?.sleeve;
      const printed = sleeveRows && panel(sleeveRows, side * face > 0);
      const sleeve =
        printed &&
        ((u: number, v: number): [number, number] => {
          const [x, y] = printed(u, v);
          // Trace the angled edge of the rolled pink sleeve, keeping the
          // illustration of the arm below it outside the garment UVs.
          return female && style === "basic-casual"
            ? [x, y + ((x - 218) * 0.42 - 4) * v ** 3]
            : [x, y];
        });
      d.grid(14, long ? 28 : 16, cut, sleeve ?? neutral, side, "top", true);
      // A rolled-in facing gives the opening thickness and a shaded interior.
      const lining = hoodie
        ? "#27172f"
        : varsity || polo
          ? "#782331"
          : vest
            ? "#b16a21"
            : female
              ? "#9e485b"
              : "#bcb6bb";
      d.grid(
        14,
        3,
        (u, v) => {
          const [x, y, z] = cut(u, 1);
          const f = 1 - (long ? 0.34 : 0.37) * v;
          return [cy(y) + (x - cy(y)) * f, y + 0.023 * v * v, z * f];
        },
        lining,
        side,
        "top",
        true,
      );
      if (long || polo) {
        const bands = varsity
          ? ["#801f2c", "#ffe6c9", "#842334", "#ffe6c9", "#7a1925"]
          : polo
            ? ["#942b2c", "#ffe6ca", "#942b2c", "#ffecd3"]
            : ["#2b1836", "#36203e", "#2b1836"];
        bands.forEach((tint, i) =>
          d.grid(
            14,
            1,
            (u, v) => {
              const [x, y, z] = cut(u, mix(polo ? 0.8125 : 0.9, 1, (i + v) / bands.length));
              return [cy(y) + (x - cy(y)) * 1.024, y, z * 1.024];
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
        (u, v) => [
          side * mix(0.018 + 0.083 * u, 0.121, v),
          mix(1.603 + 0.021 * u, 1.548, v) - 0.005 * Math.sin(u * Math.PI),
          mix(0.113 - 0.067 * u * u, 0.124, v) + 0.016 * Math.sin(v * Math.PI),
        ],
        "#a53931",
      );
    }
    if (vest && side > 0) {
      const watch = (u: number, v: number): Point => {
        const y = 1.084 - v * 0.038;
        return [
          cy(y) + (female ? 0.056 : 0.06) * Math.cos(tau * u),
          y,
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
            cy(1.065) + 0.015 + radius * Math.cos(tau * u) * v,
            1.065 + radius * Math.sin(tau * u) * v,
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
