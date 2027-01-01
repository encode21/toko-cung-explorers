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
    ? "#9c4527"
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
  const laces = boot ? "#ed9d31" : comet ? "#deb2ff" : varsity ? "#ffe4cf" : "#fff6eb";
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
  const tongue = comet ? "#9787e0" : boot ? "#6b2d1b" : polo || varsity ? "#edc3a2" : "#d8c6c5";
  // Expand from the planted outsole, not from the ankle. The heel and
  // toe remain on the same ground plane as the bind pose.
  const girth = (female ? 0.95 : 1) * (plain ? 1 : boot ? 1.37 : comet ? 1.33 : 1.26);
  const heightScale = plain ? 1 : boot ? 1.77 : comet ? 1.62 : 1.49;

  for (const side of [-1, 1]) {
    const point = (x: number, y: number, z: number): Point => [
      (126 * side + x * girth) / 1000,
      (36 + (y - 36) * heightScale) / 1000,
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
    const cap = boot ? "#493433" : varsity ? red : comet ? "#46394e" : polo ? "#ebcaaa" : "#e3d3d0";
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

      const start = boot ? 5.1 : comet ? 5.1 : 5.5;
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
        // Cross the hiking laces between successive eyelets.
        if (boot && i === count - 1) continue;
        for (const crossing of boot ? [-1, 1] : [1])
          d.grid(
            6,
            2,
            (u, v) => {
              const a = (2 * u - 1) * 0.5;
              const slope = boot ? crossing * 1.08 : (i % 2 === 0 ? 1 : -1) * (comet ? 0.87 : 0.19);
              return shell(
                at +
                  slope * a +
                  (boot ? 0.54 : 0) +
                  (v - 0.5) * (comet ? 0.4 : 0.32) -
                  0.055 * Math.sin(u * Math.PI),
                a,
                10 + crossing * 1.1 + 2 * Math.sin(v * Math.PI),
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
        const radius =
          (plain ? 58 : boot ? 59 : 52) +
          (plain ? 23 : boot || comet ? 21 : 14) * Math.sin(Math.PI * v);
        return point(
          Math.sin(a) * radius,
          (boot ? 222 : comet ? 194 : 154) +
            12 * back -
            (plain ? 42 : boot ? 51 : 37) * v +
            5 * Math.sin(Math.PI * v),
          -19 + Math.cos(a) * (radius + 9),
        );
      },
      collar,
      side,
    );

    if (!plain) {
      // A stitched heel patch follows the heel curve. The top tucks
      // into the collar, the bottom terminates clear of the piping.
      const counter = boot ? "#964024" : comet ? "#9389d1" : varsity ? "#fbe3c4" : collar;
      d.grid(
        12,
        3,
        (u, v) => {
          const k = 2 * u - 1;
          const i = Math.abs(k) * (2.7 - v * 0.65) * (boot || comet ? 1 : 0.74);
          const bottom = boot ? 116 : comet ? 148 : varsity ? 127 : 111;
          const top = boot ? 187 : comet ? 188 : 143;
          return point(
            Math.sign(k) * section(i, 1) * 1.03,
            lerp(bottom + k * k * 8, top, v),
            section(i, 0) - 3,
          );
        },
        counter,
        side,
      );
    }
    if (comet) {
      // The purple insert wraps around the heel and has a bright central flare.
      for (const [t, radius, color] of [
        [0.18, 1.11, "#553077"],
        [0.33, 1.13, "#9941dd"],
        [0.48, 1.15, "#d388ff"],
      ] as const) {
        d.grid(
          14,
          1,
          (u, v) => {
            const k = 2 * u - 1;
            const i = Math.abs(k) * 3.6;
            const y = lerp(t, 1.07 - 0.51 * k * k - 3 * (radius - 1.11), v);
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
        (u, v) => point(52 * (u - 0.5), 68 + (v * 2 - 1) * (1 - Math.abs(2 * u - 1)) * 9, -114),
        "#f7deff",
        side,
      );
    }
    if (boot) {
      // Stitch the ankle wrap into the heel, clear of the pull-loop.
      for (const [height, band] of [
        [158, "#713423"],
        [164, "#b5643f"],
        [174, "#713423"],
      ] as const)
        d.grid(
          10,
          1,
          (u, v) => {
            const k = 2 * u - 1;
            const i = Math.abs(k) * 2.9;
            return point(
              Math.sign(k) * section(i, 1) * 1.005,
              height + v * (height === 164 ? 10 : 5),
              section(i, 0) - 5,
            );
          },
          band,
          side,
        );
      // The visible toe and heel lugs share the sole outline.
      for (const dir of [-1, 1]) {
        for (const n of [-2, -1, 0, 1, 2]) {
          d.grid(
            2,
            1,
            (u, v) => {
              const i = (n + 0.24 * (u - 0.5)) * 0.49;
              const t = dir < 0 ? Math.abs(i) * 1.6 : last - Math.abs(i) * 1.75;
              return point(
                Math.sign(i) * section(t, 1) * 1.08,
                36 + 12 * v + arc(t),
                section(t, 0) + dir * 2,
              );
            },
            "#271c1b",
            side,
          );
        }
      }
      d.grid(
        2,
        4,
        (u, v) => point((2 * u - 1) * 15, 124 + v * 103, -112 - 4 * Math.sin(Math.PI * v)),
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
      const height = boot ? 413 : female ? (polo ? 285 : 277) : 302;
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
            [height - 60, 61, knit],
            [height - 50, 61, stripe],
            [height - 41, 61, knit],
            [height - 31, 62, stripe],
            [height, 63, knit],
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
              side * 0.126 + (Math.sin(u * tau) * r) / 1080,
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
