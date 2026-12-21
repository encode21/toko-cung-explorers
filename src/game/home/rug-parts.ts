import { part } from "./decor-part";

function cloth(w: number, d: number, y: number, c: string, x = 0, z = 0, ry = 0) {
  return part([x, y + 0.003, z], [w, 0.006, d], c, "fabric", "box", { ry });
}
const sides = [-1, 1],
  ivory = "#ffefcc",
  gold = "#eeb556",
  wine = "#ae4142",
  blue = "#275576";
function diamonds(xs: number[], z: number, c: string, center: string) {
  return xs.flatMap((x) => [
    cloth(0.26, 0.26, 0.027, c, x, z, Math.PI / 4),
    cloth(0.12, 0.12, 0.034, center, x, z, Math.PI / 4),
  ]);
}
export const rugParts = {
  tenun: [
    cloth(3.85, 3.8, 0, "#b57b54"),
    cloth(3.68, 3.63, 0.007, "#f3ddbc"),
    cloth(3.3, 3.26, 0.014, "#d8b88b"),
    cloth(3.23, 3.19, 0.021, "#ead0ad"),
    ...sides.flatMap((i) => [
      cloth(2.9, 0.055, 0.027, ivory, 0, i * 1.36),
      ...diamonds([-1.02, 0, 1.02], i * 1.36, "#b97b59", "#f3ddbc"),
    ]),
  ],
  pesisir: [
    cloth(1.86, 1.28, 0, ivory),
    ...sides.flatMap((i) => [
      cloth(1.85, 0.14, 0.007, blue, 0, i * 0.47),
      cloth(1.85, 0.049, 0.007, "#65bebc", 0, i * 0.313),
      ...Array.from({ length: 16 }, (_, j) =>
        cloth(0.11, 0.034, 0, ivory, i * 0.945, (j - 7.5) * 0.079),
      ),
    ]),
  ],
  seruni: [
    part([0, 0.006, 0], [1.54, 0.012, 1.54], gold, "fabric", "cylinder"),
    ...Array.from({ length: 12 }, (_, j) => {
      const a = (Math.PI * j) / 6;
      return part(
        [0.697 * Math.sin(a), 0.016, 0.697 * Math.cos(a)],
        [0.412, 0.014, 0.8],
        j % 2 ? ivory : "#fffaf0",
        "fabric",
        "cylinder",
        { ry: a },
      );
    }),
    part([0, 0.027, 0], [0.98, 0.015, 0.98], gold, "fabric", "cylinder"),
    part([0, 0.034, 0], [0.79, 0.008, 0.79], "#ffda70", "fabric", "cylinder"),
  ],
  permata: [
    cloth(2.8, 1.94, 0, wine),
    cloth(2.69, 1.83, 0.007, gold),
    cloth(2.6, 1.74, 0.014, blue),
    cloth(0.98, 0.98, 0.021, "#397f91", 0, 0, Math.PI / 4),
    ...diamonds([-1, -0.5, 0, 0.5, 1], 0, gold, wine),
    ...sides.flatMap((i) => diamonds([-0.99, 0, 0.99], 0.566 * i, ivory, gold)),
  ],
};
