import { Path } from "three";
import { cream, oval, patch, petalRing, polygon, type Ink } from "./rug-art";

function gingham(color: string) {
  return (c: Ink) => {
    patch(c, cream);
    c.globalAlpha = 0.56;
    for (let i = 0; i < 400; i += 50) {
      patch(c, color, i, 0, 25, 400);
      patch(c, color, 0, i, 400, 25);
    }
    c.globalAlpha = 1;
  };
}

function stripes(stripe: string, base: string) {
  return (c: Ink) => {
    patch(c, base);
    for (let i = 0; i < 7; i += 2) patch(c, stripe, (400 * i) / 7, 0, 400 / 7, 400);
  };
}

function holiday(c: Ink) {
  patch(c, "#fffcf2");
  for (const side of [1, -1]) {
    for (const [gap, w, col] of [
      [142, 6, "#ffc567"],
      [150, 13, "#e32641"],
      [174, 10, "#2757ac"],
    ] as const) {
      const at = 200 + side * gap - w / 2;
      patch(c, col, at, 0, w, 400);
      patch(c, col, 0, at, 400, w);
    }
  }
}

function rose(c: Ink) {
  patch(c, "#ad5678");
  for (const side of [1, -1])
    for (const x of [124, 140, 156, 172, 188])
      patch(c, x === 156 ? "#ffbfaa" : cream, 200 + x * side - 4, 0, 8, 400);
}

function diamonds(c: Ink) {
  patch(c, "#372734");
  for (let y = 0; y <= 8; y++)
    for (let x = 0; x <= 8; x++) {
      if (x % 2 || y % 2) continue;
      const u = x * 50,
        v = y * 50;
      polygon(c, "#694639", u - 50, v, u, v - 50, u + 50, v, u, v + 50);
      oval(c, "#b58c5c", u - 50, v, 2);
    }
}

function pandan(c: Ink) {
  patch(c, "#bac263");
  for (let j = 0; j < 20; j++)
    for (let i = 0; i < 20; i++) {
      const x = i * 20,
        y = j * 20;
      if ((i + j) % 2) patch(c, "#ced16e", x + 1, y, 17, 20);
      else patch(c, "#a2b54d", x, y + 1, 20, 17);
    }
  c.strokeStyle = "#879a42";
  c.lineWidth = 8;
  c.strokeRect(3, 3, 394, 394);
}

function rattan(c: Ink) {
  const edge = new Path().moveTo(20, 34);
  patch(c, "#cf9050");
  patch(c, "#ffefca", 26, 34, 348, 332);
  patch(c, "#eccba1", 32, 42, 336, 316);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(200, 200);
    c.rotate((i * Math.PI) / 2);
    c.translate(-200, -200);
    for (let x = 0; x < 4; x++)
      polygon(c, "#f3be72", x * 4, x * 4 - 1, x * 4 + 2, x * 4 + 2, 26, 30);
    oval(c, "#e5ab62", 23, 24, 7);
    c.restore();
  }
  for (const y of [78, 123, 277, 322]) {
    c.strokeStyle = y === 78 || y === 322 ? cream : "#c78848";
    c.lineWidth = 14;
    c.beginPath();
    for (let x = 31; x <= 369; x += 2) c.lineTo(x, y + Math.cos(((x - 31) * Math.PI) / 21) * 11);
    c.stroke();
  }
  // Four corner tassels extend beyond the woven rectangle.
  for (const [x, y] of [
    [0, 17],
    [17, 0],
    [26, 22],
    [374, 22],
    [383, 0],
    [400, 17],
    [380, 34],
    [380, 366],
    [400, 383],
    [383, 400],
    [374, 378],
    [26, 378],
    [17, 400],
    [0, 383],
    [20, 366],
  ] as const)
    edge.lineTo(x, y);
  return edge;
}

// A is the straight span, B the endcap and C the corner. One repeat per
// 1.6 m keeps the open sides aligned when pieces are placed edge to edge.
function dream(edges: number[], repeats = 1) {
  return (c: Ink) => {
    c.save();
    c.scale(1 / repeats, 1);
    patch(c, "#50116b", 0, 0, 400 * repeats, 400);
    for (let y = 0; y <= 2; y++)
      for (let x = 0; x <= 2 * repeats; x++) {
        if ((x + y) % 2) continue;
        for (const [r, color] of [
          [186, "#821b92"],
          [165, "#6534e6"],
          [137, "#50116b"],
          [101, "#df1c70"],
          [65, "#9e1659"],
          [37, "#ff497b"],
        ] as const) {
          const vertices: number[] = [];
          for (let i = 0; i < 16; i++) {
            const angle = (i * Math.PI) / 8,
              size = i % 2 ? r * 0.75 : r;
            vertices.push(x * 200 + size * Math.cos(angle), y * 200 + size * Math.sin(angle));
          }
          polygon(c, color, ...vertices);
        }
      }
    c.restore();
    for (const [size, color] of [
      [66, "#361053"],
      [54, "#ffc950"],
      [48, "#701484"],
      [35, "#ffb827"],
      [14, "#ffe46e"],
    ] as const) {
      for (const side of edges) {
        c.save();
        c.translate(200, 200);
        c.rotate((side * Math.PI) / 2);
        patch(c, color, -200, -200, 400, size);
        c.restore();
      }
    }
  };
}

function roseWindow(c: Ink) {
  patch(c, "#e46b84");
  patch(c, "#fff8ef", 15, 22, 370, 356);
  c.lineWidth = 3;
  c.strokeStyle = "#ef9976";
  c.strokeRect(35, 51, 330, 298);
  for (const x of [35, 365])
    for (const y of [51, 349]) {
      c.save();
      c.beginPath();
      c.rect(35, 51, 330, 298);
      c.clip();
      oval(c, "#ed8392", x, y, 44, 66);
      oval(c, "#fdac83", x, y, 31, 47);
      c.restore();
    }
  c.save();
  c.translate(200, 200);
  c.scale(0.67, 1);
  for (const [r, col] of [
    [88, "#ffac68"],
    [74, "#fa7370"],
    [54, "#d34b65"],
  ] as const)
    petalRing(c, 0, 0, r, 12, col);
  oval(c, "#ef5364", 0, 0, 31);
  oval(c, "#ffe174", 0, 0, 16);
  c.restore();
  for (const x of [85, 120, 280, 315])
    polygon(c, "#d34b65", x - 8, 200, x, 187, x + 8, 200, x, 213);
}

function nile(c: Ink) {
  patch(c, "#995830");
  patch(c, "#efaf50", 6, 9, 388, 382);
  patch(c, "#ffe0a1", 14, 20, 372, 360);
  patch(c, "#21c8bf", 90, 106, 220, 188);
  patch(c, "#184277", 103, 123, 194, 154);
  for (let y = 129; y < 277; y += 14) patch(c, "#2a5588", 103, y, 194, 4);
  const colors = ["#bc2737", "#008d9a", "#22804c", "#faa21b"];
  for (const y of [61, 200, 339])
    for (const x of [53, 126, 200, 274, 347]) {
      if (y === 200 && x !== 53 && x !== 347) continue;
      patch(c, "#985325", x - 22, y - 29, 44, 58);
      patch(c, cream, x - 18, y - 24, 36, 48);
      polygon(c, colors[(x + y) % 4]!, x - 13, y, x, y - 18, x + 13, y, x, y + 18);
      oval(c, "#ffe8b2", x - 3, y - 6, 2, 3);
    }
}

export const wovenRugs = {
  impiana: dream([0, 2], 2),
  impianb: dream([0, 2, 3]),
  impianc: dream([0, 3]),
  liburan: holiday,
  rotanalam: rattan,
  mesir: nile,
  mawarmerah: roseWindow,
  lucy: stripes("#f03e89", cream),
  persegimewah: stripes("#261d2c", "#685158"),
  wajik: diamonds,
  garismawar: rose,
  pandan,
  piknikpink: gingham("#fb82cb"),
  piknikbiru: gingham("#6ccee8"),
  piknikkuning: gingham("#ffc22e"),
  piknikmerah: gingham("#d32139"),
};
