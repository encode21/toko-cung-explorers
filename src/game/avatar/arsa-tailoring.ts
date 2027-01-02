import { MathUtils } from "three";
import { mix, tau, type Point, type ClothBuilder } from "./collection-pattern";

type Surface = (u: number, v: number) => Point;
const { smoothstep } = MathUtils;
const cotton = ["#aaaab9", "#c2c4d1", "#d6d8e2", "#e5e6ed", "#f2f2f7", "#fcfcfe"];
const wool = ["#13131b", "#1b1c25", "#23252e", "#2c2e39", "#353843", "#3e414c"];
const tint = (palette: string[], value: number) =>
  palette[MathUtils.clamp(Math.round(value), 0, palette.length - 1)]!;
const ridge = (x: number) => Math.max(0, 1 - Math.abs(x));

// Pin the centre for the button tape. Tension radiates from the sides
// where the tucked fabric gathers, fading out below the belt.
function dart(x: number, y: number) {
  const a = Math.abs(x);
  return (
    smoothstep(a, 0.018, 0.14) *
    (1 - smoothstep(a, 0.18, 0.23)) *
    smoothstep(y, 1.087, 1.13) *
    (1 - smoothstep(y, 1.21, 1.33)) *
    Math.sin(114 * (y - 0.41 * a) + 1.1 * Math.cos(27 * x))
  );
}

export function shirtDrape(x: number, y: number) {
  return 0.006 * dart(x, y);
}

export function cottonDye(u: number, _v: number, [x, y]: Point) {
  const a = Math.abs(x);
  const pleat = ridge((y - 1.209 - a * 0.72) / 0.045) * smoothstep(a, 0.07, 0.17);
  return tint(
    cotton,
    4.85 -
      1.37 * Math.abs(u * 2 - 1) ** 2 -
      1.7 * pleat +
      1.25 * dart(x, y) -
      1.2 * ridge((y - 1.105) / 0.034) -
      0.9 * smoothstep(y, 1.54, 1.62),
  );
}
export function sleeveDye(u: number, v: number, [, y]: Point) {
  const wrinkle =
    Math.sin(v * 60 + Math.sin(Math.PI * u) * 2) *
    smoothstep(v, 0.38, 0.67) *
    (1 - smoothstep(v, 0.77, 0.81));
  return tint(
    cotton,
    2.15 + 3 * smoothstep(y, 1.447, 1.57) + 1.4 * wrinkle - 1.8 * ridge((v - 0.8) / 0.043),
  );
}

export function rolledBand(d: ClothBuilder, cut: Surface, side: number, axis: number) {
  // Turned cotton, then the second, narrower fold. Both use the sleeve
  // station itself so the cuff follows the elbow without a second pivot.
  const folds = [
    [0.807, 0.885],
    [0.88, 1],
  ] as const;
  for (const [a, b] of folds) {
    d.grid(
      10,
      5,
      (u, v) => {
        const [x, y, z] = cut(u, mix(a, b, v));
        const r = 1 + [0.001, 0.065, 0.079, 0.076, 0.057, 0][Math.round(v * 5)]!;
        return [x, mix(axis, y, r), z * r];
      },
      (_u, v, [, y]) =>
        tint(
          cotton,
          1.2 + 2.1 * smoothstep(y, 1.465, 1.57) + [0, 1, 2, 1.4, 0.7, -1][Math.round(v * 5)]!,
        ),
      side,
      "top",
      true,
    );
  }
}

// Work in panel coordinates for the seams, so the pocket, button facing
// and yoke deform with the same joints as the cloth beneath them.
export function shirtFinish(d: ClothBuilder, surface: Surface, face: number) {
  const onPanel = (u: number, v: number, lift: number): Point => {
    const [x, y, z] = surface(u, v);
    return [x, y, z + face * lift];
  };
  if (face < 0) {
    d.grid(
      26,
      2,
      (u, v) => onPanel(0.055 + 0.89 * u, 0.27 + 0.006 * v + 0.002 * Math.sin(Math.PI * u), 0.004),
      (_, v) => (v === 1 ? "#fbfbff" : "#d9dce6"),
    );
    return;
  }
  d.grid(
    6,
    22,
    (u, v) =>
      onPanel(0.477 + 0.046 * u, mix(0.218, 0.91, v), 0.005 + 0.003 * Math.sin(Math.PI * u)),
    (u) => (u === 0 || u === 1 ? "#c2c4d0" : u < 0.27 ? "#dee0eb" : "#fdfdff"),
  );
  for (const v of [0.258, 0.401, 0.544, 0.687, 0.83]) {
    const [, y, z] = onPanel(0.5, v, 0.01);
    d.grid(
      10,
      4,
      (u, t) => {
        const a = u * tau,
          r = 0.011 * [0.94, 1, 0.87, 0.64, 0][Math.round(t * 4)]!;
        return [Math.sin(a) * r, y + Math.cos(a) * r, z + t * 0.005];
      },
      (_, t) => ["#898c9d", "#b3b8c4", "#ffffff", "#f4f4fc", "#bfc3ce"][Math.round(t * 4)]!,
    );
  }
  // Wearer's left, folded lip, mitred bottom corners and inset stitch.
  d.grid(
    8,
    8,
    (u, v) =>
      onPanel(
        0.579 + 0.142 * u,
        0.305 + 0.185 * v - 0.022 * Math.max(0, Math.abs(u - 0.5) * 4 - 1) * v ** 4,
        0.006 + 0.003 * Math.sin(Math.PI * u),
      ),
    (u, v) =>
      v === 0
        ? "#fbfbff"
        : v === 1 || u === 0 || u === 1
          ? "#c8cbd8"
          : v === 0.125
            ? "#d7d9e4"
            : "#f7f8fd",
  );

  // Inner opening, two folded leaves and a stand that wraps the neck.
  d.grid(
    8,
    8,
    (u, v) => [
      (u - 0.5) * mix(0.133, 0.001, v),
      mix(1.619, 1.495, v),
      0.102 + 0.048 * v + 0.009 * Math.sin(v * Math.PI),
    ],
    "skin",
  );
  d.grid(
    36,
    4,
    (u, v) => {
      const a = mix(0.61, tau - 0.61, u),
        r = mix(0.112, 0.093, v);
      return [r * Math.sin(a), 1.592 + 0.063 * v - 0.015 * Math.cos(a), r * Math.cos(a) * 1.1];
    },
    (_, v) => (v === 0 ? "#a3a6b6" : v === 1 ? "#fefeff" : "#e5e8f2"),
  );
  for (const s of [-1, 1]) {
    d.grid(
      2,
      8,
      (u, v) => [
        s * (0.0665 * (1 - v) + 0.009 * u),
        1.618 - 0.127 * v,
        0.105 + 0.048 * v + 0.009 * Math.sin(v * Math.PI),
      ],
      (u) => (u === 0 ? "#aaaabb" : "#fffffe"),
    );
    d.grid(
      7,
      8,
      (u, v) => {
        const f = s === 1 ? u : 1 - u;
        return [
          s * mix(0.05 + 0.052 * f, 0.034 + 0.085 * f, v),
          mix(1.639 + 0.01 * f, 1.57 - 0.046 * f, v),
          mix(0.096 - 0.079 * f, 0.151 - 0.008 * f, v) + 0.019 * Math.sin(Math.PI * v),
        ];
      },
      (u, v) => (v === 1 || u === 0 || u === 1 ? "#a9abbd" : v <= 0.25 ? "#e5e7f0" : "#ffffff"),
    );
  }
}

export function pressedDye(u: number, v: number, [, y]: Point) {
  const c = ridge((u - 0.5) / 0.08);
  return tint(
    wool,
    2.87 -
      1.45 * Math.abs(2 * u - 1) ** 2 +
      (1 - smoothstep(y, 0.84, 1)) * (1.67 * c - 1.11 * ridge((u - 0.59) / 0.075)) +
      2.25 *
        Math.sin(88 * v + u * 6) *
        (ridge((y - 0.23) / 0.12) + 0.7 * ridge((y - 0.56) / 0.075)) -
      1.2 * smoothstep(y, 0.979, 1.075) -
      1.2 * ridge((Math.abs(u - 0.5) - 0.11) / 0.06) * smoothstep(y, 0.845, 1),
  );
}

export function pockets(
  d: ClothBuilder,
  shape: Surface,
  left: boolean,
  side: number,
  face: number,
) {
  const seam = (u: number, v: number): Point => {
    const w = face > 0 ? 0.56 + 0.332 * v + 0.033 * u : 0.18 + 0.406 * u;
    const [x, y, z] = shape(left ? 1 - w : w, face > 0 ? 0.052 + 0.146 * v : 0.102 + 0.014 * v);
    return [x + side * 0.005, y, z + face * 0.005];
  };
  d.grid(
    face > 0 ? 2 : 8,
    face > 0 ? 8 : 2,
    seam,
    (u, v) => ((face > 0 ? u : v) === 0 ? "#444654" : "#14141e"),
    side,
  );
}

export function belt(d: ClothBuilder) {
  const point = (a: number, v: number, lift: number): Point => [
    Math.sin(a) * (0.211 + lift),
    1.098 - 0.053 * v,
    Math.cos(a) * (0.15 + lift),
  ];
  const leather = ["#393641", "#14141c", "#262630", "#191922", "#101019", "#44414b"];
  d.grid(
    48,
    5,
    (u, v) => point(tau * u, v, 0.004 * Math.sin(v * Math.PI)),
    (_, v) => leather[Math.round(v * 5)]!,
  );
  for (const a of [-2.19, -1.25, -0.49, 0.49, 1.25, 2.19, Math.PI]) {
    d.grid(
      3,
      4,
      (u, v) => point(a + 0.09 * (u - 0.5), 1.21 * v - 0.1, 0.006 + 0.006 * Math.sin(v * Math.PI)),
      (u, v) => (v === 1 ? "#12121b" : u === 0 ? "#44444e" : "#30303b"),
    );
  }
  // Closed bevel around an open brushed-steel frame. The tongue lies
  // over the belt and the strap continues through the first keeper.
  const steel = ["#686775", "#e1e2eb", "#fffef8", "#a4a4b1", "#51525e"];
  d.grid(
    8,
    4,
    (u, v) => {
      const i = Math.round(8 * u),
        r = 0.006 * v;
      const x = [-1, -0.89, 0.89, 1, 1, 0.89, -0.89, -1, -1][i]!;
      const y = [0.78, 1, 1, 0.78, -0.78, -1, -1, -0.78, 0.78][i]!;
      return [x * (0.047 - r), 1.071 + y * (0.028 - r), 0.158 + 0.007 * Math.sin(Math.PI * v)];
    },
    (_, v) => steel[Math.round(v * 4)]!,
  );
  d.grid(
    2,
    3,
    (u, v) => [-0.043 + 0.064 * u, 1.074 - 0.006 * v, 0.166 + 0.002 * Math.sin(Math.PI * v)],
    (_, v) => (v === 1 ? "#7d7e87" : "#efeff7"),
  );
  for (const x of [0.063, 0.084, 0.106]) {
    d.grid(
      6,
      1,
      (u, v) => {
        const a = Math.asin(x / 0.211) + 0.018 * v * Math.sin(u * tau);
        return point(a, 0.5 + 0.064 * v * Math.cos(u * tau), 0.005);
      },
      "#09090d",
    );
  }
}
