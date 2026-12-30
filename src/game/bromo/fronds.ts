import * as T from "three";
import { cutoutTexture } from "../world/conifer";
import { LOW_QUALITY } from "../engine/quality";

/** Narrow leaflets along a curved rib, shared by the ferns and the palm crowns. */
export function fronds() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#c2b577";
  ctx.fillRect(125, 18, 6, 494);
  for (let i = 0; i < 64; i++) {
    const t = i / 64;
    const y = 456 - t * 417;
    const reach = (12 + 105 * Math.sin(Math.PI * (0.25 + 0.75 * t))) * (i % 2 ? -1 : 1);
    const rise = 39 + 23 * Math.sin(t * Math.PI) + 8 * Math.sin(i * 7);
    ctx.fillStyle = `hsl(${70 + (i % 8) * 3} 35% ${63 + (i % 5) * 5}%)`;
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(128 + reach * 0.68, y - 8, 128 + reach, y - rise);
    ctx.quadraticCurveTo(128 + reach * 0.4, y - 10, 128, y - 17);
    ctx.fill();
  }

  const vertices: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const steps = LOW_QUALITY ? 3 : 5;
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      c = Math.cos(a),
      s = Math.sin(a);
    const length = 1 - 0.047 * i,
      rise = 1.65 + i * 0.026;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        r = length * t;
      const y = t * (rise - (1.9 - i * 0.075) * t);
      const shade = 0.42 + t * 0.33 + i * 0.048;
      for (const side of [-1, 1]) {
        const w = side * (0.23 - i * 0.003);
        vertices.push(c * r - s * w, y + w * Math.sin(i) * 0.55, s * r + c * w);
        uv.push((side + 1) / 2, t);
        colors.push(shade, shade, shade);
      }
      const n = vertices.length / 3;
      if (j) indices.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, map: cutoutTexture(canvas, [168, 191, 109]) };
}
