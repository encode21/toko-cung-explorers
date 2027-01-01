import {
  mix,
  panel,
  shell,
  type ClothBuilder,
  type Collection,
  type Point,
  type Style,
  type Section,
} from "./collection-pattern";
import { MathUtils } from "three";

// The inner seam moves away from centre below the crotch. Each scanline is
// [height in the drawing, outside left, inside left, inside right, outside right].
type LegRow = [number, number, number, number, number];
function legChart(style: Style, female: boolean, front: boolean): LegRow[] | undefined {
  switch (style) {
    case "neutral":
      return undefined;
    case "basic-casual":
      if (female)
        return front
          ? [
              [500, 267, 334, 334, 392],
              [545, 249, 331, 331, 407],
              [625, 222, 329, 329, 429],
              [689, 214, 318, 337, 434],
              [939, 203, 308, 345, 446],
              [1227, 182, 299, 349, 465],
              [1254, 185, 295, 352, 462],
            ]
          : [
              [501, 728, 797, 797, 860],
              [559, 708, 797, 797, 882],
              [646, 695, 795, 800, 905],
              [705, 695, 785, 808, 905],
              [933, 684, 780, 811, 916],
              [1225, 672, 774, 818, 928],
              [1262, 666, 778, 816, 934],
            ];
      return front
        ? [
            [660, 248, 363, 363, 451],
            [718, 240, 344, 344, 450],
            [739, 235, 340, 345, 446],
            [802, 228, 316, 349, 439],
            [899, 207, 290, 352, 433],
            [1033, 200, 262, 341, 411],
            [1191, 174, 233, 329, 405],
            [1251, 164, 224, 332, 385],
          ]
        : [
            [666, 685, 780, 780, 883],
            [700, 680, 780, 780, 888],
            [719, 681, 775, 785, 888],
            [795, 680, 749, 811, 882],
            [909, 685, 752, 821, 893],
            [1049, 690, 755, 829, 894],
            [1195, 691, 756, 841, 896],
            [1275, 701, 756, 836, 906],
          ];
    case "toko-cung-starter":
      return front
        ? [
            [655, 245, 365, 365, 451],
            [724, 234, 344, 344, 452],
            [753, 232, 337, 344, 450],
            [785, 227, 332, 351, 448],
            [863, 217, 318, 347, 443],
            [887, 216, 309, 349, 443],
          ]
        : [
            [658, 681, 784, 784, 886],
            [704, 678, 782, 782, 889],
            [724, 678, 779, 785, 889],
            [778, 676, 760, 804, 890],
            [884, 678, 762, 812, 894],
          ];
    case "mampang-65":
      return front
        ? [
            [646, 248, 357, 357, 447],
            [711, 239, 350, 350, 453],
            [785, 228, 299, 344, 443],
            [930, 211, 290, 350, 430],
            [1082, 186, 253, 340, 411],
            [1233, 160, 239, 328, 402],
            [1271, 157, 232, 324, 398],
          ]
        : [
            [638, 682, 778, 778, 882],
            [703, 681, 780, 780, 886],
            [723, 681, 776, 784, 886],
            [803, 679, 752, 811, 892],
            [994, 687, 751, 823, 884],
            [1231, 678, 761, 833, 910],
            [1262, 686, 753, 835, 908],
          ];
    case "midnight-comet":
      if (female)
        return front
          ? [
              [600, 224, 325, 325, 423],
              [673, 218, 324, 324, 428],
              [737, 202, 309, 336, 446],
              [852, 196, 304, 337, 448],
              [969, 214, 300, 350, 444],
              [1081, 193, 288, 353, 444],
              [1192, 203, 269, 382, 433],
              [1225, 216, 253, 397, 414],
            ]
          : [
              [620, 699, 796, 796, 897],
              [668, 698, 796, 796, 903],
              [690, 695, 794, 799, 905],
              [756, 683, 784, 817, 915],
              [857, 673, 785, 816, 925],
              [1047, 678, 768, 831, 906],
              [1132, 689, 769, 820, 901],
              [1202, 707, 741, 848, 884],
              [1234, 717, 736, 858, 877],
            ];
      return front
        ? [
            [648, 248, 358, 358, 451],
            [717, 232, 348, 348, 456],
            [767, 216, 326, 355, 453],
            [883, 202, 290, 351, 450],
            [1006, 184, 240, 352, 425],
            [1136, 164, 232, 326, 384],
            [1205, 178, 219, 331, 365],
            [1246, 177, 209, 332, 363],
          ]
        : [
            [668, 683, 783, 783, 877],
            [710, 679, 779, 779, 885],
            [733, 678, 777, 782, 886],
            [773, 666, 757, 805, 899],
            [872, 662, 748, 811, 911],
            [973, 689, 751, 813, 870],
            [1058, 688, 747, 831, 881],
            [1129, 683, 750, 828, 890],
            [1213, 698, 738, 842, 871],
            [1241, 706, 736, 844, 866],
          ];
    case "bromo-sunrise":
      if (female)
        return front
          ? [
              [526, 247, 330, 330, 405],
              [571, 237, 329, 329, 415],
              [630, 227, 325, 325, 427],
              [677, 215, 316, 345, 437],
              [727, 209, 313, 342, 437],
            ]
          : [
              [537, 723, 795, 795, 873],
              [575, 704, 796, 796, 885],
              [630, 688, 795, 795, 901],
              [646, 685, 793, 798, 904],
              [678, 680, 782, 812, 912],
              [727, 685, 782, 814, 909],
            ];
      return front
        ? [
            [570, 259, 361, 361, 447],
            [606, 257, 358, 358, 447],
            [692, 240, 348, 348, 454],
            [771, 222, 320, 356, 450],
            [851, 218, 308, 352, 448],
          ]
        : [
            [583, 686, 782, 782, 876],
            [626, 683, 781, 781, 883],
            [701, 675, 776, 789, 890],
            [780, 666, 759, 802, 902],
            [854, 678, 755, 815, 891],
          ];
  }
}

export function drawBottom(
  d: ClothBuilder,
  style: Style,
  female: boolean,
  shoes?: Collection | "senja",
) {
  const bromo = style === "bromo-sunrise",
    comet = style === "midnight-comet";
  const skirt = female && (style === "toko-cung-starter" || style === "mampang-65");
  const cropped = bromo || skirt || style === "toko-cung-starter";
  const waist = female ? (bromo ? 1.147 : 1.126) : 1.061;
  const tucked = shoes === "senja" && !cropped;
  const end = tucked
    ? 0.243
    : bromo
      ? female
        ? 0.716
        : 0.621
      : cropped
        ? 0.583
        : comet
          ? 0.15
          : shoes === "bromo-sunrise"
            ? 0.187
            : 0.133;
  if (skirt) {
    const pleated = style === "toko-cung-starter";
    const hem = pleated ? 0.605 : 0.668;
    const flare = pleated ? 0.357 : 0.324;
    const skirtSections: Section[] = [
      [waist, 0.166, 0.126],
      [waist - 0.032, 0.179, 0.132],
      [waist - 0.043, 0.176, 0.128],
      [0.962, 0.226, 0.152],
      [0.862, 0.266, 0.179],
      [hem + 0.024, flare - 0.007, 0.212],
      [hem, flare, 0.218],
    ];
    for (const face of [1, -1]) {
      const chart = pleated
        ? face > 0
          ? [
              [494, 269, 389],
              [517, 266, 393],
              [612, 222, 432],
              [800, 190, 458],
            ]
          : [
              [497, 737, 855],
              [521, 733, 862],
              [648, 690, 903],
              [802, 659, 927],
            ]
        : face > 0
          ? [
              [505, 311, 351],
              [539, 254, 409],
              [664, 215, 447],
              [729, 206, 446],
            ]
          : [
              [541, 724, 865],
              [611, 704, 886],
              [729, 680, 909],
            ];
      const surface = shell(skirtSections, face, ([x, y, z], u, v) => {
        // Eight stitched knife pleats per face. Stop the folds before the flat waistband.
        const phase = 16 * Math.PI * u;
        const dart = MathUtils.smoothstep(v, 0.078, 0.85);
        const fold = pleated
          ? 0.068 * (Math.cos(phase) + 0.35 * Math.sin(2 * phase))
          : 0.016 * Math.cos(phase / 2);
        const r = 1 + dart * fold;
        return [x * r, y + dart * (pleated ? 0.006 : 0.003) * Math.sin(phase), z * r];
      });
      const columns = pleated ? 48 : 32;
      const fabric = panel(chart as Point[]);
      d.grid(columns, 20, surface, (u, v) => {
        const [x, y] = fabric(u, v);
        // Follow the gold double stitch around the curved hem in the illustration.
        const arc = Math.sin(Math.PI * u);
        return [x, y + (pleated ? 0 : MathUtils.smoothstep(v, 0.72, 1) * (13.5 * arc * arc - 2))];
      });
      // A narrow folded edge leaves room for the fitted shorts when running.
      d.grid(
        columns,
        2,
        (u, v) => {
          const [x, y, z] = surface(u, 1);
          return [x * (1 - 0.055 * v), y + 0.015 * v * v, z * (1 - 0.055 * v)];
        },
        "#232232",
      );
    }
  } else {
    for (const face of [1, -1])
      for (const side of [-1, 1]) {
        const chart = legChart(style, female, face > 0);
        const left = side * face < 0;
        const uv =
          chart &&
          panel(
            chart.map(([y, l, li, ri, r]) => {
              // A small bleed margin prevents the white paper between the legs from
              // filtering into the trouser seam, particularly on distant avatars.
              const border = Math.min(6, (li - l) * 0.12, (r - ri) * 0.12);
              return left
                ? [y, l + border, li - (li === ri ? 0 : border)]
                : [y, ri + (li === ri ? 0 : border), r - border];
            }),
          );
        const wide = female && style === "basic-casual";
        const cuff = style === "mampang-65" || wide;
        // Keep straight denim, flared denim, gathered joggers and shorts on
        // separate blocks. Each finish has a supporting row above the turn.
        let rows: Section[] = [
          [waist, 0.096, 0.132],
          [waist - 0.052, 0.111, 0.144],
          [0.948, 0.119, 0.16],
          [0.891, 0.125, 0.157],
          [0.823, 0.126, 0.148],
        ];
        if (cropped) {
          rows.push(
            [end + 0.077, 0.131, 0.138],
            [end + 0.041, 0.128, 0.133],
            [end + 0.034, 0.133, 0.138],
            [end, 0.135, 0.137],
          );
        } else if (comet) {
          rows.push(
            [0.722, 0.132, 0.146],
            [0.617, 0.122, 0.128],
            [0.572, 0.117, 0.124],
            [0.518, 0.121, 0.126],
            [0.463, 0.131, 0.133],
            [0.377, 0.14, 0.132],
            [0.313, 0.126, 0.121],
            [0.275, 0.132, 0.129],
            [0.233, 0.11, 0.112],
            [0.222, 0.084, 0.091],
            [0.209, 0.077, 0.082],
            [end, 0.074, 0.075],
          );
        } else if (wide) {
          rows.push(
            [0.709, 0.131, 0.135],
            [0.58, 0.133, 0.129],
            [0.367, 0.142, 0.137],
            [end + 0.06, 0.147, 0.14],
            [end + 0.05, 0.155, 0.147],
            [end, 0.156, 0.147],
          );
        } else {
          rows.push(
            [0.718, 0.122, 0.127],
            [0.61, 0.111, 0.117],
            [0.562, 0.114, 0.122],
            [0.521, 0.108, 0.114],
            [0.439, 0.116, 0.12],
            [0.31, 0.112, 0.112],
          );
          if (cuff)
            rows.push([end + 0.076, 0.12, 0.115], [end + 0.059, 0.127, 0.123], [end, 0.128, 0.124]);
          else
            rows.push(
              [0.235, 0.116, 0.114],
              [0.195, 0.102, 0.103],
              [end + 0.026, 0.11, 0.11],
              [end, 0.099, 0.099],
            );
        }
        // Fold jeans and wide hems inside the tall boot instead of clipping its laces.
        if (tucked)
          rows = [
            ...rows.filter(([h]) => h > 0.43),
            [0.402, 0.119, 0.121],
            [0.357, 0.088, 0.091],
            [0.31, 0.059, 0.062],
            [end, 0.045, 0.052],
          ];
        const count = cropped ? 22 : 34;
        // Land on an exact shared ring at the fork, instead of interpolating
        // two disjoint leg tubes across the last few millimetres of the rise.
        const fork =
          waist - ((waist - end) * Math.round(((waist - 0.817) / (waist - end)) * count)) / count;
        const shape = shell(rows, face, ([x, y, z], u, v) => {
          const edge = left ? 1 - u : u;
          const angle = (edge * Math.PI) / 2;
          const join = MathUtils.smoothstep(y, fork, 0.89);
          const high = MathUtils.smoothstep(waist - y, 0, waist - 0.925);
          const breadth = mix(female ? 0.166 : 0.18, 0.239, high);
          const depth = mix(0.131, 0.161, high);
          const split = MathUtils.smoothstep(fork - y, 0, 0.117);
          // Ease the outer seam, keeping the inseam away from the opposite leg.
          const inner = mix(0.126, wide ? 0.115 : comet ? 0.108 : 0.103, split);
          const inseam = Math.max(0, Math.cos(edge * Math.PI));
          const leg =
            0.126 +
            (edge < 0.5 && y >= fork ? -0.126 * inseam : Math.max(side * x, -inner * inseam));
          const room = Math.max(0, edge - 0.5) * 2;
          const pocket =
            comet || bromo
              ? MathUtils.smoothstep(edge, 0.52, 0.72) *
                MathUtils.smoothstep(v, 0.226, 0.278) *
                (1 - MathUtils.smoothstep(v, bromo ? 0.759 : 0.4, bromo ? 0.82 : 0.453))
              : 0;
          const drop = MathUtils.smoothstep(fork - y, 0, 0.17);
          const fold = cropped
            ? 0
            : (wide ? 0.002 : comet ? 0.011 : 0.006) *
              drop *
              (1 - MathUtils.smoothstep(v, 0.86, 0.94)) *
              Math.sin(61 * v + side * 0.69 + 4 * edge + face * 2 * Math.sin(Math.PI * u));
          const tilt = (cropped ? 0.008 : 0.004) * v * (0.5 - edge) * drop;
          const release = cropped ? 0.017 : wide ? 0.026 : comet ? 0.014 : 0.011;
          return [
            side *
              (mix(leg, breadth * Math.sin(angle), join) +
                room *
                  (drop * release * (comet ? 1 - MathUtils.smoothstep(v, 0.84, 0.95) : 1) + fold) +
                pocket * 0.018),
            y + tilt * (1 - join),
            face *
              (mix(Math.abs(z), depth * Math.cos(angle), join) +
                (fold + 0.014 * pocket) * Math.sin(Math.PI * u)),
          ];
        });
        // Let a turned cuff occupy the whole raised hem instead of just its edge.
        const fabric = uv
          ? (u: number, v: number) => {
              // The reference starts at the end of the jacket, while the
              // animated waistband has to extend under it even at full stride.
              const overlap = !female && (style === "mampang-65" || comet) ? 0.084 : 0;
              const progress = Math.max(0, (v - overlap) / (1 - overlap));
              const h = progress * (1 - (cropped ? 0.18 : 0.24) * (1 - progress));
              // Remap the last two rings to the light denim turn without stretching
              // a single scanline across the lower calf.
              const rolled = mix(0.94, 1, (v - 0.9) / 0.1);
              return uv(u, cuff ? mix(h, rolled, MathUtils.smoothstep(v, 0.78, 0.93)) : h);
            }
          : "#34384a";
        d.grid(14, count, shape, fabric, side);
        d.grid(
          14,
          2,
          (u, v) => {
            const [x, y, z] = shape(u, 1);
            const tuck = (cropped ? 0.49 : 0.59) * v;
            return [mix(x, 0.126 * side, tuck), y + 0.022 * v * v, z * (1 - tuck)];
          },
          bromo ? "#805533" : "#333043",
          side,
        );
      }
  }
  return cropped;
}
