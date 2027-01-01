import type { ClothBuilder, Collection } from "./collection-pattern";

type Point = [number, number, number];

// Sections from the heel to the tip. Dimensions are thousandths of the
// wardrobe's standing-space unit. The first two columns describe the last,
// the rest describe the instep of a trainer, a high-top and a hiking boot.
const sections = [
  [-108, 0, 104, 125, 136],
  [-103, 43, 134, 160, 184],
  [-88, 64, 147, 178, 210],
  [-59, 73, 148, 192, 223],
  [-17, 75, 157, 199, 228],
  [20, 73, 162, 200, 225],
  [47, 71, 165, 198, 222],
  [68, 71, 156, 184, 204],
  [92, 74, 142, 159, 167],
  [119, 79, 127, 140, 141],
  [148, 80, 116, 127, 125],
  [177, 75, 112, 120, 117],
  [201, 61, 108, 116, 113],
  [216, 38, 101, 110, 107],
  [222, 0, 91, 100, 97],
] as const;
const last = sections.length - 1;
const lerp = (a: number, b: number, t: number) => a + t * (b - a);
const tau = Math.PI * 2;

function section(t: number, column: 0 | 1 | 2 | 3 | 4) {
  const i = Math.max(0, Math.min(last - 1, Math.floor(t)));
  return lerp(sections[i]![column], sections[i + 1]![column], t - i);
}

export function drawShoes(
  d: ClothBuilder,
  style: Collection | "neutral",
  female: boolean,
  cropped: boolean,
) {
  const boot = style === "bromo-sunrise";
  const comet = style === "midnight-comet";
  const varsity = style === "mampang-65";
  const polo = style === "toko-cung-starter";
  const plain = style === "neutral";
  const red = "#982c36";
  const leather = boot
    ? "#ac542f"
    : comet
      ? "#302638"
      : plain
        ? "#424451"
        : polo
          ? "#ffe6ce"
          : "#f8ece9";
  const outsole = boot ? "#382f2b" : comet ? "#312b38" : varsity || polo ? "#c18148" : "#cabbb6";
  const collar = boot
    ? "#4e332d"
    : comet
      ? "#948adc"
      : varsity || polo
        ? red
        : plain
          ? "#313343"
          : female
            ? "#ec9a9c"
            : "#e3d8d6";
  const laces = boot ? "#ffb843" : comet ? "#ddaaff" : varsity ? "#ffe4cf" : "#fff6eb";
  const sole = boot ? "#5a4740" : comet ? "#f0deea" : varsity || polo ? "#fce5cb" : "#fff4f1";
  const throat = boot
    ? "#71331e"
    : comet
      ? "#8276ce"
      : polo
        ? "#e0b99a"
        : varsity
          ? red
          : "#cfbdbc";
  const tongue = comet ? "#a295e7" : boot ? "#8a3f23" : polo || varsity ? "#f2cdb4" : "#e3d3d0";
  const girth = (female ? 0.95 : 1) * (boot || comet ? 1.07 : 1);

  for (const side of [-1, 1]) {
    const point = (x: number, y: number, z: number): Point => [
      (126 * side + x * girth) / 1000,
      y / 1000,
      z / 1000,
    ];
    const arc = (t: number) => Math.max(0, t - 10) ** 2 * 0.55;
    const welt = (t: number) =>
      (boot ? 72 : comet ? 84 : 68) + arc(t) + (comet ? Math.cos(t * 0.72) * 6 : 0);

    // The outsole, raised foxing and piping use the same curved footprint.
    function rim(color: string, levels: [number, number][]) {
      d.grid(
        2 * last,
        levels.length - 1,
        (u, v) => {
          const t = last * (1 - Math.abs(2 * u - 1));
          const [height, width] = levels[Math.round(v * (levels.length - 1))]!;
          const x = section(t, 1) * width * (u < 0.5 ? 1 : -1);
          return point(x, lerp(36 + arc(t), welt(t), height), section(t, 0));
        },
        color,
        side,
      );
    }
    rim(outsole, [
      [boot ? 0.27 : 0, 0],
      [boot ? 0.27 : 0, 1.03],
      [0.49, 1.09],
    ]);
    rim(sole, [
      [0.49, 1.09],
      [0.9, 1.09],
      [1, 1],
    ]);
    rim(boot ? "#302122" : comet ? "#baa4bf" : "#d3b7a6", [
      [1, 1],
      [1.055, 1],
    ]);

    // A cross-section follows the rounded upper. Seams, toe panel, tongue,
    // laces and eyelets all follow the same surface, even on the high boot.
    function shell(t: number, a: number, lift = 0): Point {
      const h = section(t, boot ? 4 : comet ? 3 : 2);
      const base = welt(t) + (welt(t) - 36 - arc(t)) * 0.055;
      const x = (section(t, 1) + lift) * Math.sin(a);
      const y = lerp(base, h, Math.cos(a) ** 0.68) + lift;
      return point(x, y, section(t, 0));
    }
    const edge = Math.PI * 0.5;
    const cap = boot ? "#473534" : varsity ? red : comet ? "#46394e" : polo ? "#ebcaaa" : "#e3d3d0";
    const tip = boot ? 11 : varsity || comet ? 12 : last;
    const heel = varsity ? 3 : 0;
    // Split the mesh at the two seams so a convex toe never clips the end panels.
    const upper = (from: number, to: number, color: string) => {
      if (to > from)
        d.grid(12, to - from, (u, v) => shell(lerp(from, to, v), (2 * u - 1) * edge), color, side);
    };
    upper(0, heel, red);
    upper(heel, tip, leather);
    upper(tip, last, cap);
    if (!plain) {
      // Low, curved U-shaped seam around the toe box.
      d.grid(
        12,
        3,
        (u, v) => {
          const a = (2 * u - 1) * edge;
          const toe = (boot ? 10.9 : varsity ? 11.8 : 12.3) - 2.35 * Math.abs(Math.sin(a)) ** 2;
          return shell(lerp(toe, tip === last ? toe + 0.24 : tip + 0.2, v), a, 2.4);
        },
        cap,
        side,
      );

      const start = boot ? 5.1 : 5.5;
      const end = 10.55;
      d.grid(6, 7, (u, v) => shell(lerp(start, end, v), (2 * u - 1) * 0.52, 4), tongue, side);
      for (const sign of [-1, 1]) {
        d.grid(
          2,
          7,
          (u, v) => shell(lerp(start, end, v), sign * (0.418 + u * 0.26), 5),
          throat,
          side,
        );
        // Contrasting heel counter, sloping down towards the outer sole.
        d.grid(
          4,
          5,
          (u, v) => {
            const t = lerp(3, 6, v);
            const low = 0.35 + 0.86 * v;
            return shell(t, sign * lerp(low, edge, u), 3);
          },
          boot ? "#843a21" : comet ? "#564472" : varsity ? red : polo ? "#f4d5bc" : "#f2e1de",
          side,
        );
      }
      const count = boot ? 5 : 4;
      for (let i = 0; i < count; i++) {
        const at = lerp(start + 0.53, end - 0.6, i / (count - 1));
        for (const sign of [-1, 1]) {
          d.grid(
            7,
            1,
            (u, v) =>
              shell(
                at + v * Math.cos(u * tau) * 0.3,
                sign * (0.5 + v * Math.sin(u * tau) * 0.097),
                8,
              ),
            boot ? "#ecad48" : comet ? "#9b8ca5" : "#bfa793",
            side,
          );
        }
        d.grid(
          6,
          2,
          (u, v) => {
            const a = (2 * u - 1) * 0.5;
            const slope = (i % 2 === 0 ? 1 : -1) * (comet ? 0.61 : 0.24);
            return shell(
              at + slope * a + (v - 0.5) * 0.32 - 0.15 * Math.sin(u * Math.PI),
              a,
              10 + 2 * Math.sin(v * Math.PI),
            );
          },
          laces,
          side,
        );
      }
    }

    // Padded opening around the ankle, with a higher heel tab.
    d.grid(
      16,
      4,
      (u, v) => {
        const a = u * tau;
        const back = (1 - Math.cos(a)) / 2;
        const radius = 58 + 23 * Math.sin(Math.PI * v);
        return point(
          Math.sin(a) * radius,
          (boot ? 222 : comet ? 194 : 154) + 12 * back - 42 * v + 5 * Math.sin(Math.PI * v),
          -19 + Math.cos(a) * (radius + 9),
        );
      },
      collar,
      side,
    );

    if (comet) {
      // The purple insert wraps around the heel and has a bright central flare.
      for (const [t, radius, color] of [
        [0.2, 1.11, "#553077"],
        [0.32, 1.13, "#a349f2"],
        [0.52, 1.15, "#d388ff"],
      ] as const) {
        d.grid(
          14,
          1,
          (u, v) => {
            const k = 2 * u - 1;
            const i = Math.abs(k) * 3.6;
            const y = lerp(t, 1.02 - 0.28 * k * k, v);
            return point(
              Math.sign(k) * radius * section(i, 1),
              lerp(36, welt(i), y),
              section(i, 0) - 3 * radius,
            );
          },
          color,
          side,
        );
      }
      d.grid(
        2,
        1,
        (u, v) => point(24 * (u - 0.5), 62 + (v * 2 - 1) * (1 - Math.abs(2 * u - 1)) * 13, -112),
        "#f7deff",
        side,
      );
    }
    if (boot) {
      d.grid(
        2,
        4,
        (u, v) => point((2 * u - 1) * 15, 83 + v * 143, -109 - 5 * Math.sin(Math.PI * v)),
        "#c1683c",
        side,
      );
      // Separate lugs leave daylight at the arch.
      for (const t of [1.6, 2.5, 3.35, 7, 8, 9, 10, 11, 12]) {
        d.grid(
          8,
          2,
          (u, v) => {
            const a = u * tau + Math.PI / 8;
            const scale = v === 0 ? 0 : 1;
            return point(
              scale * Math.cos(a) * section(t, 1) * 1.1,
              36 + arc(t) + Math.max(0, v - 0.5) * 28,
              section(t, 0) + scale * Math.sin(a) * 14,
            );
          },
          outsole,
          side,
        );
      }
    }

    if (cropped && (polo || boot || (varsity && female))) {
      const height = boot ? 398 : female ? 294 : 328;
      const knit = "#fff1dd";
      const stripe = boot ? "#29524c" : red;
      const rows: [number, number, string][] = varsity
        ? [
            [130, 59, knit],
            [184, 62, knit],
            [201, 68, knit],
            [212, 61, knit],
            [222, 67, knit],
            [236, 63, knit],
            [254, 68, knit],
            [265, 63, knit],
            [height, 65, knit],
            [height + 1, 48, knit],
          ]
        : [
            [130, 57, knit],
            [191, 59, knit],
            [height - 68, 69, knit],
            [height - 55, 70, stripe],
            [height - 44, 70, knit],
            [height - 32, 71, stripe],
            [height, 72, knit],
            [height + 1, 49, knit],
          ];
      for (let i = 1; i < rows.length; i++) {
        const [h0, r0] = rows[i - 1]!;
        const [h1, r1, color] = rows[i]!;
        d.grid(
          16,
          1,
          (u, v) => {
            const r = lerp(r0, r1, v);
            return [
              side * 0.126 + (Math.sin(u * tau) * r) / 1000,
              lerp(h0, h1, v) / 1000,
              (Math.cos(u * tau) * r) / 1000,
            ];
          },
          color,
          side,
          "bottom",
        );
      }
    }
  }
}
