import { shape } from "./lamp-details";
import { Shape, Path } from "three";
import {
  ScreenParts,
  type PanelSize,
  cream,
  white,
  dark,
  oak,
  walnut,
  gold,
  iron,
  blue,
  aqua,
  rose,
  sides,
} from "./partition-parts";

const violet = "#712384",
  ice = "#9ef3ff",
  wood = "#e9aa67";
const candy = { pink: rose, kuning: "#ffcb55", mint: "#48dfbd" };
export function candyColor(id: string) {
  return Object.entries(candy).find(([key]) => id.endsWith(key))?.[1];
}
function rectangle(x: number, y: number, w: number, h: number) {
  return new Path()
    .moveTo(x, y)
    .lineTo(x + w, y)
    .lineTo(x + w, y + h)
    .lineTo(x, y + h)
    .closePath();
}

// The coloured panels use real negative space. Their window cutouts are decorative only.
export function cutPanel(p: ScreenParts, { id, w, h, opening, top }: PanelSize) {
  const a = w / 2,
    b = opening / 2;
  const color = candyColor(id) ?? (id.startsWith("arab") ? cream : id === "eskubah" ? ice : white);
  const outline = new Shape();
  outline.moveTo(-a, 0);
  if (opening) {
    outline.lineTo(-b, 0).lineTo(-b, top);
    if (id.startsWith("poligon")) {
      outline.lineTo(0, top + 0.61).lineTo(b, top);
      for (const s of sides) {
        p.bar(s * (b + 0.04), top, 0, top + 0.66, 0.084, color);
        p.box(s * (b + 0.04), top / 2, 0.08, top, 0.293, color);
      }
    } else if (id.startsWith("arab")) {
      outline
        .lineTo(-0.48, top)
        .bezierCurveTo(-1.06, 2.52, -0.43, 2.96, 0, 3.18)
        .bezierCurveTo(0.43, 2.96, 1.06, 2.52, 0.48, top)
        .lineTo(b, top);
      for (const s of sides) p.box(s * 0.605, top - 0.04, 0.27, 0.08, 0.294, white);
      if (id === "arab") p.box(0, 2.6, 1.68, 1.23, 0.085, violet);
    } else {
      outline.absarc(0, top, b, Math.PI, 0, true);
      p.items.push({
        shape: "arch",
        p: [0, top, 0],
        s: [1.57, 1.57, 2.38],
        color,
        finish: "paint",
      });
      if (id.startsWith("bundar")) {
        outline.holes.push(new Path().absarc(0, 3.071, 0.18, 0, Math.PI * 2));
        p.ring(0, 3.071, 0.402, color, 6.25);
      }
    }
    outline.lineTo(b, 0);
  } else if (id.startsWith("persegi")) {
    outline.holes.push(rectangle(-0.49, 0.87, 0.98, 0.98));
    p.frame(0, 1.36, 1.13, 1.13, 0.075, color, 0.286);
  } else if (id.startsWith("trio")) {
    for (const [i, x] of [-0.65, 0, 0.65].entries()) {
      const y = 1.62 + (1 - i) * 0.33;
      outline.holes.push(rectangle(x - 0.19, y - 0.61, 0.38, 1.22));
      p.frame(x, y, 0.515, 1.355, 0.068, [rose, "#ffc34b", "#4cb9b8"][i]!, 0.29);
    }
  } else {
    outline.holes.push(new Path().absarc(0, 1.33, 0.48, 0, Math.PI * 2));
    p.ring(0, 1.33, 1.01, color, 6.36);
  }
  outline.lineTo(a, 0).lineTo(a, h).lineTo(-a, h).closePath();
  return { outline, color };
}
export function doorFrame(p: ScreenParts, size: PanelSize) {
  const { id, w, h, opening, top } = size;
  const strip = (w - opening) / 2;
  const farm = id === "kebun",
    santo = id === "santogerbang",
    ghost = id === "gerbang";
  const jail = id === "sel" || id === "terali";
  const c = farm
    ? oak
    : ghost
      ? "#767786"
      : jail || id === "polisi"
        ? iron
        : id === "kertas"
          ? cream
          : id === "lavender"
            ? "#ceccf8"
            : id === "hinokibuka"
              ? wood
              : id === "operasi"
                ? "#dfc39b"
                : id === "penjara"
                  ? "#7f8076"
                  : white;
  for (const s of sides) {
    const x = (s * (w + opening)) / 4;
    if (farm || santo || ghost) {
      const height = h - (ghost ? 0.43 : 0.06);
      p.box(x, height / 2, strip * 0.64, height, 0.27, c);
      for (const y of [0.105, height - 0.094]) p.box(x, y, strip * 0.95, 0.19, 0.36, c);
      if (ghost) {
        p.ball(x, h - 0.235, 0, 0.448, white);
        for (const f of sides)
          for (const dx of sides)
            p.ball(x + dx * 0.084, h - 0.24, f * 0.192, 0.089, dark, 0.135, 0.043);
      }
      if (santo) p.box(x, h - 0.14, strip, 0.07, 0.388, blue);
    } else if (jail) {
      p.grid(x, top / 2, strip, top, 2, 4, 0.05, iron, 0.09);
      p.box((s * (w - 0.08)) / 2, top / 2, 0.08, top, 0.13, iron);
    } else if (id === "operasi") {
      p.box(x, top / 2, strip, top, 0.16, iron);
      p.frame(x, top / 2, strip, top, 0.064, c, 0.25);
      p.box(x, 0.86, strip, 0.22, 0.18, "#ba2540");
      p.box(x, 0.86, strip, 0.035, 0.2, white);
    } else if (id === "lavender") p.boards(strip, top, 4, [c, "#dcddff"], 0, 0.19, x);
    else {
      p.box(x, top / 2, strip, top, 0.18, c);
      if (id === "kertas") p.box((s * (w - 0.1)) / 2, 1.47, 0.1, 2.94, 0.205, oak);
      if (id === "penjara") p.box(x, 0.4, strip, 0.8, 0.19, iron);
      if (id === "labpintu") p.box(x, 0.4, strip, 0.8, 0.19, "#b8c8d5");
    }
    p.box((s * (opening + 0.066)) / 2, top / 2, 0.066, top, 0.25, id === "kertas" ? walnut : c);
  }
  if (top === h) return;
  const mid = (h + top) / 2;
  if (jail || id === "hinokibuka") {
    p.frame(0, mid, w, h - top, 0.08, c, 0.15);
    p.grid(0, mid, w, h - top, jail ? 7 : 3, jail ? 2 : 1, 0.049, c, 0.09);
  } else {
    if (id === "lavender") p.boards(w, h - top, 18, [c, "#dcddff"], top, 0.19);
    else p.box(0, mid, w, h - top, 0.18, c);
    p.box(0, top + 0.057, opening + 0.136, 0.114, 0.24, id === "kertas" ? walnut : c);
    if (id === "operasi") p.box(0, mid, w - 0.14, 0.21, 0.202, "#aa1931");
    if (id === "penjara") p.box(0, mid, 1.6, 0.24, 0.21, iron);
    if (id === "kertas") p.box(0, h - 0.52, w, 0.122, 0.21, oak);
    if (id === "santopintu") {
      p.box(0, 2.595, 1.27, 0.621, 0.193, "#9fcded");
      p.items.push({
        shape: "arch",
        p: [0, 2.29, 0],
        s: [1.42, 1.42, 1.88],
        finish: "paint",
        color: white,
      });
      for (const i of [-1, 0, 1])
        for (const s of sides) p.bar(0, 2.294, i * 0.484, i ? 2.78 : 2.984, 0.08, white, s * 0.109);
    }
  }
}

// Leaf geometry is centred locally. Partition mirrors the second half around the right post.
export function doorLeaf({ id, top, swing, opening }: PanelSize) {
  const p = new ScreenParts(),
    w = opening / swing - 0.02,
    h = top - 0.026,
    y = top / 2;
  if (id === "sel" || id === "terali") {
    p.frame(0, y, w, h, 0.078, iron, 0.117);
    p.grid(0, y, w, h, 4, 3, 0.048, iron, 0.072);
    p.box(w / 2 - 0.123, 1, 0.224, 0.32, 0.14, iron);
    p.box(w / 2 - 0.13, 1, 0.055, 0.112, 0.155, gold);
    return p;
  }
  if (id === "gerbang") {
    p.box(0, 0.38, w, 0.083, 0.098, dark);
    p.bar(-w / 2 + 0.023, 1.16, w / 2 - 0.025, 1.52, 0.098, dark);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.242,
        t = 1.36 + i * 0.169;
      p.box(x, t / 2 + 0.1, 0.064, t - 0.18, 0.079, dark);
      p.items.push({ shape: "cone", p: [x, t + 0.083, 0], s: [0.136, 0.226, 0.136], color: dark });
    }
    return p;
  }
  if (id === "kebun" || id === "santogerbang") {
    const c = id === "kebun" ? oak : blue;
    if (id !== "kebun") p.boards(w, h - 0.24, 4, [blue, "#355bb6"], 0.12, 0.084);
    for (const t of [0.226, h - 0.169]) p.box(0, t, w, 0.123, 0.11, c);
    p.box(-w / 2 + 0.061, y, 0.114, h, 0.16, c);
    p.bar(-w / 2 + 0.049, 0.23, w / 2 - 0.05, h - 0.16, 0.092, c);
    p.box(w / 2 - 0.067, y, 0.114, h, 0.16, c);
    return p;
  }
  const c =
    id === "polisi"
      ? iron
      : id === "operasi"
        ? "#29383e"
        : id === "arab"
          ? violet
          : id === "kertas"
            ? cream
            : id === "penjara"
              ? walnut
              : id === "santopintu"
                ? blue
                : id === "lavender"
                  ? "#9087c3"
                  : "#ced7db";
  if (id !== "lavender") p.box(0, y, w, h, 0.078, c);
  else p.pane(0, y, w, h, "#bfc3fa");
  p.frame(0, y, w, h, 0.079, id === "kertas" ? walnut : c, 0.106);
  if (id === "operasi") {
    p.box(0, 0.86, w, 0.22, 0.091, "#ba2540");
    p.box(0, 0.86, w, 0.035, 0.096, white);
    for (const s of sides) {
      p.ball(0, 1.36, s * 0.05, 0.31, "#e53343", 0.31, 0.032);
      p.ring(0, 1.36, 0.33, white, 0.235, 0.055 * s);
      p.box(0, 1.36, 0.21, 0.05, 0.027, white, 0.063 * s);
    }
  } else if (id === "polisi") {
    p.frame(0, y, w - 0.26, h - 0.23, 0.052, "#526174", 0.128);
    for (const s of sides) {
      p.ring(0, y, 0.69, dark, 1.88, 0.147 * s);
      for (let i = 0; i < 3; i++)
        p.bar(
          0.317 * Math.cos(i),
          y + 0.317 * Math.sin(i),
          -0.317 * Math.cos(i),
          y - 0.317 * Math.sin(i),
          0.064,
          "#627381",
          s * 0.146,
        );
      p.box(s * 0.593, y, 0.083, h - 0.22, 0.13, "#485363");
    }
  } else if (id === "arab") {
    p.grid(0, y, w, h, 3, 4, 0.038, "#9649a1", 0.125);
    for (let i = 0; i < 4; i++) p.items.push(shapeDiamond(0, 0.35 + 0.449 * i, 0.146, gold));
  } else if (id === "lavender") p.grid(0, y, w, h, 2, 4, 0.049, "#cec6f4", 0.095);
  else if (id === "kertas") {
    p.grid(0, y, w, h, 6, 8, 0.033, walnut, 0.108);
    for (let i = 0; i < 3; i++) p.frame(0, 0.49 + i * 0.55, 0.42, 0.42, 0.057, oak, 0.122);
  } else if (id === "labpintu") {
    p.box(0, 1.8, 0.37, 0.61, 0.103, "#7fa4ae");
    p.box(0, 0.24, w, 0.26, 0.119, iron);
  } else if (id === "penjara") {
    p.box(0, 1.64, 0.675, 0.42, 0.085, dark);
    p.grid(0, 1.64, 0.675, 0.42, 5, 1, 0.034, iron, 0.107);
  } else
    for (const s of sides)
      for (const t of [0.584, 1.612]) p.frame(0.294 * s, t, 0.491, 0.809, 0.04, "#496cd0", 0.113);
  if (!["polisi", "operasi"].includes(id))
    for (const s of sides) p.ball(w / 2 - 0.116, 1.063, 0.087 * s, 0.109, gold);
  return p;
}
function shapeDiamond(x: number, y: number, size: number, color: string) {
  return shape([x, y, 0], [size, size, 0.137], color, "box", { rz: Math.PI / 4 });
}
