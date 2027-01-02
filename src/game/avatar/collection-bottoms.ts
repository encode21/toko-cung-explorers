import { belt, pressedDye, pockets } from "./arsa-tailoring";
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
    case "arsa":
    case "neutral":
      return undefined;
    case "basic-casual":
      if (female)
        return front
          ? [
              [500, 251, 340, 340, 403],
              [545, 229, 337, 337, 421],
              [639, 214, 328, 328, 440],
              [689, 214, 318, 337, 434],
              [939, 203, 308, 345, 446],
              [1227, 182, 299, 349, 465],
              [1254, 185, 295, 352, 462],
            ]
          : [
              [501, 716, 795, 795, 873],
              [559, 692, 797, 797, 898],
              [664, 678, 798, 798, 917],
              [705, 695, 785, 808, 905],
              [933, 684, 780, 811, 916],
              [1225, 672, 774, 818, 928],
              [1262, 666, 778, 816, 934],
            ];
      return front
        ? [
            [662, 240, 366, 366, 460],
            [698, 232, 360, 360, 458],
            [739, 235, 340, 363, 446],
            [802, 228, 316, 371, 439],
            [899, 207, 290, 369, 433],
            [1033, 200, 262, 356, 411],
            [1191, 174, 233, 353, 403],
            [1251, 164, 224, 351, 385],
          ]
        : [
            [666, 670, 781, 781, 894],
            [708, 669, 781, 781, 894],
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
            [658, 234, 360, 360, 460],
            [707, 230, 348, 348, 458],
            [753, 232, 337, 344, 450],
            [785, 227, 332, 351, 448],
            [863, 217, 318, 347, 443],
            [887, 216, 309, 349, 443],
          ]
        : [
            [658, 669, 782, 782, 897],
            [713, 668, 782, 782, 898],
            [724, 678, 779, 785, 889],
            [778, 676, 760, 804, 890],
            [884, 678, 762, 812, 894],
          ];
    case "mampang-65":
      return front
        ? [
            [644, 234, 370, 370, 456],
            [691, 229, 360, 360, 455],
            [733, 231, 333, 354, 452],
            [785, 228, 302, 348, 443],
            [930, 211, 290, 350, 430],
            [1082, 186, 253, 340, 411],
            [1233, 160, 239, 333, 402],
            [1271, 157, 232, 324, 398],
          ]
        : [
            [633, 669, 780, 780, 892],
            [700, 667, 780, 780, 895],
            [723, 681, 776, 784, 886],
            [803, 679, 752, 811, 892],
            [994, 687, 751, 823, 884],
            [1224, 678, 761, 833, 910],
            [1262, 686, 753, 835, 908],
          ];
    case "midnight-comet":
      if (female)
        return front
          ? [
              [598, 215, 325, 325, 441],
              [680, 201, 324, 324, 449],
              [737, 197, 310, 334, 447],
              [767, 195, 309, 334, 450],
              [800, 192, 305, 336, 453],
              [852, 196, 304, 337, 448],
              [969, 214, 300, 350, 444],
              [1081, 193, 288, 353, 444],
              [1192, 203, 269, 382, 433],
              [1225, 216, 253, 397, 414],
            ]
          : [
              [617, 680, 797, 797, 908],
              [681, 672, 797, 797, 919],
              [690, 695, 794, 799, 905],
              [756, 669, 784, 809, 925],
              [798, 666, 784, 811, 930],
              [857, 674, 785, 816, 924],
              [1047, 678, 768, 831, 906],
              [1132, 689, 769, 820, 901],
              [1202, 707, 741, 848, 884],
              [1234, 717, 736, 858, 877],
            ];
      return front
        ? [
            [648, 227, 355, 355, 464],
            [690, 229, 349, 349, 465],
            [742, 221, 338, 344, 457],
            [767, 214, 333, 354, 458],
            [816, 205, 322, 347, 464],
            [840, 200, 317, 346, 464],
            [883, 198, 303, 348, 461],
            [920, 210, 269, 347, 448],
            [1006, 194, 259, 352, 431],
            [1136, 164, 232, 326, 392],
            [1196, 171, 221, 338, 372],
            [1212, 173, 219, 339, 371],
          ]
        : [
            [666, 665, 782, 782, 890],
            [713, 668, 780, 780, 896],
            [733, 668, 777, 782, 899],
            [773, 659, 761, 799, 911],
            [805, 659, 760, 801, 912],
            [816, 656, 759, 803, 915],
            [841, 655, 758, 806, 917],
            [872, 657, 756, 816, 917],
            [898, 662, 756, 816, 912],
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
              [538, 238, 323, 323, 404],
              [571, 228, 324, 324, 416],
              [638, 215, 324, 324, 435],
              [677, 206, 319, 330, 442],
              [735, 201, 316, 331, 445],
            ]
          : [
              [537, 706, 795, 795, 884],
              [575, 684, 796, 796, 901],
              [630, 674, 794, 794, 913],
              [646, 673, 793, 793, 914],
              [678, 677, 788, 800, 912],
              [735, 676, 788, 800, 917],
            ];
      return front
        ? [
            [587, 251, 355, 355, 448],
            [606, 245, 355, 355, 451],
            [677, 234, 352, 352, 457],
            [707, 223, 342, 352, 462],
            [771, 214, 331, 352, 460],
            [860, 209, 316, 352, 455],
          ]
        : [
            [583, 680, 782, 782, 882],
            [626, 670, 782, 782, 893],
            [678, 672, 782, 782, 892],
            [780, 664, 768, 797, 906],
            [858, 669, 769, 809, 905],
          ];
  }
}

// Hidden waistband and illustrated fork, as fractions of panel height.
// Each drawing starts at a different hem, even for the same trousers.
function riseLandmarks(style: Style, female: boolean, front: boolean): [number, number] {
  switch (style) {
    case "basic-casual":
      return female ? [0, 0.212] : [0.074, 0.116];
    case "bromo-sunrise":
      return female ? [0.104, 0.569] : [0.051, 0.39];
    case "midnight-comet":
      return female ? [0.107, 0.18] : [0.109, 0.156];
    case "toko-cung-starter":
      return [0.27, 0.258];
    case "mampang-65":
      return front ? [0.068, 0.139] : [0.022, 0.18];
    case "arsa":
    case "neutral":
      return [0, 0];
  }
}

export function drawBottom(
  d: ClothBuilder,
  style: Style,
  female: boolean,
  shoes?: Collection | "senja" | "awan" | "lensa" | "arsa",
) {
  const formal = style === "arsa";
  const bromo = style === "bromo-sunrise",
    comet = style === "midnight-comet";
  const skirt = female && (style === "toko-cung-starter" || style === "mampang-65");
  const cropped = bromo || skirt || style === "toko-cung-starter";
  const basic = style === "basic-casual";
  const varsity = style === "mampang-65";
  const waist = formal ? 1.092 : female ? (bromo ? 1.147 : 1.126) : 1.061;
  const tucked = shoes === "senja" && !cropped;
  const end = formal
    ? 0.145
    : tucked
      ? 0.243
      : bromo
        ? female
          ? 0.707
          : 0.645
        : cropped
          ? 0.634
          : comet
            ? 0.15
            : shoes === "bromo-sunrise"
              ? 0.187
              : basic || varsity || shoes === "lensa"
                ? 0.209
                : 0.133;
  if (skirt) {
    const pleated = style === "toko-cung-starter";
    const hem = pleated ? 0.682 : 0.684;
    const flare = pleated ? 0.329 : 0.31;
    const skirtSections: Section[] = [
      [waist, 0.166, 0.126],
      [waist - 0.041, 0.175, 0.132],
      [waist - 0.052, 0.174, 0.13],
      [0.986, 0.193, 0.153],
      [0.926, 0.214, 0.164],
      [0.813, 0.258, 0.184],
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
              [538, 254, 412],
              [561, 244, 417],
              [664, 215, 447],
              [729, 206, 446],
            ]
          : [
              [534, 708, 882],
              [554, 698, 892],
              [620, 689, 901],
              [729, 665, 925],
            ];
      const surface = shell(skirtSections, face, ([x, y, z], u, v) => {
        // A knife pleat is a narrow inset between two flat faces. Use
        // the projected fabric width to align each inset with the ink.
        const across = Math.cos(u * Math.PI);
        const dart = MathUtils.smoothstep(v, 0.09, 0.82);
        const fold = pleated ? Math.max(0, Math.cos(4 * Math.PI * across)) ** 3 : 0;
        const seam = Math.abs(across);
        return [x, y + dart * (0.02 * seam * seam + 0.006 * fold), z * (1 - 0.065 * dart * fold)];
      });
      const columns = pleated ? 48 : 32;
      const fabric = panel(chart as Point[]);
      d.grid(columns, 20, surface, (u, v) => {
        // Keep the star and stitched pockets below the shorter jacket.
        const opening = pleated ? 0 : face < 0 ? 0.267 : 0.24;
        const [x, y] = fabric(u, Math.max(0, (v - opening) / (1 - opening)));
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
              const border = Math.min(comet || bromo ? 3 : 5, (li - l) * 0.12, (r - ri) * 0.12);
              return left
                ? [y, l + border, li - (li === ri ? 0 : border)]
                : [y, ri + (li === ri ? 0 : border), r - border];
            }),
          );
        const wide = female && basic;
        const cuff = style === "mampang-65" || wide;
        // Keep straight denim, flared denim, gathered joggers and shorts on
        // separate blocks. Each finish has a supporting row above the turn.
        let rows: Section[] = [
          [waist, 0.096, 0.132],
          [waist - 0.052, 0.111, 0.144],
          [0.948, 0.119, 0.16],
          [0.891, formal ? 0.109 : 0.125, 0.157],
          [0.823, formal ? 0.101 : 0.126, 0.148],
        ];
        if (cropped) {
          rows.push(
            [end + 0.077, 0.133, 0.14],
            [end + 0.052, 0.132, 0.138],
            [end + 0.043, 0.145, 0.148],
            [end, 0.144, 0.147],
          );
        } else if (formal) {
          rows.push(
            [0.72, 0.102, 0.133],
            [0.591, 0.103, 0.113],
            [0.548, 0.106, 0.117],
            [0.49, 0.101, 0.11],
            [0.305, 0.094, 0.102],
            [0.256, 0.099, 0.109],
            [0.229, 0.091, 0.097],
            [0.201, 0.107, 0.12],
            [0.174, 0.093, 0.099],
            [end, 0.088, 0.095],
          );
        } else if (comet) {
          rows.push(
            [0.722, 0.132, 0.146],
            [0.617, 0.122, 0.128],
            [0.572, 0.117, 0.124],
            [0.518, 0.121, 0.126],
            [0.463, 0.131, 0.133],
            [0.423, 0.136, 0.136],
            [0.381, 0.119, 0.122],
            [0.353, 0.141, 0.139],
            [0.328, 0.119, 0.11],
            [0.299, 0.074, 0.076],
            [0.23, 0.066, 0.072],
            [end, 0.055, 0.055],
          );
        } else if (wide) {
          rows.push(
            [0.709, 0.131, 0.135],
            [0.58, 0.133, 0.129],
            [0.367, 0.142, 0.137],
            [end + 0.06, 0.147, 0.14],
            [end + 0.05, 0.162, 0.147],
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
            rows.push([end + 0.071, 0.12, 0.115], [end + 0.047, 0.134, 0.123], [end, 0.128, 0.124]);
          else
            rows.push(
              [end + 0.081, 0.103, 0.104],
              [end + 0.045, 0.115, 0.116],
              [end + 0.028, 0.104, 0.108],
              [end, 0.096, 0.097],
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
          const join = MathUtils.smoothstep(y, fork, 0.902);
          const high = MathUtils.smoothstep(waist - y, 0, waist - 0.925);
          const breadth = mix(
            formal ? 0.199 : female ? 0.166 : bromo ? 0.187 : 0.18,
            bromo && female ? 0.24 : formal ? 0.221 : 0.236,
            high,
          );
          const depth = mix(formal ? 0.143 : 0.131, 0.161, high);
          const split = MathUtils.smoothstep(fork - y, 0, 0.117);
          // Ease the outer seam, keeping the inseam away from the opposite leg.
          const inner = mix(0.126, wide || cropped ? 0.118 : comet ? 0.115 : 0.105, split);
          const inseam = Math.max(0, Math.cos(edge * Math.PI));
          const leg =
            0.126 +
            (edge < 0.5 && y >= fork ? -0.126 * inseam : Math.max(side * x, -inner * inseam));
          const room = Math.max(0, edge - 0.5) * 2;
          const pocket =
            comet || bromo
              ? MathUtils.smoothstep(edge, 0.52, 0.72) *
                MathUtils.smoothstep(v, bromo ? 0.29 : 0.312, bromo ? 0.31 : 0.325) *
                (1 - MathUtils.smoothstep(v, bromo ? 0.79 : 0.535, bromo ? 0.84 : 0.551))
              : 0;
          const drop = MathUtils.smoothstep(fork - y, 0, 0.17);
          const fold = cropped
            ? 0
            : (formal ? (y < 0.29 ? 0.006 : 0.001) : wide ? 0.002 : comet ? 0.007 : 0.004) *
              drop *
              (1 -
                (formal
                  ? MathUtils.smoothstep(v, 0.96, 1)
                  : MathUtils.smoothstep(v, 0.787, 0.841))) *
              Math.sin(61 * v + side * 0.69 + 4 * edge + face * 2 * Math.sin(Math.PI * u));
          const tilt = (bromo && female ? 0.004 : -0.006) * v * (edge - 0.5) * drop;
          const release = cropped
            ? bromo && female
              ? 0.031
              : 0.006
            : wide
              ? 0.026
              : comet
                ? 0.021
                : 0.001;
          return [
            side *
              (mix(leg, breadth * Math.sin(angle), join) +
                room *
                  (drop * release * (comet ? 1 - MathUtils.smoothstep(v, 0.748, 0.831) : 1) +
                    fold) +
                pocket * (comet ? 0.019 : 0.012)),
            y + tilt * (1 - join),
            face *
              (mix(Math.abs(z), depth * Math.cos(angle), join) +
                (formal
                  ? 0.012 *
                    Math.max(0, 1 - 8 * Math.abs(u - 0.5)) *
                    drop *
                    MathUtils.smoothstep(y, 0.19, 0.36)
                  : 0) +
                (fold + (comet ? 0.032 : 0.018) * pocket) * Math.sin(Math.PI * u)),
          ];
        });
        // The crotch of the drawing and the shared fork must coincide.
        // Above it, the two sides are quadrants of ONE waistband. Below,
        // each is a half-leg. Switching between the two keeps the fly straight.
        const [overlap, crotch] = riseLandmarks(style, female, face > 0);
        const rise = (waist - fork) / (waist - end);
        // Compute the unwrapped width once per ring. The print and
        // geometry share this scan, before Blender applies drape offsets.
        const columns = 14;
        const span = Array.from({ length: count + 1 }, (_, j) => {
          const v = j / count;
          const inner = Math.abs(shape(left ? 1 : 0, v)[0]);
          const outer = Math.abs(shape(left ? 0 : 1, v)[0]);
          return { inner, width: outer - inner };
        });
        const fabric = uv
          ? (u: number, v: number) => {
              const above = MathUtils.clamp((v - overlap) / (rise - overlap), 0, 1);
              const below = Math.max(0, (v - rise) / (1 - rise));
              const finish = comet ? MathUtils.smoothstep(v, 0.34, 0.88) : 0;
              const h =
                v <= rise ? above * crotch : mix(crotch, 1, Math.min(1, below + 0.133 * finish));
              const { inner, width } = span[Math.round(v * count)]!;
              const half = MathUtils.clamp((Math.abs(shape(u, v)[0]) - inner) / width, 0, 1);
              // A cargo pocket wraps the outside of the thigh. Keep the flap
              // and rectangular clasp just inside its facing surface.
              const pocket = comet
                ? MathUtils.smoothstep(h, 0.14, 0.21) * (1 - MathUtils.smoothstep(h, 0.425, 0.49))
                : bromo
                  ? 0.49 *
                    MathUtils.smoothstep(h, 0.275, 0.37) *
                    (1 - MathUtils.smoothstep(h, 0.78, 0.86))
                  : 0;
              const p = half + pocket * Math.min(0.186 * half, 1 - half);
              const mapped = Math.acos(MathUtils.clamp(1 - 2 * p, -1, 1)) / Math.PI;
              const rolled = mix(wide ? 0.958 : face > 0 ? 0.949 : 0.954, 1, (v - 0.924) / 0.076);
              return uv(
                left ? 1 - mapped : mapped,
                cuff ? mix(h, rolled, MathUtils.smoothstep(v, 0.78, 0.93)) : h,
              );
            }
          : "#34384a";
        d.grid(columns, count, shape, formal ? pressedDye : fabric, side);
        if (formal) pockets(d, shape, left, side, face);
        if (comet && !female) {
          // The buckle ends at the edge of the front/back drawing. Close
          // the gusset between them with the same dark canvas as the bag.
          d.grid(
            6,
            8,
            (u, v) => {
              const t = mix(0.754, 1, u);
              const [x, y, z] = shape(left ? 1 - t : t, mix(0.332, 0.513, v));
              return [x + side * 0.012, y, z + face * (1 - u) * 0.028];
            },
            "#332a33",
            side,
          );
          // Close the outside rail where the artwork ends at the seam.
          if (!left || face < 0) {
            d.grid(
              2,
              2,
              (u, v) => {
                const t = mix(0.724, 0.766, u);
                const yAt = face > 0 ? mix(0.379, 0.421, v) : mix(0.354, 0.392, v);
                const [x, y, z] = shape(left ? 1 - t : t, yAt);
                return [x + side * 0.014, y, z + face * (0.039 + 0.003 * Math.sin(Math.PI * u))];
              },
              "#bc80da",
              side,
            );
          }
        }
        d.grid(
          columns,
          2,
          (u, v) => {
            const [x, y, z] = shape(u, 1);
            const tuck = (cropped ? 0.49 : 0.59) * v;
            return [mix(x, 0.126 * side, tuck), y + 0.022 * v * v, z * (1 - tuck)];
          },
          formal ? "#17181e" : bromo ? "#805533" : "#333043",
          side,
        );
      }
  }
  if (formal) belt(d);
  return cropped;
}
