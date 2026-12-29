import { BufferGeometry, CanvasTexture, Float32BufferAttribute, SRGBColorSpace } from "three";
import { CINEMA } from "./layout.ts";

// The wall, four framed illustrations and the entrance lettering share one texture.
export function facadeArt() {
  const c = document.createElement("canvas");
  const n = 1024;
  c.width = c.height = n;
  const p = c.getContext("2d")!;
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  function panel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    left: number,
    top: number,
    width: number,
    height: number,
  ) {
    const k = vertices.length / 3;
    for (const row of [0, 1])
      for (const col of [0, 1]) {
        vertices.push(x + (col - 0.5) * w, y + (0.5 - row) * h, z);
        uv.push((left + width * col) / n, 1 - (top + height * row) / n);
      }
    indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const wall = CINEMA.block.w;
  p.fillStyle = "#cebaaa";
  p.fillRect(0, 0, n, 684);
  for (let j = 0; j < 57; j++)
    for (let i = -1; i < 26; i++) {
      p.fillStyle = ["#efe2d8", "#f0e4da", "#eadcce"][(i * 7 + j * 5 + 9) % 3]!;
      p.fillRect(40 * i + 20 * (j % 2) + 0.54, j * 12 + 0.49, 38.92, 11.02);
    }
  const shade = p.createLinearGradient(0, 508, 0, 684);
  shade.addColorStop(0, "#4a222552");
  shade.addColorStop(1, "#44272209");
  p.fillStyle = shade;
  p.fillRect(0, 508, n, 176);
  p.clearRect(n / 2 - (2.41 * n) / wall, 684 - (3.77 * 684) / 16.6, (4.82 * n) / wall, 178);
  panel(0, 8.3, 0.012, wall, 16.6, 0, 0, n, 684);
  p.textAlign = "center";
  p.fillStyle = "#bd2330";
  p.fillRect(0, 716, 414, 116);
  p.font = "bold 76px Arial";
  p.fillStyle = "#fff4d2";
  p.fillText("CINEMA", 207, 802, 359);
  for (const x of [30, 384]) for (let j = -1; j <= 1; j++) p.fillRect(x - 13, 771 + j * 12, 26, 3);
  panel(0, 3.655, 0.432, 3.82, 0.65, 7, 721, 400, 104);

  for (const [i, x] of [-8.93, -3.59, 3.59, 8.93].entries()) {
    const left = 428 + 148 * i;
    panel(x, 1.99, 0.18, 1.065, 1.59, left + 3, 719, 138, 206);
    p.save();
    p.translate(left, 716);
    const palette = ["#156480", "#d54828", "#326993", "#1f434a"];
    const color = palette[i]!;
    p.fillStyle = color;
    p.fillRect(0, 0, 144, 212);
    p.fillStyle = "#ffce72";
    p.beginPath();
    p.arc(72, 87, 57, 0, 2 * Math.PI);
    p.fill();
    p.fillStyle = "#663431";
    if (i === 0 || i === 2) {
      for (let j = 0; j < 10; j++) {
        const h = 28 + 20 * Math.sin(j * 3 + i) + 15 * (j % 3);
        p.fillRect(j * 15, 156 - h, 15, h);
      }
      p.fillStyle = "#fff6db";
      p.font = "900 85px Arial";
      p.fillText(i === 0 ? "✈" : "★", 73, 102, 110);
    } else if (i === 1) {
      p.beginPath();
      p.moveTo(24, 95);
      p.lineTo(34, 42);
      p.lineTo(74, 75);
      p.lineTo(111, 42);
      p.lineTo(121, 95);
      p.closePath();
      p.fill();
      p.beginPath();
      p.ellipse(72, 101, 50, 40, 0, 0, Math.PI * 2);
      p.fill();
      p.fillStyle = "#fff5e1";
      for (const a of [54, 90]) {
        p.beginPath();
        p.arc(a, 95, 6, 0, 7);
        p.fill();
      }
      p.fillRect(66, 109, 12, 6);
    } else {
      for (let j = 0; j < 7; j++) {
        p.fillStyle = j % 2 ? "#ec3735" : "#fff1b3";
        p.fillRect(37 + j * 10, 80, 10, 64);
      }
      p.fillStyle = "#fff8d3";
      for (let j = 0; j < 8; j++) {
        p.beginPath();
        p.arc(38 + j * 10, 77 - 14 * Math.sin(j * 0.49), 12, 0, 7);
        p.fill();
      }
    }
    p.font = "900 34px Arial";
    p.fillStyle = "#fff2cd";
    p.fillText(["LANGIT", "OYEN", "SENJA", "POP!"][i]!, 72, 190, 119);
    p.restore();
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  return { map, geometry: g };
}
