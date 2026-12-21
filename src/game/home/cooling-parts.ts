import { part } from "./decor-part";
import { block } from "./kitchen-parts";
import type { KitchenAppliance } from "./kitchen-appliances";
import { homeItem } from "./design";

const milk = "#fff9ed",
  chrome = "#d3e2ee",
  charcoal = "#252534",
  gold = "#f3ba4b",
  pink = "#ff4997";
const sides = [-1, 1];
function fridge(id: string, color: string, lower: number, handle = charcoal): KitchenAppliance {
  const [w, d, h] = homeItem(id)!.size as [number, number, number];
  const restaurant = id === "kulkasresto",
    bunny = id === "kulkaskelinci",
    modern = id === "kulkasmodern",
    red = id === "kulkasmerah",
    luxury = id === "kulkasmewah",
    handleSide = id === "kulkasmini" || bunny ? 1 : -1;
  const front = d / 2 - 0.066;
  const finish = restaurant || modern ? "metal" : "paint";
  const parts = [
    ...sides.flatMap((s) =>
      sides.map((j) =>
        part(
          [s * (w / 2 - 0.1), 0.041, j * (d / 2 - 0.132)],
          [0.078, 0.082, 0.078],
          charcoal,
          "rubber",
          "cylinder",
        ),
      ),
    ),
    part([0, h / 2 + 0.03, -0.075], [w, h - 0.06, d - 0.15], color, finish),
    part(
      [0, h / 2 + 0.03, front - 0.096],
      [w - 0.032, h - 0.108, 0.044],
      bunny ? color : "#333342",
      "rubber",
    ),
  ];
  const door = (x: number, y: number, width: number, height: number, tint: string) => {
    parts.push(part([x, y, front - 0.044], [width, height, 0.088], tint, finish, "bevel"));
  };
  const pull = (x: number, y: number, height: number) => {
    if (restaurant) {
      parts.push(
        block(x, y, front + 0.003, 0.061, height, 0.009, "#415267", "metal"),
        block(x + 0.028, y, front + 0.014, 0.024, height, 0.026, chrome, "metal"),
      );
    } else {
      parts.push(
        part([x, y, front + 0.039], [0.041, height, 0.038], handle, "metal"),
        ...sides.map((s) =>
          block(
            x,
            y + s * (height / 2 - 0.027),
            front + 0.015,
            0.036,
            0.042,
            0.043,
            handle,
            "metal",
          ),
        ),
      );
    }
  };
  if (modern) {
    for (const s of sides) {
      door(s * w * 0.25, h / 2 + 0.03, w / 2 - 0.015, h - 0.072, color);
      pull(s * 0.065, h * 0.515, 0.829);
    }
    parts.push(
      part([-0.314, 1.085, front], [0.342, 0.57, 0.028], chrome, "metal"),
      block(-0.314, 1.054, front + 0.016, 0.294, 0.422, 0.011, charcoal, "plastic"),
      block(-0.314, 1.211, front + 0.032, 0.103, 0.122, 0.036, "#687b90", "metal"),
      block(-0.314, 0.852, front + 0.029, 0.3, 0.029, 0.072, chrome, "metal"),
      block(-0.314, 1.318, front + 0.018, 0.255, 0.041, 0.009, "#365067", "plastic"),
    );
  } else if (bunny) {
    door(0, h / 2 + 0.03, w - 0.008, h - 0.072, color);
    pull(0.266, 0.812, 0.536);
    const x = -0.068,
      y = 1.012;
    parts.push(
      part([x, y, front + 0.006], [0.274, 0.208, 0.045], milk, "plastic", "sphere"),
      ...sides.flatMap((s) => [
        part(
          [x + s * 0.064 + 0.051, y + 0.204, front + 0.005],
          [0.072, 0.312, 0.037],
          milk,
          "plastic",
          "sphere",
          { rz: -0.29 - s * 0.13 },
        ),
        part(
          [x + s * 0.064 + 0.051, y + 0.209, front + 0.02],
          [0.032, 0.214, 0.012],
          "#ffb8c6",
          "plastic",
          "sphere",
          { rz: -0.29 - s * 0.13 },
        ),
        part(
          [x + s * 0.054, y + 0.012, front + 0.029],
          [0.023, 0.032, 0.013],
          charcoal,
          "plastic",
          "sphere",
        ),
        part(
          [x + s * 0.085, y - 0.02, front + 0.024],
          [0.036, 0.02, 0.012],
          "#ff8291",
          "plastic",
          "sphere",
        ),
      ]),
      part([x, y - 0.017, front + 0.03], [0.031, 0.022, 0.016], "#ed7686", "plastic", "sphere"),
    );
  } else {
    const seam = h * lower;
    door(0, (seam + 0.06) / 2, w - 0.008, seam - 0.082, color);
    door(0, (h + seam) / 2, w - 0.008, h - seam - 0.021, red ? milk : color);
    if (red) {
      for (const s of sides) {
        parts.push(
          part([0, seam + s * 0.072, front + 0.022], [w - 0.089, 0.053, 0.044], chrome, "metal"),
        );
        for (let i = 0; i < 5; i++)
          parts.push(block((s * w) / 2, 0.149 + 0.029 * i, -0.188, 0.001, 0.014, 0.203, "#892231"));
      }
    } else {
      const x = handleSide * (w / 2 - 0.104);
      for (const s of sides) {
        const length = Math.min(0.421, (s < 0 ? seam : h - seam) * 0.51);
        pull(x, seam + s * (length / 2 + 0.066), length);
      }
      if (luxury) parts.push(block(0, seam, front - 0.04, w - 0.046, 0.016, 0.074, gold, "metal"));
    }
  }
  const x = (modern ? 1 : -handleSide) * (w / 2 - 0.15),
    y = h - 0.122;
  parts.push(
    part([x, y, front + 0.003], [0.173, 0.061, 0.018], luxury ? gold : charcoal, "plastic"),
    block(x, y, front + 0.013, 0.122, 0.025, 0.006, "#496177", "plastic"),
  );
  return { parts, lights: [[x, y, front + 0.017, 0.116, 0.022, "#66ffff"]] };
}

export const refrigerators: Record<string, KitchenAppliance> = {
  kulkasresto: fridge("kulkasresto", "#adbdcb", 0.504),
  kulkasmerah: fridge("kulkasmerah", "#df253d", 0.708),
  kulkasmewah: fridge("kulkasmewah", "#261d2e", 0.315, gold),
  kulkaskelinci: fridge("kulkaskelinci", pink, 0, "#ffdf89"),
  kulkasmodern: fridge("kulkasmodern", "#302f40", 0, chrome),
  kulkasbiasa: fridge("kulkasbiasa", milk, 0.633),
  kulkasmini: fridge("kulkasmini", "#fffaf6", 0.649),
};
