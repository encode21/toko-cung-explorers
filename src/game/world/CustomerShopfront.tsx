/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import type { CustomerShop } from "./customer-shops";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { Plang } from "./Plang";

const stock = ["#359acc", "#f5be2a", "#ab3028", "#72a645", "#eb632a", "#30579d", "#f0cf84"];

const palettes = {
  "rawa-barat": ["#bfdb9e", "#246364", "#803f2c", "#ffaf4e"],
  "tegal-parang-utara": ["#aba294", "#744732", "#65635d", "#355752"],
  "kuningan-timur": ["#f1d69c", "#733a28", "#447356", "#356446"],
  "mampang-vii": ["#b4e0ca", "#534234", "#575d60", "#315c55"],
  "cipete-utara": ["#e0d9c9", "#535956", "#4e453c", "#ffdf82"],
  default: ["#e8c192", "#743728", "#b2492e", "#993829"],
} as const;

// Local +Z faces the pavement. The wall is 1.45 m behind the sign.
function shopfront(area: CustomerShop["area"], width: number) {
  const wholesale = area === "rawa-barat";
  const sachets = area === "tegal-parang-utara";
  const stall = area === "kuningan-timur";
  const balcony = area === "mampang-vii";
  const bamboo = area === "cipete-utara";
  const [wall, trim, roof, board] = palettes[area as keyof typeof palettes] ?? palettes.default;
  const boxes: OutdoorPart[] = [];
  const bottles: OutdoorPart[] = [];
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    rx = 0,
  ) => boxes.push({ p: [x, y, z], s: [w, h, d], color, rx });
  const half = wholesale ? 3.25 : stall ? 2.55 : 2.85;
  const span = half * 2 + 1;
  const wood = "#9e603c";
  const cream = "#ffe8ae";

  // Recessed opening, folded shop doors and the two closed side bays.
  box(0, 1.87, -1.39, width, 3.65, 0.1, wall);
  box(0, 1.44, -1.3, half * 2, 2.76, 0.1, "#201b1b");
  for (const side of [-1, 1]) {
    const bay = width / 2 - half - 0.65;
    const x = side * (half + 0.35 + bay / 2);
    box(x, 1.39, -1.29, bay, 2.66, 0.12, trim);
    for (let i = 0; i < 15; i++)
      box(x, 0.19 + 0.17 * i, -1.2, bay - 0.16, 0.152, 0.09, sachets ? "#80786a" : "#627779");
    box(x, 0.31, -1.12, 0.36, 0.06, 0.08, cream);
    box(side * half, 1.44, -0.82, 0.25, 2.76, 0.92, trim);
    for (let j = 0; j < 5; j++)
      box(
        side * (half - 0.12 + j * 0.07),
        1.44,
        -0.35,
        0.04,
        2.75,
        0.11,
        wholesale ? "#438a85" : wood,
      );
  }

  // Sheet metal canopy, corrugated ribs and timber fascia.
  box(0, 2.94, -0.56, span, 0.11, 1.84, roof, 0.14);
  for (let i = 0; i <= 30; i++)
    box(span * (i / 30 - 0.5), 3.01, -0.56, 0.04, 0.05, 1.84, roof, 0.14);
  box(0, 2.76, 0.32, span, 0.16, 0.13, trim);
  if (wholesale) {
    box(0, 3.82, -1.11, span, 1.65, 0.24, "#673928");
    for (let i = 0; i < 14; i++) box((i - 6.5) * 0.5, 3.85, -0.96, 0.46, 1.45, 0.09, wood);
  } else if (balcony) {
    // Mint upper storey, a timber door between two tall windows and a narrow iron balcony.
    box(0, 5.01, -1.04, span, 3.45, 0.82, wall);
    for (const x of [-2, 0, 2]) {
      const w = x === 0 ? 1.3 : 0.9;
      box(x, 5.17, -0.6, w + 0.14, 2.16, 0.1, "#fff5dd");
      box(x, 5.17, -0.52, w, 2.04, 0.1, x === 0 ? "#81523a" : "#57747a");
      box(x, 5.8, -0.46, w, 0.06, 0.05, trim);
      box(x, 5.17, -0.46, 0.05, 2.04, 0.05, trim);
      box(x, 6.28, -0.39, w + 0.3, 0.12, 0.58, wall);
    }
    box(0, 3.87, -0.19, 5.45, 0.33, 1.1, wall);
    for (let i = -5; i <= 5; i++) box(i * 0.52, 4.42, 0.26, 0.04, 0.81, 0.04, "#443b32");
    for (const y of [4.4, 4.82]) box(0, y, 0.26, 5.26, 0.055, 0.055, "#443b32");
  } else if (bamboo) {
    for (const side of [-1, 1]) {
      const rows = side < 0 ? 7 : 10;
      for (let i = 0; i < rows; i++)
        box(side * 1.26, 2.65 - i * 0.057, 0.15, 2.5, 0.051, 0.08, i % 2 ? "#c88e55" : "#e2b373");
      for (const x of [0.37, 2.15])
        box(side * x, 2.68 - rows * 0.0285, 0.2, 0.025, rows * 0.057, 0.03, wood);
    }
  } else if (!sachets) {
    for (let i = 0; i < 18; i++)
      box(span * ((i + 0.5) / 18 - 0.5), 2.56, 0.31, span / 18, 0.28, 0.07, i % 2 ? cream : roof);
  }

  // The back wall is in shade, with a central drinks fridge under the balcony.
  const back = (half - 1.99) * 2;
  box(0, 1.24, -1.19, back, 2.34, 0.1, balcony ? "#4d7b81" : "#362c25");
  for (let row = 0; row < 4; row++) {
    const y = 0.54 + row * 0.4;
    box(0, y, -1.08, back, 0.04, 0.18, balcony ? "#dfe6d5" : "#634e3c");
    for (let k = 0; k < 7; k++)
      box(
        ((k - 3) * back) / 7,
        y + 0.15,
        -1.08,
        back / 8,
        0.26,
        0.1,
        balcony
          ? stock[(k + row) % stock.length]!
          : ["#573e28", "#4b342d", "#38413b"][(k + row) % 3]!,
      );
  }
  if (balcony) box(0, 2.21, -1.04, back, 0.25, 0.12, "#d85134");

  // Wooden shelves with soft drinks, jars and cans, leaving an aisle in the middle.
  for (const side of [-1, 1]) {
    const x = side * (half - 1.05);
    for (let row = 0; row < 5; row++) {
      const y = 0.36 + 0.4 * row;
      box(x, y, -0.93, 1.84, 0.055, 0.58, wood);
      for (let i = 0; i < 9; i++) {
        const u = x + (i - 4) * 0.19;
        const h = row % 2 ? 0.22 : 0.29;
        const color = stock[(Math.floor(i / 3) + row + (side > 0 ? 1 : 3)) % stock.length]!;
        bottles.push(
          { p: [u, y + h / 2 + 0.03, -0.78], s: [0.15, h, 0.15], color },
          { p: [u, y + 0.15, -0.78], s: [0.154, 0.055, 0.154], color: cream },
          { p: [u, y + h + 0.06, -0.78], s: [0.084, 0.06, 0.084], color: "#efe1cd" },
        );
      }
    }
    for (const edge of [-1, 1]) box(x + edge * 0.91, 1.21, -0.93, 0.06, 2.3, 0.58, trim);
  }
  // Packets hang in long single-colour strips at the small kiosk and short mixed rows at the grocer.
  box(0, 2.65, -0.28, half * 2, 0.06, 0.06, wood);
  const count = sachets ? 15 : wholesale ? 19 : 12;
  for (let i = 0; i < count; i++) {
    const x = (half - 0.36) * ((2 * i) / (count - 1) - 1);
    if (Math.abs(x) < 0.43 || (!wholesale && !sachets && !bamboo && !balcony && x > 0)) continue;
    const rows = (sachets || balcony || bamboo ? 4 : 2) + (i % 3);
    for (let j = 0; j < rows; j++) {
      const y = 2.55 - 0.18 * j;
      const color = stock[(sachets ? Math.floor(i / 2) : i + j * 2) % stock.length]!;
      box(x, y, -0.26, 0.245, 0.173, 0.1, color, 0.15);
      box(x, y + 0.014, -0.202, 0.146, 0.062, 0.023, cream, 0.15);
    }
  }
  box(0, 2.6, -0.12, 0.024, 0.49, 0.024, "#3e3126");
  bottles.push({ p: [0, 2.31, -0.12], s: [0.15, 0.18, 0.15], color: "#fff5cb" });

  // Taped cartons and slatted produce crates stacked on the apron.
  const stacks = bamboo
    ? [3, 5, 4, 5, 3, 4]
    : wholesale
      ? [3, 4, 4, 3]
      : sachets || balcony
        ? [2, 4, 3]
        : [2, 3];
  stacks.forEach((rows, i) => {
    const x = half - 0.56 - i * 0.68;
    const crate = i === 0 && !sachets && !balcony && !bamboo;
    const accent = bamboo ? "#4c8856" : balcony ? "#f5c34f" : "#4071ad";
    for (let j = 0; j < rows; j++) {
      const y = 0.25 + j * 0.38;
      const dyed = bamboo ? i === 1 : (j + i) % 3 === 0;
      box(x, y, -0.18, 0.65, 0.37, 0.66, crate ? "#955e39" : dyed ? accent : "#ce9559");
      if (crate) {
        for (const offset of [-0.11, 0.11]) box(x, y + offset, 0.17, 0.65, 0.12, 0.05, "#efc183");
      } else {
        box(x, y, 0.16, 0.075, 0.37, 0.02, cream);
        box(x + 0.16, y + 0.04, 0.16, 0.19, 0.12, 0.02, "#f6e7cc");
      }
    }
  });
  if (sachets) {
    box(0, 1.44, -0.42, 0.075, 2.76, 0.075, wood);
    for (let i = 0; i < 7; i++)
      bottles.push({
        p: [(i % 3) * 0.15 - 0.15, 1.55 + i * 0.07, -0.55 + i * 0.05],
        s: [0.155, 0.24, 0.155],
        color: "#ebe8da",
        rz: (i - 3) * 0.16,
      });
    box(-1.42, 0.54, -0.08, 0.69, 0.09, 0.58, "#efc183");
    for (const x of [-1.68, -1.16]) box(x, 0.28, -0.08, 0.07, 0.44, 0.52, wood);
  } else if (bamboo || balcony) {
    for (let i = 0; i < 4; i++) {
      box(-3.05, 0.28 + i * 0.44, -0.12, 0.71, 0.43, 0.65, i % 2 ? "#d9a870" : "#bd8b59");
      box(-3.05, 0.28 + i * 0.44, 0.215, 0.09, 0.43, 0.025, cream);
    }
  } else {
    const x = -half + 1.15;
    box(x, 0.54, -0.37, 1.95, 0.96, 0.86, trim);
    box(x, 1.05, -0.37, 2.03, 0.08, 0.92, wood);
    for (let i = 0; i < 5; i++)
      bottles.push({
        p: [x + (i - 2) * 0.34, 1.27, -0.26],
        s: [0.28, 0.36, 0.28],
        color: i % 2 ? "#ddae62" : "#eccf94",
      });
  }
  return {
    boxes,
    bottles,
    board,
    ink: wholesale ? "#183c7d" : bamboo ? "#4b3625" : "#fff1d4",
    size: wholesale ? 0.77 : 0.57,
    signWidth: wholesale || bamboo ? 5.92 : 4.32,
  };
}

export function CustomerShopfront({ name, area, width }: CustomerShop & { width: number }) {
  const shop = useMemo(() => shopfront(area, width), [area, width]);
  return (
    <>
      <OutdoorBatch items={shop.boxes} shadows={false} />
      <OutdoorBatch items={shop.bottles} shape="round" shadows={false} />
      <Plang
        text={name}
        position={[0, 2.92 + shop.size * 0.75, 0]}
        board={shop.board}
        frameColor="#f5dcae"
        textColor={shop.ink}
        size={shop.size}
        width={shop.signWidth}
      />
    </>
  );
}
