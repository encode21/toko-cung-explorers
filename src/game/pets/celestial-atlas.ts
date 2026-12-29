import { CanvasTexture, Texture } from "three";
import { palette } from "./celestial-config";

// Pixel rectangles include a transparent gutter. The ground compass gets
// a quarter of the sheet because it's usually seen at a grazing angle.
const tiles = {
  rune: [0, 0, 256, 256],
  wave: [256, 0, 128, 128],
  portal: [384, 0, 128, 128],
  ripple: [256, 128, 128, 128],
  moon: [384, 128, 128, 128],
  blessing: [0, 256, 192, 120],
  crown: [192, 256, 128, 96],
  heart: [320, 256, 96, 96],
  pillar: [416, 256, 96, 128],
  arc: [0, 384, 256, 64],
  ribbon: [0, 448, 256, 64],
  star: [256, 384, 128, 128],
  spark: [384, 384, 64, 64],
  glow: [448, 384, 64, 64],
  dust: [384, 448, 64, 64],
  contact: [448, 448, 64, 64],
} as const;
export type CelestialIcon = Exclude<keyof typeof tiles, "ribbon">;
const side = 512;
export function tile(icon: keyof typeof tiles) {
  return tiles[icon];
}
export const texel = 1 / side;

function draw() {
  if (typeof document === "undefined") return new Texture();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new Texture();
  const c = ctx;
  const css = (n: number) => "#" + n.toString(16).padStart(6, "0");
  const gold = css(palette.gold),
    sky = css(palette.sky),
    blue = css(palette.sapphire),
    pearl = css(palette.pearl),
    ice = css(palette.star);
  c.lineJoin = c.lineCap = "round";
  function paint(icon: keyof typeof tiles, work: () => void) {
    const [x, y, w, h] = tiles[icon];
    c.save();
    c.beginPath();
    c.rect(x + 2, y + 2, w - 4, h - 4);
    c.clip();
    c.translate(x + w / 2, y + h / 2);
    work();
    c.restore();
  }
  function light(x: number, y: number, r: number, color: string, strength = 1) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(0.18, color + "aa");
    g.addColorStop(0.5, color + "33");
    g.addColorStop(1, color + "00");
    c.save();
    c.globalAlpha *= strength;
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.restore();
  }
  function star(x: number, y: number, r: number, color = gold) {
    light(x, y, r * 1.15, color, 0.9);
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.moveTo(0, -r);
    for (let i = 0; i < 4; i++) {
      c.quadraticCurveTo(0.085 * r, -0.09 * r, r, 0);
      c.rotate(Math.PI / 2);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.scale(0.72, 0.72);
    c.beginPath();
    c.moveTo(0, -r);
    for (let i = 0; i < 4; i++) {
      c.quadraticCurveTo(0.14 * r, -0.14 * r, r, 0);
      c.rotate(Math.PI / 2);
    }
    c.fillStyle = "#ffffff";
    c.fill();
    c.restore();
  }
  function illuminate(color: string, stroke: string, width: number, blur = 5) {
    c.save();
    c.shadowColor = color;
    c.shadowBlur = blur;
    c.strokeStyle = color;
    c.lineWidth = width * 1.85;
    c.globalAlpha *= 0.44;
    c.stroke();
    c.restore();
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
  function ring(radius: number, color: string, core: string, width: number) {
    c.beginPath();
    c.arc(0, 0, radius, 0, 2 * Math.PI);
    illuminate(color, core, width);
  }
  // Arc coordinates are shared by the standalone and compact blessing.
  function arc() {
    c.beginPath();
    c.moveTo(-109, 16);
    c.quadraticCurveTo(0, -48, 109, 16);
    illuminate(blue, sky, 2.35);
    for (let i = -2; i <= 2; i++) star(i * 54.5, -16 + 8 * i * i, i ? 10 : 12);
  }
  function crown() {
    light(0, 2, 51, gold, 0.3);
    const metal = c.createLinearGradient(-49, 0, 49, 0);
    for (const [t, col] of [
      [0, gold],
      [0.24, pearl],
      [0.5, "#f09a32"],
      [0.75, pearl],
      [1, gold],
    ] as const)
      metal.addColorStop(t, col);
    c.beginPath();
    c.moveTo(-37, 27);
    c.lineTo(-51, -18);
    c.quadraticCurveTo(-17, 21, 0, -35);
    c.quadraticCurveTo(17, 21, 51, -18);
    c.lineTo(37, 27);
    c.quadraticCurveTo(0, 17, -37, 27);
    c.closePath();
    c.fillStyle = "#343080ce";
    c.fill();
    illuminate("#fcb43d", pearl, 3);
    c.strokeStyle = metal;
    c.lineWidth = 4;
    c.stroke();
    c.beginPath();
    c.ellipse(0, 27, 37, 7, 0, 0, 2 * Math.PI);
    c.fillStyle = "#2a265d";
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(0, -13);
    c.lineTo(10, 4);
    c.lineTo(0, 20);
    c.lineTo(-10, 4);
    c.closePath();
    c.fillStyle = blue;
    c.fill();
    c.strokeStyle = gold;
    c.lineWidth = 2.5;
    c.stroke();
    c.beginPath();
    c.moveTo(0, -9);
    c.lineTo(0, 15);
    c.lineTo(-7, 4);
    c.fillStyle = sky;
    c.fill();
    star(0, 3, 6, ice);
    star(0, -34, 10);
    for (const sign of [-1, 1]) {
      star(sign * 50, -18, 8);
      star(sign * 26, 11, 6);
    }
  }
  paint("arc", arc);
  paint("crown", crown);
  paint("blessing", () => {
    c.save();
    c.translate(0, -30);
    c.scale(0.75, 0.75);
    arc();
    c.restore();
    c.translate(0, 22);
    c.scale(0.77, 0.77);
    crown();
  });
  paint("rune", () => {
    ring(108, blue, sky, 1.2);
    ring(90, "#ff9c3c", gold, 2.4);
    ring(78, gold, pearl, 1.3);
    for (let i = 0; i < 32; i++) {
      if (i % 8 === 0) star(0, -90, 19);
      else if (i % 4 === 0) star(0, -90, 7);
      else {
        c.beginPath();
        c.moveTo(0, -81);
        c.lineTo(0, i % 2 ? -84 : -87);
        c.strokeStyle = gold;
        c.lineWidth = 1.7;
        c.stroke();
      }
      c.rotate(Math.PI / 16);
    }
  });
  paint("wave", () => ring(53, "#ff9e44", gold, 2));
  paint("ripple", () => {
    ring(54, blue, sky, 1.6);
    ring(43, sky, ice, 1.2);
    star(31, -30, 7, ice);
  });
  paint("portal", () => {
    ring(53, blue, sky, 3);
    ring(45, blue, ice, 1.6);
    for (let i = 0; i < 8; i++) {
      star(0, -49, i % 2 ? 5 : 9);
      c.rotate(Math.PI / 4);
    }
  });
  paint("moon", () => {
    light(-10, 0, 52, gold, 0.4);
    c.beginPath();
    c.moveTo(12, -47);
    c.bezierCurveTo(-29, -29, -9, 29, 41, 15);
    c.bezierCurveTo(16, 72, -61, 45, -46, -14);
    c.quadraticCurveTo(-34, -54, 12, -47);
    c.fillStyle = gold;
    c.fill();
    illuminate(gold, pearl, 2);
    star(22, -20, 17, ice);
    star(42, -32, 6);
  });
  paint("heart", () => {
    light(0, -2, 44, gold, 0.6);
    c.beginPath();
    c.moveTo(0, 36);
    c.bezierCurveTo(77, -17, 25, -57, 0, -20);
    c.bezierCurveTo(-25, -57, -77, -17, 0, 36);
    c.fillStyle = gold;
    c.fill();
    illuminate("#eb953c", gold, 4);
    star(-20, -17, 10, pearl);
  });
  paint("star", () => star(0, 0, 51, "#ffffff"));
  paint("spark", () => {
    star(0, 0, 24);
    star(-16, -16, 5);
    star(16, 14, 5);
  });
  paint("glow", () => light(0, 0, 30, "#ffffff"));
  paint("contact", () => {
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, 30);
    shade.addColorStop(0, "white");
    shade.addColorStop(0.36, "#ffffffda");
    shade.addColorStop(0.76, "#ffffff58");
    shade.addColorStop(1, "#ffffff00");
    c.fillStyle = shade;
    c.fillRect(-30, -30, 60, 60);
  });
  paint("dust", () => {
    light(0, 0, 30, "#ffffff");
    light(0, 0, 13, "#ffffff");
  });
  function beam(width: number, h: number) {
    const g = c.createLinearGradient(-width, 0, width, 0);
    for (const [pos, a] of [
      [0, 0],
      [0.25, 0.08],
      [0.44, 0.46],
      [0.5, 1],
      [0.56, 0.46],
      [0.75, 0.08],
      [1, 0],
    ] as const)
      g.addColorStop(pos, `rgba(255,255,255,${a})`);
    c.fillStyle = g;
    c.fillRect(-width, -h, 2 * width, 2 * h);
  }
  paint("pillar", () => {
    beam(45, 62);
    const fade = c.createLinearGradient(0, -62, 0, 62);
    fade.addColorStop(0, "transparent");
    fade.addColorStop(0.75, "white");
    fade.addColorStop(1, "transparent");
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = fade;
    c.fillRect(-48, -64, 96, 128);
  });
  paint("ribbon", () => {
    c.rotate(Math.PI / 2);
    beam(29, 128);
  });
  const texture = new CanvasTexture(canvas);
  texture.premultiplyAlpha = true;
  texture.anisotropy = 4;
  return texture;
}

// Shared by all visible pets, including overlapping scene lifetimes.
let atlas: Texture | undefined;
let users = 0;
export function acquireAtlas() {
  users++;
  return (atlas ??= draw());
}
export function releaseAtlas() {
  users--;
  if (users === 0) {
    atlas?.dispose();
    atlas = undefined;
  }
}
