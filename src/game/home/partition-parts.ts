import type { AssetPart } from "@/game/assets/parts";
import { shape, rod, orb, sides } from "./lamp-details";
import { homeItem } from "./design";

export const cream = "#fff1d1",
  white = "#fffafa",
  dark = "#292538",
  oak = "#99542d",
  walnut = "#623720",
  gold = "#eab34b",
  iron = "#364454",
  blue = "#2c53bc",
  aqua = "#8ce0e8",
  rose = "#ff85be";
export { sides };

// Position all components in metres from the floor centre. A single batch serves both faces.
export class ScreenParts {
  items: AssetPart[] = [];
  glass: { x: number; y: number; w: number; h: number; color: string }[] = [];
  box(x: number, y: number, w: number, h: number, d: number, c: string, z = 0) {
    this.items.push(shape([x, y, z], [w, h, d], c));
  }
  bar(x: number, y: number, X: number, Y: number, t: number, c: string, z = 0) {
    this.items.push(rod([x, y, z], [X, Y, z], t, c, "box"));
  }
  ball(x: number, y: number, z: number, r: number, c: string, h = r, d = r) {
    this.items.push(orb(x, y, z, r, c, h, d));
  }
  ring(x: number, y: number, w: number, c: string, depth = 0.5, z = 0) {
    this.items.push(shape([x, y, z], [w, w, depth], c, "rim"));
  }
  frame(x: number, y: number, w: number, h: number, t: number, c: string, d: number) {
    for (const s of sides) {
      this.box(x + (s * (w - t)) / 2, y, t, h, d, c);
      this.box(x, y + (s * (h - t)) / 2, w - 2 * t, t, d, c);
    }
  }
  grid(
    x: number,
    y: number,
    w: number,
    h: number,
    nx: number,
    ny: number,
    t: number,
    c: string,
    d: number,
  ) {
    for (let i = 1; i < nx; i++) this.box(x + w * (i / nx - 0.5), y, t, h, d, c);
    for (let i = 1; i < ny; i++) this.box(x, y + h * (i / ny - 0.5), w, t, d + 0.008, c);
  }
  lattice(x: number, y: number, w: number, h: number, count: number, t: number, c: string) {
    const step = w / count;
    for (let k = step; k < w + h - 0.03; k += step) {
      const a = Math.max(0, k - h),
        b = Math.min(k, w);
      for (const s of sides)
        this.bar(
          x + s * (a - w / 2),
          y + k - a - h / 2,
          x + s * (b - w / 2),
          y + k - b - h / 2,
          t,
          c,
          s * 0.009,
        );
    }
  }
  pane(x: number, y: number, w: number, h: number, color = aqua) {
    this.glass.push({ x, y, w, h, color });
  }
  boards(w: number, h: number, n: number, colors: string[], bottom = 0, d = 0.16, x = 0) {
    for (let i = 0; i < n; i++)
      this.box(
        x + w * ((i + 0.5) / n - 0.5),
        bottom + h / 2,
        w / n - 0.004,
        h,
        d,
        colors[i % colors.length]!,
      );
  }
  bricks(w: number, h: number, black = false) {
    this.box(0, h / 2, w, h, 0.16, black ? "#171823" : "#ccb6a8");
    for (let j = 0; j < 14; j++)
      for (let i = 0; i <= 5; i++) {
        const x = ((i - (j % 2) / 2) * w) / 5;
        const a = Math.max(0, x),
          b = Math.min(w, x + w / 5);
        if (a >= b) continue;
        this.box(
          (a + b - w) / 2,
          ((j + 0.5) * h) / 14,
          b - a - 0.014,
          h / 14 - 0.014,
          0.21,
          (black ? ["#3a3742", "#463f4b", "#423e49"] : ["#f6efe6", "#fffdf2", "#faf5f3"])[
            (i + j * 2) % 3
          ]!,
        );
      }
  }
}

export function panelSize(itemId: string) {
  const item = homeItem(itemId)!;
  const [w, d, h] = item.size as [number, number, number];
  return {
    id: itemId.slice("sekat".length),
    w,
    d,
    h,
    opening: item.passageWidth ?? 0,
    top: item.passageHeight ?? 0,
    swing: item.swing ?? 0,
  };
}
export type PanelSize = ReturnType<typeof panelSize>;
