import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { loftRooms } from "./decor.json";
import { homeItem } from "./design";

export type Brush = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;

export function passageHeight(id: string) {
  return id === "gerbangdino" ? 2.48 : loftRooms.doorHeight;
}

export function dimensions(id: string) {
  return homeItem(id)!.size as [number, number, number];
}

// Keep the small inlays on one map per pane. Only the frame, handles and mouldings need meshes.
export function usePanel(
  id: string,
  draw: (c: Brush, id: string) => void,
  width: number,
  height: number,
) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    draw(ctx, id);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, [id, draw, width, height]);
  useEffect(() => () => map.dispose(), [map]);
  return map;
}

export function gradient(c: Brush, length: number, colors: string[], horizontal = false) {
  const g = c.createLinearGradient(0, 0, horizontal ? length : 0, horizontal ? 0 : length);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
export function rect(
  c: Brush,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: Paint,
  edge?: string,
  weight = 2,
) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = weight;
    c.strokeRect(x, y, w, h);
  }
}
export function motif(c: Brush, d: string, fill: Paint, edge?: string, weight = 2) {
  const path = new Path2D(d);
  c.fillStyle = fill;
  c.fill(path);
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = weight;
    c.stroke(path);
  }
}
export function heart(
  c: Brush,
  x: number,
  y: number,
  size: number,
  color: string,
  trim = "#ffffff",
) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  motif(c, "M0 0.48C-1 -0.14 -0.34 -0.81 0 -0.3C0.34 -0.81 1 -0.14 0 0.48Z", color, trim, 0.05);
  c.restore();
}
export function star(
  c: Brush,
  x: number,
  y: number,
  r: number,
  fill: Paint,
  edge: string,
  weight = 3,
) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5,
      length = i % 2 ? r * 0.47 : r;
    return [x + Math.sin(a) * length, y - Math.cos(a) * length].join(",");
  });
  motif(c, "M" + points.join("L") + "Z", fill, edge, weight);
}
