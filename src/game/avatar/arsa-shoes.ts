import { mix, tau, type ClothBuilder, type Point } from "./collection-pattern";

// Last from heel to toe in thousandths of a pattern unit.
// [depth, half-width, upper height, underside height]. The arch clears
// the ground between the block heel and the ball of the foot.
const last: PointWithArch[] = [
  [-106, 0, 66, 51],
  [-101, 40, 125, 51],
  [-86, 61, 148, 51],
  [-58, 69, 151, 51],
  [-16, 68, 148, 51],
  [12, 64, 154, 50],
  [44, 65, 164, 45],
  [69, 69, 154, 40],
  [90, 73, 138, 36],
  [113, 78, 122, 36],
  [143, 79, 110, 36],
  [175, 75, 104, 37],
  [203, 64, 98, 40],
  [221, 43, 90, 44],
  [227, 0, 62, 48],
];
type PointWithArch = [number, number, number, number];
const end = last.length - 1;
const welt = (z: number) => 55 + Math.max(0, 50 - z) * 0.07 + Math.max(0, z - 165) * 0.11;

export function drawArsaShoes(d: ClothBuilder) {
  for (const side of [-1, 1]) {
    const point = (x: number, y: number, z: number): Point => [
      side * 0.126 + x / 1000,
      y / 1000,
      z / 1000,
    ];
    // One continuous profile round the sole, including its inset edge.
    const trim = ["#15141a", "#19181d", "#232128", "#474249", "#19171c"];
    d.grid(
      2 * end,
      4,
      (u, v) => {
        const i = Math.round(end * (1 - Math.abs(2 * u - 1)));
        const [z, width, , bottom] = last[i]!;
        const row = Math.round(v * 4);
        const x = width * (u < 0.5 ? 1 : -1);
        const top = welt(z);
        return point(
          x * [0, 1.04, 1.07, 1.07, 1][row]!,
          [bottom, bottom, top - 4, top - 2, top][row]!,
          z,
        );
      },
      (_, v) => trim[Math.round(v * 4)]!,
      side,
    );
    d.grid(
      12,
      3,
      (u, v) => {
        const a = tau * u;
        const round = (n: number) => Math.sign(n) * Math.sqrt(Math.abs(n));
        const size = v === 0 ? 0 : v < 0.6 ? 0.93 : 1;
        const z = round(Math.cos(a));
        return point(
          size * round(Math.sin(a)) * (62 + 5 * z),
          v <= 1 / 3 ? 36 : v < 1 ? 40 : 54,
          -53 + size * 44 * z,
        );
      },
      (_, v) => (v > 0.6 && v < 1 ? "#373239" : "#19171e"),
      side,
    );

    // The apron piping and saddle use the same section and crown as the vamp.
    function upper(t: number, angle: number, lift = 0): Point {
      const i = Math.min(end - 1, Math.floor(t));
      const at = (column: number) => mix(last[i]![column]!, last[i + 1]![column]!, t - i);
      const z = at(0);
      const y = mix(welt(z), at(2), Math.max(0, Math.cos(angle)) ** 0.66);
      return point((at(1) + lift) * Math.sin(angle), y + lift, z);
    }
    // A narrow cool highlight on the curved leather, shaded into the instep.
    const polish = ["#312e37", "#393640", "#28262f", "#1e1d26", "#18171d", "#17151c", "#19171e"];
    d.grid(
      12,
      end,
      (u, v) => upper(end * v, Math.PI * (u - 0.5)),
      (u, v) =>
        v > 0.66 && v < 0.9 && Math.abs(u - 0.5) < 0.12
          ? "#49454f"
          : polish[Math.round(12 * Math.abs(u - 0.5))]!,
      side,
    );

    d.grid(
      18,
      2,
      (u, v) => {
        const k = u * 2 - 1;
        const t = 13.1 - 5.3 * Math.abs(k) ** 1.65 + 0.16 * (v - 0.5);
        const angle = Math.tanh(k * 4) * (0.76 + 0.13 * (v - 0.5));
        return upper(t, angle, v === 0.5 ? 4 : 1.5);
      },
      (_, v) => (v === 0.5 ? "#69616a" : "#201c21"),
      side,
    );
    d.grid(
      12,
      4,
      (u, v) => {
        const k = 2 * u - 1;
        return upper(7.1 + v * 1.4 + k * k * 0.65, k * 1.43, v === 0 || v === 1 ? 2 : 5);
      },
      (_, v) => (v === 0 || v === 1 ? "#13131a" : v === 0.25 ? "#49464e" : "#24232c"),
      side,
    );
    d.grid(4, 1, (u, v) => upper(7.68 + v * 0.28, 0.7 * (u - 0.5), 6.5), "#0c0b11", side);

    // Short dark sock inside the trouser cuff. The top stays below the shin.
    d.grid(
      14,
      3,
      (u, v) => {
        const radius = v < 0.5 ? 56 : 50;
        return point(
          Math.sin(tau * u) * radius,
          mix(119, 209, v),
          -19 + Math.cos(tau * u) * (radius + 3),
        );
      },
      "#191920",
      side,
    );
  }
}
