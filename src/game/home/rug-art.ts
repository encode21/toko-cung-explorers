import { Path } from "three";

export type Ink = CanvasRenderingContext2D;
// Design space runs from (0, 0) to (400, 400). The optional outline cuts
// the actual mesh, so a curved rug has a continuous edge, even at floor level.
export type RugPattern = (ctx: Ink) => Path | void;
export const cream = "#fff8e8";

export function patch(c: Ink, color: string, x = 0, y = 0, w = 400, h = 400) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

export function oval(c: Ink, color: string, x: number, y: number, rx: number, ry = rx, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
  c.fill();
}

export function polygon(c: Ink, color: string, ...coords: number[]) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i]!, coords[i + 1]!);
  c.fill();
}

export function outline(c: Ink, path: Path, color: string, width: number) {
  c.beginPath();
  for (const { x, y } of path.getPoints(12)) c.lineTo(x, y);
  c.closePath();
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineJoin = "round";
  c.stroke();
}

export function petalRing(
  c: Ink,
  x: number,
  y: number,
  length: number,
  count: number,
  color: string,
) {
  for (let i = 0; i < count; i++) {
    const angle = (i * Math.PI * 2) / count;
    oval(
      c,
      color,
      x + length * Math.cos(angle) * 0.57,
      y + length * Math.sin(angle) * 0.57,
      length * 0.52,
      length * 0.27,
      angle,
    );
  }
}

// A scalloped perimeter for cloth and wool.
export function scallops(lobes: number, depth: number) {
  const path = new Path();
  for (let i = 0; i < lobes * 6; i++) {
    const a = (i * Math.PI) / (lobes * 3);
    const r = 200 - (depth * (1 - Math.cos(lobes * a))) / 2;
    const x = 200 + Math.cos(a) * r,
      y = 200 + Math.sin(a) * r;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  return path;
}
