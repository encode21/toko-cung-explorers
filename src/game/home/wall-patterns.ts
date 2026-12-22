import { homeItem } from "./design.ts";

// A tile covers 2.4 m of wall. Draw the same repeat for the shop and the room.
export function wallCanvas(id: string, size = 512) {
  const item = homeItem(id);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(size / 240, size / 240);
  const base = item?.color ?? "#fff",
    ink = item?.ink ?? base,
    accent = item?.accent ?? base;
  const motif = item?.wallPattern;
  const tau = 2 * Math.PI;
  function rect(x: number, y: number, w: number, h: number, c: string) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  }
  function oval(x: number, y: number, w: number, h: number, c: string, a = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, a, 0, tau);
    ctx.fillStyle = c;
    ctx.fill();
  }
  function line(x: number, y: number, u: number, v: number, c: string, width = 2) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.lineWidth = width;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
  function star(x: number, y: number, r: number, c: string) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10 - Math.PI / 2,
        l = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + l * Math.cos(a), y + l * Math.sin(a));
    }
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
  }
  rect(0, 0, 240, 240, base);
  const step =
    motif === "rainbow" || motif === "cloud" || motif === "damask" || motif === "constellation"
      ? 120
      : 60;
  // Repeat neighbours across the seam, including the staggered rows.
  for (let j = -1; j <= 240 / step; j++) {
    for (let i = -1; i <= 240 / step; i++) {
      const alt = (i + j) % 2 !== 0;
      const x = i * step + step / 2,
        y = j * step + step / 2;
      const u = x + (j % 2 ? step / 2 : 0);
      switch (motif) {
        case "stripe":
          rect(x - 30, y - 30, 30, 60, ink);
          rect(x - 4, y - 30, 2, 60, accent);
          break;
        case "horizontal":
          rect(x - 30, y - 30, 60, 30, ink);
          rect(x - 30, y - 4, 60, 2, accent);
          break;
        case "pinstripe":
          for (const dx of [-20, 0, 20]) {
            rect(x + dx, y - 30, 2, 60, ink);
            rect(x + dx + 4, y - 30, 1, 60, accent);
          }
          break;
        case "wood":
          rect(x - 30, y - 30, 60, 3, ink);
          rect(x - 30, y - 27, 60, 2, accent);
          line(u - 23, y + 6, u + 15, y + 6, accent, 1);
          oval(u + 6, y - 8, 8, 1.8, ink);
          break;
        case "panel":
          rect(x - 29, y - 29, 58, 58, ink);
          rect(x - 27, y - 27, 54, 54, base);
          for (const dx of [-22, 22])
            for (const dy of [-22, 22]) oval(x + dx, y + dy, 1.5, 1.5, ink);
          line(x - 27, y + 12, x + 12, y - 27, ink);
          line(x - 12, y + 27, x + 27, y - 12, ink);
          line(x - 5, y + 15, x + 15, y - 5, accent, 4);
          break;
        case "check":
          if (alt) rect(x - 30, y - 30, 60, 60, ink);
          break;
        case "gingham":
          ctx.globalAlpha = 0.48;
          rect(x - 30, y - 30, 30, 60, ink);
          rect(x - 30, y - 30, 60, 30, accent);
          ctx.globalAlpha = 1;
          break;
        case "tile":
          rect(x - 30, y - 30, 60, 60, ink);
          rect(x - 28, y - 28, 56, 56, accent);
          rect(x - 28, y - 28, 54, 54, base);
          line(x - 25, y - 25, x + 24, y - 25, "#ffffff66");
          break;
        case "brick":
        case "stone":
          for (let n = 0; n < 2; n++) {
            const bx = x - 30 + n * 30,
              by = y - 30 + n * 30;
            rect(bx, by, 60, 30, ink);
            rect(bx + 1.5, by + 1.5, 57, 27, alt === !!n ? base : accent);
            line(bx + 3, by + 3, bx + 56, by + 3, "#ffffff33");
          }
          break;
        case "zigzag":
          for (const dy of [-17, 0, 17]) {
            const c = dy === 0 ? accent : ink;
            line(x - 31, y + dy + 11, x, y + dy - 10, c, 6);
            line(x, y + dy - 10, x + 31, y + dy + 11, c, 6);
          }
          break;
        case "herring":
          for (let n = -1; n < 2; n++) {
            const v = y + n * 20;
            line(x - 30, v, x, v - 20, ink, 3);
            line(x, v - 20, x + 30, v, accent, 3);
          }
          break;
        case "lattice":
        case "argyle":
          if (motif === "argyle") {
            ctx.beginPath();
            ctx.moveTo(x, y - 29);
            ctx.lineTo(x + 29, y);
            ctx.lineTo(x, y + 29);
            ctx.lineTo(x - 29, y);
            ctx.fillStyle = alt ? ink : accent;
            ctx.fill();
          }
          line(x - 30, y - 30, x + 30, y + 30, ink);
          line(x - 30, y + 30, x + 30, y - 30, ink);
          oval(x, y, 3, 3, accent);
          break;
        case "hex":
          for (const dx of [-1, 1]) {
            line(u + dx * 20, y - 10, u + dx * 20, y + 10, ink, 3);
            line(u + dx * 20, y - 10, u, y - 20, ink, 3);
            line(u + dx * 20, y + 10, u, y + 20, ink, 3);
          }
          oval(u, y, 9, 9, accent);
          break;
        case "orb":
          rect(x - 25, y - 30, 18, 60, "#99dbcb");
          oval(x, y, 17, 17, alt ? ink : accent);
          oval(x + 19, y - 21, 5, 5, alt ? accent : ink);
          break;
        case "dots":
          oval(u, y, 10, 10, ink);
          oval(u + 30, y, 4, 4, accent);
          break;
        case "rain":
          for (let n = 0; n < 3; n++) {
            const px = u + n * 20,
              py = y + n * 17;
            line(px, py, px - 5, py + 16, n === 1 ? ink : accent, 3);
          }
          break;
        case "cloud":
          oval(u + 28, y - 29, 21, 6, accent);
          oval(u, y, 41, 12, ink);
          oval(u - 18, y - 8, 14, 14, ink);
          oval(u + 7, y - 12, 21, 21, ink);
          break;
        case "rainbow":
          for (const [n, c] of [ink, accent, "#ffc759", "#83cfb5"].entries()) {
            ctx.beginPath();
            ctx.arc(u, y + 15, 40 - n * 8, Math.PI, tau);
            ctx.lineWidth = 8;
            ctx.strokeStyle = c;
            ctx.stroke();
          }
          for (const dx of [-34, 34]) oval(u + dx, y + 16, 20, 9, ink);
          star(u + 50, y - 22, 6, ink);
          break;
        case "heart":
          ctx.beginPath();
          ctx.moveTo(u, y + 14);
          ctx.bezierCurveTo(u - 36, y - 8, u - 10, y - 23, u, y - 8);
          ctx.bezierCurveTo(u + 10, y - 23, u + 36, y - 8, u, y + 14);
          ctx.fillStyle = ink;
          ctx.fill();
          oval(u + 30, y, 3, 3, accent);
          break;
        case "constellation":
          line(u - 39, y + 26, u - 12, y - 14, accent);
          line(u - 12, y - 14, u + 16, y - 3, accent);
          line(u + 16, y - 3, u + 41, y - 37, accent);
          star(u - 39, y + 26, 6, ink);
          star(u - 12, y - 14, 10, ink);
          star(u + 16, y - 3, 5, ink);
          star(u + 41, y - 37, 8, ink);
          oval(u + 30, y + 38, 3, 3, accent);
          break;
        case "stars":
          star(u, y, alt ? 11 : 7, ink);
          star(u + 24, y - 19, 4, accent);
          oval(u + 26, y + 9, 2, 2, ink);
          break;
        case "confetti":
          line(u - 17, y - 10, u - 11, y + 1, ink, 5);
          line(u + 19, y + 14, u + 10, y + 21, accent, 5);
          line(u + 11, y - 15, u + 24, y - 12, "#ffbe61", 4);
          oval(u - 13, y + 23, 3, 3, alt ? ink : accent);
          break;
        case "daisy":
          for (let n = 0; n < 8; n++) {
            const a = (n * tau) / 8;
            oval(u + Math.cos(a) * 11, y + Math.sin(a) * 11, 9, 4, ink, a);
          }
          oval(u, y, 6, 6, accent);
          break;
        case "rose":
          for (const sign of [-1, 1]) oval(u + sign * 16, y + 10, 13, 6, accent, sign * 0.64);
          for (let n = 0; n < 5; n++) {
            const a = (n * tau) / 5;
            oval(u + Math.cos(a) * 8, y + Math.sin(a) * 8, 10, 8, ink, a);
          }
          oval(u, y, 9, 9, "#b44a654f");
          oval(u - 2, y - 2, 6, 5, "#fff6d9a8");
          oval(u, y, 4, 4, ink);
          break;
        case "leaf":
          line(u - 12, y + 23, u + 13, y - 23, ink, 2);
          for (let n = -1; n <= 1; n++)
            for (const sign of [-1, 1])
              oval(
                u + sign * 10 - 7 * n,
                y + 13 * n - 4,
                13,
                5,
                sign < 0 ? ink : accent,
                sign < 0 ? 1.23 : -0.45,
              );
          break;
        case "damask":
          for (const sign of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(u, y + 43);
            ctx.bezierCurveTo(u + sign * 82, y + 4, u + sign * 22, y - 64, u + sign * 17, y - 11);
            ctx.lineWidth = 3;
            ctx.strokeStyle = ink;
            ctx.stroke();
            oval(u + sign * 13, y + 8, 17, 6, ink, -sign * 0.77);
            oval(u + sign * 23, y + 28, 11, 4, ink, -sign * 0.54);
          }
          oval(u, y - 15, 7, 20, ink);
          oval(u, y - 16, 3, 12, accent);
          oval(u, y + 30, 5, 5, accent);
          break;
      }
    }
  }
  return canvas;
}
