import { specialSwimBounds, specialTank } from "./aquarium-special";
import { part } from "./decor-part";
import { HOME_ITEMS, type HomeItem } from "./design";
import { cyl, orb, path, shape, sides, type LampPart } from "./lamp-details";

// All three plain finishes come in five sizes. Keep the substrate and the
// reef within the glass, with the centre and foreground clear for swimming.
function classicTank(id: string, w: number, d: number, h: number): LampPart[] {
  const cream = id.startsWith("tankkrem");
  const white = id.startsWith("tankputih");
  const trim = white ? "#e9faff" : "#202534";
  const unit = Math.min(h, d * 0.86, w * 0.64);
  const edge = unit * 0.039;
  const lid = h * (cream ? 0.137 : white ? 0.071 : 0.049);
  const sand = h * 0.13;
  const parts: LampPart[] = [
    shape([0, h * 0.03, 0], [w, h * 0.06, d], trim, "bevel"),
    shape([0, h * 0.091, 0], [w * 0.976, h * 0.078, d * 0.976], "#f7dead", "bevel"),
    part(
      [0, (h - lid + h * 0.05) / 2, 0],
      [w * 0.985, h - lid - h * 0.05, d * 0.985],
      "#68dced",
      "window",
      "box",
    ),
    shape([0, h - lid, 0], [w, edge * 0.62, d], trim),
    shape([0, h - lid / 2, 0], [w, lid, d], cream ? "#f3dec3" : trim, "bevel"),
    shape([0, h - lid - edge * 0.85, 0], [w * 0.986, edge * 0.36, d * 0.986], "#bdfaff"),
  ];
  if (cream) {
    parts.push(
      shape([0, h - lid * 0.028, d * 0.07], [w * 0.47, lid * 0.04, d * 0.37], "#ae957e"),
      shape([0, h - lid * 0.02, d * 0.07], [w * 0.45, lid * 0.04, d * 0.33], "#fff2da"),
      cyl(-w * 0.422, h * 0.59, d * 0.39, unit * 0.029, h * 0.34, "#eef4f2"),
      cyl(-w * 0.422, h * 0.49, d * 0.39, unit * 0.031, h * 0.13, "#ed675c"),
      orb(-w * 0.422, h * 0.423, d * 0.39, unit * 0.047, "#d44a3c"),
    );
    for (const side of sides)
      for (let j = 0; j < 5; j++) {
        parts.push(
          shape(
            [w * side * (0.298 + j * 0.032), h - lid * 0.015, -d * 0.065],
            [w * 0.014, lid * 0.03, d * 0.29],
            "#8b7975",
          ),
        );
      }
  } else {
    for (const side of sides)
      for (const end of sides)
        parts.push(
          shape(
            [(side * (w - edge)) / 2, (h - lid) / 2, (end * (d - edge)) / 2],
            [edge, h - lid, edge],
            trim,
          ),
        );
  }
  for (const side of sides) {
    const x = side * w * 0.32,
      z = -d * 0.31;
    const count = white ? 4 : 3;
    for (let j = 0; j < count; j++) {
      const stone = white ? ["#8fc0d6", "#c3e9f1"] : ["#778895", "#939da3"];
      parts.push(
        shape(
          [x - side * j * unit * 0.058, sand + unit * (0.059 + j * (white ? 0.102 : 0.063)), z],
          [unit * (0.32 - 0.035 * j), unit * (white ? 0.139 : 0.135), unit * (0.24 - j * 0.02)],
          stone[j % 2]!,
          white ? "bevel" : "taper",
          { ry: side * (j * 0.48 + 0.4), rz: side * (j % 2 ? 0.08 : -0.13) },
        ),
      );
    }
    for (const i of [-2, -1, 0, 1, 2]) {
      const a = x + side * unit * 0.036;
      const y = sand + unit * (0.32 - Math.abs(i) * 0.054 + (side === 1 ? 0.045 : 0));
      const color = side === 1 ? (cream ? "#25c6af" : "#ffbd36") : "#ff798a";
      parts.push(
        ...path(
          [
            [a, sand, -d * 0.21],
            [a + i * unit * 0.033, sand + (y - sand) * 0.49, -d * 0.2],
            [a + i * unit * 0.073, y, -d * 0.213],
          ],
          unit * 0.036,
          color,
        ),
      );
      parts.push(
        shape(
          [a + i * unit * 0.073, y, -d * 0.213],
          [unit * 0.039, unit * 0.043, unit * 0.039],
          color,
          "cylinder",
        ),
      );
    }
    for (let j = 0; j < 3; j++) {
      parts.push(
        orb(
          side * w * (0.085 + j * 0.086),
          sand,
          d * (0.21 + 0.085 * Math.sin(j * 4)),
          unit * (0.065 + 0.018 * j),
          ["#fee7b8", "#eaa777", "#f3bd89"][j]!,
          unit * 0.055,
        ),
      );
    }
  }
  return parts;
}

function buildTank(item: HomeItem) {
  const [w, d, h] = item.size as [number, number, number];
  const special = specialSwimBounds(item.id);
  const bounds = special ?? { bottom: 0.22, top: 0.825, width: 0.78, depth: 0.54 };
  // The wide reef and Hanok tanks have their scenery at the back. Use the
  // clear water towards the front as turning room for the larger species.
  const extra = item.id.startsWith("laut") && item.id !== "lautbulat" ? 0.18 : 0;
  const parts: LampPart[] = special ? specialTank(item.id, w, d, h) : classicTank(item.id, w, d, h);
  return {
    solid: parts.filter((p) => p.finish !== "window" && !p.lit),
    water: parts.filter((p) => p.finish === "window"),
    lights: parts.filter((p) => p.lit).map((p) => ({ ...p, color: p.lit! })),
    space: {
      width: w * bounds.width,
      depth: d * (bounds.depth + extra),
      height: h * (bounds.top - bounds.bottom),
      base: h * bounds.bottom,
      z: special ? (d * extra) / 2 : d * 0.12,
    },
    frozen: item.id.startsWith("esbeku"),
  };
}

export const aquariums: Record<string, ReturnType<typeof buildTank>> = Object.fromEntries(
  HOME_ITEMS.filter((item) => item.aquarium).map((item) => [item.id, buildTank(item)]),
);
