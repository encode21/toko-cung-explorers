import { Path } from "three";
import {
  cream,
  outline,
  oval,
  patch,
  polygon,
  scallops,
  type Ink,
  type RugPattern,
} from "./rug-art";
import { gardenRugs } from "./rug-garden";
import { wovenRugs } from "./rug-textiles";

function target(c: Ink) {
  patch(c, cream);
  for (const [r, color] of [
    [160, "#262438"],
    [119, "#2999ec"],
    [80, "#ed3d29"],
    [41, "#ffce23"],
  ] as const) {
    oval(c, "#282433", 200, 200, r + 2);
    oval(c, color, 200, 200, r);
  }
  oval(c, "#ed8425", 200, 200, 4);
  return new Path().absarc(200, 200, 200, 0, Math.PI * 2, false);
}

function clouds(c: Ink) {
  const edge = scallops(6, 26);
  patch(c, "#fff9f9");
  c.save();
  c.translate(200, 200);
  c.scale(0.75, 1);
  c.rotate(Math.PI / 4);
  for (let j = -4; j < 4; j++)
    for (let i = -4; i < 4; i++) if ((i + j) % 2) patch(c, "#d3d2fc", i * 80, j * 80, 80, 80);
  c.restore();
  outline(c, edge, "#a377cc", 46);
  outline(c, edge, "#6c348c", 33);
  return edge;
}

function unicorn(c: Ink) {
  const edge = new Path()
    .moveTo(200, 1)
    .quadraticCurveTo(215, 0, 248, 65)
    .lineTo(273, 77)
    .bezierCurveTo(358, 26, 383, 60, 346, 144)
    .bezierCurveTo(420, 232, 425, 399, 200, 399)
    .bezierCurveTo(-25, 399, -20, 232, 54, 144)
    .bezierCurveTo(17, 60, 42, 26, 127, 77)
    .quadraticCurveTo(147, 66, 152, 65)
    .quadraticCurveTo(183, 0, 200, 1);
  const ink = "#573560";
  patch(c, "#fffaf4");
  for (const side of [-1, 1]) {
    oval(c, "#ff9cd3", 200 + side * 111, 113, 24, 36, side * 0.6);
    oval(c, ink, 200 + side * 72, 214, 15, 18);
    oval(c, "#ffffff", 196 + side * 72, 208, 5);
    oval(c, "#ffb6cb", 200 + side * 111, 246, 20, 9);
  }
  oval(c, "#fbafd5", 200, 329, 126, 81);
  for (const x of [178, 222]) oval(c, ink, x, 275, 6, 7);
  c.beginPath();
  c.moveTo(171, 312);
  c.quadraticCurveTo(200, 340, 229, 312);
  c.lineWidth = 6;
  c.lineCap = "round";
  c.strokeStyle = ink;
  c.stroke();
  polygon(c, "#ffc441", 200, 14, 246, 108, 154, 108);
  polygon(c, "#fff19e", 177, 62, 212, 39, 221, 58, 165, 87);
  oval(c, "#f54b99", 153, 116, 38, 58, 0.89);
  oval(c, "#67e9bf", 192, 133, 46, 60, 0.9);
  oval(c, "#48cfec", 248, 111, 59, 36, 0.45);
  polygon(c, cream, 217, 125, 230, 120, 235, 106, 240, 120, 253, 125, 240, 130, 235, 144, 230, 130);
  outline(c, edge, "#b080d5", 32);
  return edge;
}

function wool(c: Ink) {
  const edge = scallops(36, 6);
  const gradient = c.createRadialGradient(200, 200, 95, 200, 200, 200);
  gradient.addColorStop(0, "#fffdf0");
  gradient.addColorStop(0.72, "#fff5da");
  gradient.addColorStop(1, "#e0bd9d");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 400, 400);
  for (let i = 0; i < 52; i++) {
    const a = (i * Math.PI) / 26;
    oval(
      c,
      i % 2 ? "#fffbeb" : "#fff8e0",
      200 + 177 * Math.cos(a),
      200 + 177 * Math.sin(a),
      16,
      14,
    );
  }
  oval(c, "#efcfa6", 200, 208, 22, 17);
  for (const x of [-24, -8, 8, 24]) oval(c, "#efcfa6", 200 + x, 174 + Math.abs(x) * 0.45, 6, 8);
  return edge;
}

function pinkHeart(c: Ink) {
  const edge = new Path()
    .moveTo(200, 53)
    .bezierCurveTo(120, -57, 0, 23, 0, 135)
    .bezierCurveTo(0, 240, 116, 331, 200, 400)
    .bezierCurveTo(284, 331, 400, 240, 400, 135)
    .bezierCurveTo(400, 23, 280, -57, 200, 53);
  patch(c, "#f44290");
  outline(c, edge, "#d82970", 14);
  c.save();
  c.translate(74, 58);
  c.scale(0.63, 0.63);
  c.beginPath();
  for (const p of edge.getPoints(12)) c.lineTo(p.x, p.y);
  c.fillStyle = cream;
  c.fill();
  c.restore();
  return edge;
}

function jam(c: Ink) {
  patch(c, "#4f2627");
  for (const [inset, color] of [
    [12, "#753b36"],
    [31, "#582123"],
    [38, "#c9152b"],
    [43, "#e81b34"],
  ] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(inset, inset * 1.45, 400 - 2 * inset, 400 - 2.9 * inset, 12);
    c.fill();
  }
  return new Path()
    .moveTo(14, 0)
    .lineTo(386, 0)
    .quadraticCurveTo(400, 0, 400, 20)
    .lineTo(400, 380)
    .quadraticCurveTo(400, 400, 386, 400)
    .lineTo(14, 400)
    .quadraticCurveTo(0, 400, 0, 380)
    .lineTo(0, 20)
    .quadraticCurveTo(0, 0, 14, 0);
}

function hatch(c: Ink) {
  const dark = "#393943";
  patch(c, dark);
  patch(c, "#eee9f1", 6, 10, 388, 380);
  for (let i = 0; i < 16; i++) patch(c, "#d4d1e1", i * 24 + 20, 10, 1, 380);
  for (let i = 0; i < 9; i++) patch(c, "#d4d1e1", 6, i * 40 + 40, 388, 2);
  patch(c, dark, 0, 193, 400, 14);
  polygon(c, "#bbb2c5", 152, 200, 177, 160, 223, 160, 248, 200, 223, 240, 177, 240);
  for (let i = 0; i < 2; i++) {
    polygon(c, dark, 125, 0, 275, 0, 232, 65, 168, 65);
    polygon(c, dark, 0, 98, 38, 155, 38, 245, 0, 302);
    patch(c, "#65e4ea", 175, 47, 50, 5);
    for (const x of [19, 381]) oval(c, "#9592a3", x, 32, 5, 9);
    c.translate(400, 400);
    c.rotate(Math.PI);
  }
}

export const rugPatterns: Readonly<Record<string, RugPattern>> = {
  ...gardenRugs,
  ...wovenRugs,
  sasaran: target,
  awanungu: clouds,
  unicorn,
  buludomba: wool,
  hatipink: pinkHeart,
  camilan: jam,
  labmasa: hatch,
};
