import { Path } from "three";
import { cream, outline, oval, patch, petalRing, polygon, type Ink } from "./rug-art";

function tuft(c: Ink, x: number, y: number, green: boolean) {
  const shade = green ? "#478037" : "#ae522a";
  polygon(
    c,
    shade,
    x - 6,
    y,
    x - 14,
    y - 17,
    x - 4,
    y - 6,
    x - 1,
    y - 26,
    x + 4,
    y - 5,
    x + 14,
    y - 17,
    x + 6,
    y,
  );
  polygon(
    c,
    green ? "#d0db51" : "#fff098",
    x - 2,
    y,
    x - 14,
    y - 10,
    x,
    y - 4,
    x + 9,
    y - 13,
    x + 3,
    y,
  );
}

function steppingStones(c: Ink, green: boolean) {
  patch(c, green ? "#5c963c" : "#c46029");
  patch(c, green ? "#93bf45" : "#f5b44d", 0, 62, 400, 276);
  for (const y of [62, 338])
    for (let x = 0; x <= 400; x += 14) {
      oval(c, green ? "#93bf45" : "#f5b44d", x, y, 13, 4 + (x % 13));
    }
  for (const [x, y, r] of [
    [-8, 116, 42],
    [75, 263, 60],
    [193, 142, 58],
    [324, 235, 62],
    [401, 120, 33],
    [154, 252, 17],
    [274, 135, 15],
  ] as const) {
    oval(c, green ? "#709338" : "#d88331", x, y + 8, r + 3, r * 0.74);
    oval(c, "#dfcdb1", x, y + 4, r, r * 0.74);
    oval(c, "#fff4dc", x, y, r, r * 0.74);
    oval(c, "#f3e4cc", x - r * 0.2, y - r * 0.27, r * 0.41, r * 0.23, -0.22);
  }
  for (const [x, y] of [
    [34, 241],
    [110, 153],
    [218, 303],
    [229, 173],
    [348, 132],
    [355, 263],
  ] as const)
    tuft(c, x, y, green);
}

// Jitter a shared grid, then chamfer each stone individually, leaving narrow mortar seams.
function mosaic(c: Ink, kind: "river" | "path" | "moss") {
  const moss = kind === "moss";
  const colors = moss
    ? ["#898563", "#a0a278", "#766e57", "#9b9870", "#736752"]
    : ["#625a52", "#908880", "#aaa49b", "#cac6bd", "#817976"];
  const vertex = (col: number, row: number) =>
    [
      col * 58 + (row % 2) * 29 + Math.sin(col * 4 + row * 7) * 12,
      row * 74 + Math.cos(col * 11 - row * 5) * 14,
    ] as const;
  patch(c, moss ? "#596536" : "#e6e0d3");
  c.lineJoin = "round";
  for (let j = -1; j < 6; j++)
    for (let i = -1; i < 8; i++) {
      const corners = [vertex(i, j), vertex(i + 1, j), vertex(i + 1, j + 1), vertex(i, j + 1)];
      c.beginPath();
      corners.forEach(([x, y], k) => {
        const t = 0.12 + 0.16 * Math.abs(Math.sin(i * 7 + j * 3 + k));
        for (const n of [(k + 3) % 4, (k + 1) % 4]) {
          const [u, v] = corners[n]!;
          c.lineTo(x * (1 - t) + u * t, y * (1 - t) + v * t);
        }
      });
      c.closePath();
      c.fillStyle = colors[(21 + i * 3 + j * 7 + i * j) % colors.length]!;
      c.fill();
      c.strokeStyle = moss ? "#64663c" : "#e6e0d3";
      c.lineWidth = 4;
      c.stroke();
    }
  if (kind === "path") {
    for (const y of [0, 342]) {
      patch(c, "#544f4d", 0, y, 400, 58);
      patch(c, cream, 0, y === 0 ? 0 : 348, 400, 52);
      for (let x = 80; x < 400; x += 80) patch(c, "#dccfbf", x, y, 2, 58);
    }
  }
  if (moss) {
    for (let i = 0; i < 32; i++) {
      const x = (i * 149) % 403,
        y = i % 3 === 0 ? (i * 31) % 400 : i % 2 === 0 ? 25 : 387;
      oval(c, "#7f9f37", x, y, 19, 16);
      tuft(c, x, y, true);
      if (i % 3 === 0) {
        petalRing(c, x + 5, y - 17, 9, 5, cream);
        oval(c, "#ffbf32", x + 5, y - 17, 4);
      }
    }
  }
}

function flowerPath(c: Ink) {
  patch(c, cream);
  patch(c, "#eab876", 0, 62, 400, 276);
  patch(c, "#9bb145", 0, 68, 400, 264);
  for (const sign of [1, -1]) {
    c.save();
    if (sign < 0) {
      c.translate(400, 400);
      c.rotate(Math.PI);
    }
    for (let i = 0; i < 14; i++) {
      const x = 33 * i - 15,
        y = 68 + 15 * Math.sin(i * 1.7);
      oval(c, "#668330", x + 12, y, 10, 6, -0.4);
      oval(c, "#b7c658", x + 11, y - 9, 7, 7, 0.6);
      petalRing(c, x, y, i % 3 ? 7 : 13, 5, i % 3 ? "#fff6bb" : "#fffdf6");
      oval(c, "#e6a73b", x, y, i % 3 ? 2 : 4);
      oval(c, "#fff4c7", x + 9, 133 + Math.sin(i * 4) * 41, 2, 6, i);
    }
    c.restore();
  }
}

function snow(c: Ink) {
  const edge = new Path().moveTo(42, 16);
  for (let i = 0; i < 4; i++) {
    const to = (x: number, y: number) =>
      [
        [x, y],
        [400 - y, x],
        [400 - x, 400 - y],
        [y, 400 - x],
      ][i]! as [number, number];

    for (let j = 0; j < 6; j++) {
      const x = 42 + j * 53;
      edge.quadraticCurveTo(...to(x + 23, j % 2 ? 0 : 6), ...to(x + 53, 16));
    }
    edge.quadraticCurveTo(...to(384, 16), ...to(384, 42));
  }
  patch(c, "#f7fdff");
  outline(c, edge, "#9fdbf3", 42);
  outline(c, edge, "#72badc", 14);
  for (let i = 0; i < 17; i++) {
    const x = ((i * 107) % 336) + 32,
      y = i % 2 === 0 ? 31 : 365;
    oval(c, "#bbe4fa", x, y, 22, 26);
    oval(c, "#fcffff", x - 6, y - 4, 19, 19);
  }
  for (const [x, y] of [
    [32, 164],
    [364, 274],
    [149, 201],
    [279, 109],
    [220, 328],
  ] as const) {
    oval(c, "#bce6fc", x, y, 24, 30);
    oval(c, "#fffefa", x - 8, y + 3, 18, 22);
  }
  return edge;
}

function pool(c: Ink) {
  patch(c, "#35cde8");
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 10; i++) {
      const x = i * 47 - 20 + (j % 2) * 21,
        y = j * 52 + Math.sin(i * 2 + j) * 12;
      c.beginPath();
      c.moveTo(x - 24, y);
      c.bezierCurveTo(x - 10, y - 6, x - 9, y + 16, x + 25, y - 7);
      c.strokeStyle = (i + j) % 3 ? "#90f8f8" : "#e5ffff";
      c.lineWidth = 3 + (j % 3);
      c.stroke();
      oval(c, "#30b0df", x, y + 12, 11, 3, 0.12);
      if ((i * j) % 7 === 2)
        polygon(
          c,
          "#ffffff",
          x - 6,
          y,
          x - 1,
          y - 2,
          x,
          y - 12,
          x + 2,
          y - 2,
          x + 7,
          y,
          x + 1,
          y + 2,
          x,
          y + 11,
          x - 1,
          y + 2,
        );
    }
}

function singleStone(c: Ink) {
  const edge = new Path()
    .moveTo(0, 155)
    .lineTo(103, 20)
    .lineTo(250, 1)
    .lineTo(368, 69)
    .lineTo(400, 249)
    .lineTo(325, 376)
    .lineTo(152, 399)
    .lineTo(36, 335);
  patch(c, "#b9b3a7");
  outline(c, edge, "#948f85", 35);
  polygon(c, "#9e988c", 100, 25, 165, 141, 204, 152, 184, 225, 175, 167, 136, 155);
  for (const x of [75, 263, 306]) oval(c, "#cac6bc", x, x - 5, 14, 11);
  return edge;
}

export const gardenRugs = {
  batukering: (c: Ink) => steppingStones(c, false),
  batuhijau: (c: Ink) => steppingStones(c, true),
  jalanbatu: (c: Ink) => mosaic(c, "path"),
  batukali: (c: Ink) => mosaic(c, "river"),
  batulumut: (c: Ink) => mosaic(c, "moss"),
  jalurbunga: flowerPath,
  saljutebal: snow,
  kolambiru: pool,
  batupijak: singleStone,
};
