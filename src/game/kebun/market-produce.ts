import { Plants, turn, type Point } from "./plant-geometry";

export const crateCenters = [-2.44, -1.32, 1.32, 2.44] as const;

function carrot(b: Plants, x: number, z: number, lean: number, height: number) {
  // Broad, rounded shoulders and a bent taproot. Short pale root scars only on the front.
  const sizes = [0.009, 0.032, 0.051, 0.072, 0.089, 0.103, 0.112, 0.106, 0.07, 0];
  const axis = (t: number) => x + lean * (t - 0.5) + 0.022 * t * (1 - t);
  b.surface(10, sizes.length - 1, (u, t) => {
    const r = sizes[Math.round(t * (sizes.length - 1))]!;
    return [
      [axis(t) + Math.sin(u * turn) * r, 0.99 + height * t, z + r * Math.cos(u * turn)],
      "#ff7920",
      0.55 + 0.65 * t,
    ];
  });
  for (const i of [3, 5, 6]) {
    const v = i / 9,
      r = sizes[i]!;
    b.oval(
      [axis(v) + (i % 2 ? 0.036 : -0.034), 0.99 + height * v, z + r * 0.94],
      [r * 0.39, 0.006, 0.009],
      i === 5 ? "#d55119" : "#ffb244",
      -lean,
      6,
    );
  }
  const crown: Point = [axis(1), 0.96 + height, z];
  for (let i = -1; i <= 1; i++) {
    const length = i === 0 ? 0.186 : 0.156;
    const dx = lean * 0.22 + i * 0.097;
    const tip: Point = [crown[0] + dx, crown[1] + length, z + i * 0.025];
    b.stem(crown, tip, 0.012, "#81bc36");
    const color = ["#489842", "#83c736", "#37924b"][i + 1]!;
    for (const side of [-1, 1]) {
      b.leaf(
        [crown[0] + dx * 0.4, crown[1] + length * 0.4, z + i * 0.01],
        [dx * 0.42 + side * 0.072, length * 0.43, 0.038],
        0.065,
        0.015,
        color,
        -side,
      );
    }
    b.leaf(
      [tip[0] - dx * 0.22, tip[1] - 0.047, tip[2]],
      [dx * 0.58, 0.132, 0.062],
      0.076,
      0.009,
      color,
      -i * 0.9,
    );
  }
}

function tomato(b: Plants, x: number, y: number, z: number, phase: number, color: string) {
  // Five shallow lobes around a recessed stem.
  b.surface(16, 9, (u, v) => {
    const a = u * turn,
      r = Math.sin(v * Math.PI),
      lobes = Math.cos(5 * a + phase);
    const w = 0.156 * r * (1 + 0.044 * lobes);
    const h = -0.14 * Math.cos(v * Math.PI) - 0.042 * Math.pow(v, 16) + v * r * lobes * 0.012;
    return [[x + Math.sin(a) * w, y + h, z + Math.cos(a) * w], color, 0.5 + 0.75 * v];
  });
  const crown: Point = [x, y + 0.123, z];
  for (let i = 0; i < 5; i++) {
    const a = (i * turn) / 5 + phase;
    b.leaf(
      crown,
      [0.129 * Math.sin(a), -0.028, 0.129 * Math.cos(a)],
      0.055,
      0.021,
      i % 2 ? "#499138" : "#589e30",
    );
  }
  b.stem([x, y + 0.085, z], [x + 0.034 * Math.cos(phase), y + 0.188, z - 0.025], 0.017, "#4d8527");
  b.oval([x - 0.071, y + 0.057, z + 0.125], [0.022, 0.012, 0.008], "#ffba89", 0.65, 6);
}

function corn(b: Plants, x: number, z: number, lean: number, base: number) {
  const axis = (t: number) => x + lean * (t - 0.5);
  // Each kernel is a small rise in a single continuous surface. The darker
  // grooves wrap around the ear, so there are no gaps between the rows.
  b.surface(40, 30, (u, v) => {
    const a = turn * u + v * 0.14;
    const ridge = Math.pow(Math.abs(Math.sin(Math.PI * 10 * u) * Math.sin(Math.PI * 10 * v)), 0.55);
    const tip = Math.sqrt(Math.max(0, 1 - Math.pow(v, 6)));
    const r = (0.105 + 0.023 * ridge) * tip;
    return [
      [axis(v) + Math.sin(a) * r, base + 0.533 * v, z + Math.cos(a) * r],
      ridge < 0.1 ? "#ec9e20" : "#ffda38",
      0.82 + 0.28 * v + 0.18 * ridge,
    ];
  });
  // The lower husk follows the cob before peeling outward in pointed tips.
  for (let k = 0; k < 5; k++) {
    const a = (k * turn) / 5;
    const length = k === 0 ? 0.43 : 0.66 + 0.14 * Math.sin(k * 4);
    b.surface(
      4,
      6,
      (u, v) => {
        const spread = (u - 0.5) * 1.71 * (1 - v * v);
        const angle = a + spread + 0.36 * v;
        const r = 0.133 + 0.052 * Math.pow(v, 4) + 0.012 * Math.sin(u * Math.PI);
        const height = length * v - 0.15 * Math.pow(v, 5);
        return [
          [axis(height) + r * Math.sin(angle), base + height * 0.533, z + r * Math.cos(angle)],
          k % 2 ? "#84bc35" : "#509633",
          0.54 + 0.68 * v + 0.22 * Math.sin(u * Math.PI),
        ];
      },
      false,
    );
  }
}

function melon(b: Plants, x: number, z: number, phase: number) {
  b.surface(40, 12, (u, v) => {
    const band = Math.round(u * 40) % 5;
    const a =
      turn * u +
      phase +
      0.072 * Math.sin(15 * v + Math.floor(u * 8) * 2) +
      0.018 * Math.sin(v * 39);
    const r = Math.sin(Math.PI * v);
    return [
      [
        x + 0.223 * Math.sin(a) * r,
        1.194 - 0.205 * Math.cos(Math.PI * v),
        z + 0.2 * Math.cos(a) * r,
      ],
      ["#a6ce4e", "#68ab39", "#237344", "#19693d", "#4e9837"][band]!,
      0.64 + 0.51 * v,
    ];
  });
  b.stem([x, 1.38, z], [x + 0.035, 1.439, z], 0.014, "#517832");
}

// A cut wedge in front of the striped fruit. The rind follows the same arc as the flesh.
function slice(b: Plants, x: number, z: number) {
  const face = (a: number, r: number, d: number): Point => [
    x + r * Math.sin(a),
    1.29 - r * Math.cos(a),
    z + d,
  ];
  const rind = [0, 0.19, 0.216, 0.221, 0.244, 0.25, 0.276, 0.29];
  for (const side of [-1, 1]) {
    b.surface(
      18,
      rind.length - 1,
      (u, v) => {
        const i = Math.round(v * (rind.length - 1));
        return [
          face((u - 0.5) * Math.PI, rind[i]!, side * 0.065),
          i < 3 ? "#ff413e" : i < 6 ? "#fff3b0" : "#399641",
          1,
        ];
      },
      false,
    );
  }
  b.surface(
    18,
    1,
    (u, v) => [face((u - 0.5) * Math.PI, 0.29, 0.13 * v - 0.065), "#297638", 0.92],
    false,
  );
  b.surface(
    1,
    1,
    (u, v) => [[x + 0.58 * (u - 0.5), 1.29, z + 0.13 * (v - 0.5)], "#ff6c58", 1],
    false,
  );
  for (let i = -3; i <= 3; i++)
    b.oval(
      face(i * 0.4, i % 2 ? 0.159 : 0.119, 0.065),
      [0.011, 0.023, 0.007],
      "#552535",
      i * 0.4,
      6,
    );
}

export function marketProduce() {
  const b = new Plants();
  const [roots, red, gold, green] = crateCenters;
  for (const x of crateCenters) {
    b.oval([x, 1, 1.32], [0.495, 0.006, 0.368], "#572f1e", 0, 16);
  }
  for (let i = 0; i < 7; i++) {
    const back = i < 4;
    carrot(
      b,
      roots + (i - (back ? 1.5 : 5)) * 0.235,
      back ? 1.17 : 1.478,
      -0.085 + 0.069 * (i % 4),
      back ? 0.48 + 0.02 * Math.sin(i * 3) : 0.374 + 0.05 * Math.sin(i * 2),
    );
    tomato(
      b,
      i === 6 ? red : red + ((i % 3) - 1) * 0.314,
      i === 6 ? 1.328 : 1.126,
      i === 6 ? 1.32 : i < 3 ? 1.15 : 1.479,
      i * 1.6,
      ["#ed3824", "#ff5225", "#dd251d"][i % 3]!,
    );
  }
  for (let i = -1; i <= 1; i++) corn(b, gold + i * 0.32, 1.16, 0.077 * i, 0.997);
  for (const s of [-1, 1]) {
    corn(b, gold + s * 0.175, 1.48, -0.12, 0.96);
    melon(b, green + s * 0.227, 1.151, s * 0.43);
  }
  melon(b, green - 0.255, 1.5, 0.89);
  slice(b, green + 0.18, 1.57);
  for (const sign of [-1, 1]) {
    const x = sign * 2.67;
    for (let j = 0; j < 15; j++) {
      const a = j * 2.4,
        reach = j < 8 ? 0.37 : 0.245;
      b.leaf(
        [x, 2.123, 0.84],
        [reach * Math.sin(a), j < 8 ? -0.095 : 0.12 + 0.085 * Math.sin(j * 4), reach * Math.cos(a)],
        0.165,
        0.16,
        ["#83bd35", "#53a848", "#a5cf44", "#359251"][j % 4]!,
      );
    }
    for (const s of [-1, 1]) b.vine([x + s * 0.209, 2.18, 1.004], s, s === sign ? 5 : 3);
    b.vine([x - 0.045, 2.19, 1.054], sign, 2);
  }
  return b.build();
}
