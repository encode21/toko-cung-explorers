import { CanvasTexture, SRGBColorSpace } from "three";

// All wraps start at the left seam. The front and back are centred at 1/4 and 3/4.
const ink = "#101929";
const pearl = "#fafafa";
export type GearKind = "helmet" | "jacket";
export type GearFinish = {
  id?: string;
  color: string;
  trim?: string;
  shape?: "half" | "full";
};

export function helmetFinish(item: GearFinish) {
  switch (item.id) {
    case "retro-krem":
      return { mark: "Arang", accent: "#dc3d28", stripe: "#183969", mirror: "#4399d2", fin: 0.022 };
    case "merah-sporty":
      return { mark: "AGB", accent: "#ff392c", stripe: ink, mirror: "#e66718", fin: 0.102 };
    case "hitam-kaca":
      return { mark: "KYK", accent: "#ffe600", stripe: "#495263", mirror: "#8488ed", fin: 0.076 };
    default:
      return { mark: "KYK", accent: "#aaf22b", stripe: ink, mirror: "#19bbbd", fin: 0.064 };
  }
}

export const motocross = (item: GearFinish) =>
  item.id === "oranye-kilat" || item.id === "biru-kurir";

type Brush = CanvasRenderingContext2D;

function wrap(paint: (ctx: Brush) => void, width = 1024, height = 512) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(width / 1024, height / 512);
  paint(ctx);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function polygon(ctx: Brush, color: string, ...points: number[]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i]!, points[i + 1]!);
  ctx.closePath();
  ctx.fill();
}

function label(
  ctx: Brush,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  outline = 0,
) {
  ctx.font = "italic 1000 " + size + "px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  if (outline) {
    ctx.lineWidth = outline;
    ctx.strokeStyle = ink;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function checks(ctx: Brush, x: number, y: number, n: number, size: number, color: string) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) ctx.fillRect(x + i * size, y + (i % 2) * size, size, size);
}

export function helmetMap(item: GearFinish) {
  const { mark, accent, stripe } = helmetFinish(item);
  return wrap((ctx) => {
    ctx.fillStyle = item.color;
    ctx.fillRect(0, 0, 1024, 512);
    if (item.id === "hitam-kaca") {
      for (let y = 0; y < 512; y += 8)
        for (let x = (y / 2) % 8; x < 1024; x += 8) {
          ctx.fillStyle = "#303438";
          ctx.fillRect(x, y, 4, 7);
        }
    }
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(256, 0);
      ctx.scale(side, 1);
      // Extend over the UV seam to keep both sweeps continuous.
      for (const offset of [-1024, 0, 1024]) {
        ctx.save();
        ctx.translate(offset, 0);
        if (mark === "Arang") {
          for (const [w, color] of [
            [118, stripe],
            [84, pearl],
            [60, accent],
          ] as const) {
            ctx.beginPath();
            ctx.moveTo(0, 404);
            ctx.bezierCurveTo(260, 478, 317, 105, 512, 124);
            ctx.lineWidth = w;
            ctx.strokeStyle = color;
            ctx.stroke();
          }
          polygon(ctx, stripe, 45, 0, 124, 0, 194, 210, 132, 221);
          polygon(ctx, accent, 137, 0, 172, 0, 203, 128, 181, 134);
          polygon(ctx, stripe, 0, 472, 384, 393, 512, 395, 512, 445, 0, 493);
        } else if (mark === "AGB") {
          polygon(ctx, stripe, 0, 0, 80, 0, 167, 138, 286, 70, 113, 211);
          polygon(ctx, pearl, 125, 0, 168, 0, 171, 92);
          polygon(ctx, ink, 0, 476, 100, 356, 426, 154, 309, 306, 512, 229, 512, 448, 250, 489);
          polygon(ctx, pearl, 62, 448, 410, 181, 268, 332, 348, 312);
          polygon(ctx, accent, 194, 423, 512, 276, 512, 375);
          polygon(ctx, accent, 0, 490, 512, 405, 512, 425);
        } else {
          polygon(ctx, stripe, 36, 0, 360, 0, 495, 112, 333, 255, 65, 178);
          polygon(ctx, pearl, 45, 0, 85, 0, 203, 161, 410, 62, 222, 218, 70, 153);
          polygon(ctx, accent, 111, 0, 234, 0, 291, 75, 190, 121);
          polygon(ctx, stripe, 0, 454, 325, 163, 512, 279, 512, 490, 349, 396, 214, 471);
          polygon(ctx, pearl, 45, 424, 313, 191, 213, 306, 410, 232, 130, 428);
          polygon(ctx, accent, 100, 451, 372, 288, 269, 371, 512, 329, 512, 383, 317, 412);
          polygon(ctx, ink, 0, 473, 182, 489, 426, 438, 512, 451, 512, 512, 0, 512);
          polygon(ctx, accent, 0, 485, 167, 502, 472, 451, 205, 512, 0, 512);
        }
        for (let i = 0; i < 3; i++) {
          const x = 78 + i * 12;
          polygon(
            ctx,
            ink,
            x,
            374 - i * 8,
            x + 8,
            366 - i * 8,
            x + 20,
            404 - i * 4,
            x + 11,
            406 - i * 4,
          );
        }
        ctx.restore();
      }
      ctx.restore();
    }
    // Place the race number below the rear fin, clear of the forehead patch.
    const x = 256;
    if (mark === "AGB") {
      polygon(ctx, ink, x - 63, 60, x + 63, 60, x + 46, 126, x, 150, x - 46, 126);
      polygon(ctx, pearl, x - 53, 68, x + 53, 68, x + 38, 119, x, 141, x - 38, 119);
      polygon(ctx, "#19915a", x - 53, 68, x - 20, 68, x - 20, 89, x - 47, 89);
      polygon(ctx, accent, x + 53, 68, x + 20, 68, x + 20, 89, x + 47, 89);
      label(ctx, mark, x, 108, 34, ink);
    } else {
      ctx.fillStyle = pearl;
      ctx.beginPath();
      ctx.ellipse(x, 106, 68, 43, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.stroke();
      label(ctx, mark, x, 109, 44, ink);
    }
    label(ctx, "27", 768, 270, 126, pearl, 12);
    for (const x of [2, 514, 1026]) label(ctx, mark, x, 385, 34, pearl, 7);
    checks(ctx, 708, 344, 10, 12, pearl);
  });
}

export function visorMap(item: GearFinish) {
  const { mirror } = helmetFinish(item);
  return wrap(
    (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 512);
      for (const [y, color] of [
        [0, "#0a1224"],
        [0.16, "#142040"],
        [0.45, mirror],
        [0.62, "#193148"],
        [0.9, "#080e1c"],
        [1, "#263048"],
      ] as const)
        sky.addColorStop(y, color);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1024, 512);
      ctx.fillStyle = "#06101eb0";
      ctx.beginPath();
      ctx.moveTo(0, 278);
      ctx.bezierCurveTo(340, 440, 640, 180, 1024, 327);
      ctx.lineTo(1024, 512);
      ctx.lineTo(0, 512);
      ctx.fill();
      polygon(ctx, "#ffffff40", 258, 64, 422, 55, 253, 243, 142, 254);
      polygon(ctx, "#ffffff62", 445, 55, 479, 53, 301, 242, 277, 242);
      polygon(ctx, "#ffffff41", 738, 64, 793, 70, 934, 236, 890, 237);
      polygon(ctx, "#ffffffaa", 126, 82, 397, 55, 348, 67);
    },
    512,
    192,
  );
}

export function jacketMap(item: GearFinish) {
  const mx = motocross(item);
  const accent = item.trim ?? pearl;
  const number = mx ? "81" : "27";
  return wrap((ctx) => {
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, 1024, 512);
    for (const x of [256, 768]) {
      ctx.save();
      ctx.translate(x, 0);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        polygon(ctx, item.color, 0, 0, 190, 0, 220, 129, 113, 408, 0, 462);
        polygon(ctx, accent, 0, 48, 252, 35, 212, 114, 107, 100, 34, 128);
        polygon(ctx, pearl, 0, 69, 192, 30, 115, 92, 51, 94, 0, 117);
        polygon(ctx, pearl, 85, 342, 250, 128, 231, 247, 107, 408, 62, 418);
        polygon(ctx, accent, 170, 381, 255, 214, 255, 344, 95, 452, 37, 452);
        if (mx) {
          polygon(ctx, accent, 0, 366, 179, 172, 43, 380, 189, 312, 0, 459);
          for (let i = 0; i < 4; i++)
            polygon(ctx, ink, 38 + i * 29, 447, 117 + i * 29, 358, 54 + i * 29, 447);
        }
        ctx.restore();
      }
      if (x === 256) {
        if (!mx) {
          ctx.fillStyle = "#343842";
          ctx.fillRect(-7, 0, 14, 512);
          ctx.fillStyle = "#b6c1cc";
          for (let y = 0; y < 512; y += 6) ctx.fillRect(-3, y, 6, 3);
          ctx.fillStyle = pearl;
          ctx.fillRect(-4, 41, 8, 31);
        }
        label(ctx, mx ? "MOTO" : "TC", -69, 135, 30, pearl, 5);
        label(ctx, number, 66, 135, 36, pearl, 6);
        polygon(ctx, ink, -147, 192, 150, 180, 126, 289, -128, 304);
        label(ctx, mx ? "MX" : "RACING", 0, 246, mx ? 110 : 56, pearl);
        checks(ctx, -60, 312, 12, 10, pearl);
      } else {
        label(ctx, mx ? "MOTO X" : "CUNG GP", 0, 128, 38, pearl, 7);
        label(ctx, number, 0, 263, 180, pearl, 15);
        checks(ctx, -60, 355, 12, 10, pearl);
      }
      ctx.fillStyle = ink;
      ctx.fillRect(-256, 453, 512, 59);
      ctx.fillStyle = accent;
      ctx.fillRect(-256, 462, 512, 8);
      ctx.restore();
    }
  });
}
