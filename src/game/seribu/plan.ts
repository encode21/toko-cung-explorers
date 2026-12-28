import { ISLANDS, LAGOONS, PATHS, type Oval } from "./model";

// One set of paths for the ground texture and both maps. All dimensions in metres.
export function ovals(
  ctx: CanvasRenderingContext2D,
  shapes: readonly Oval[],
  inset: number,
  fill: string,
) {
  ctx.fillStyle = fill;
  for (const [x, z, rx, rz] of shapes) {
    const scale = 1 - inset / Math.min(rx, rz);
    if (scale <= 0) continue;
    ctx.beginPath();
    ctx.ellipse(x, z, rx * scale, rz * scale, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
}

export function drawShore(ctx: CanvasRenderingContext2D, map = false) {
  ovals(ctx, ISLANDS, map ? 0 : -1.5, map ? "#ffe1a5" : "#ffe3ae");
  ovals(ctx, ISLANDS, 10, "#badb78");
  ovals(ctx, ISLANDS, 12, "#9ece69");
  const pool = LAGOONS.slice(0, -1);
  ovals(ctx, pool, -6.3, "#e6c897");
  ovals(ctx, pool, -5.9, "#fff1d9");
  ovals(ctx, pool, -0.8, "#fbfaf4");
  ovals(ctx, pool, -0.2, "#6cccbf");
  ovals(ctx, [LAGOONS[3]!], -3.2, "#e5ce91");
  ovals(ctx, LAGOONS, 0, map ? "#69dedb" : "#84ccc6");
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [width, tone] of [
    [3.8, "#d2a779"],
    [3.15, "#fff0d1"],
  ] as const) {
    ctx.lineWidth = width;
    ctx.strokeStyle = tone;
    for (const points of PATHS) {
      ctx.beginPath();
      ctx.moveTo(...points[0]!);
      for (let i = 1; i < points.length - 1; i++) {
        const [x, z] = points[i]!,
          next = points[i + 1]!;
        ctx.quadraticCurveTo(x, z, (x + next[0]) / 2, (z + next[1]) / 2);
      }
      ctx.lineTo(...points[points.length - 1]!);
      ctx.stroke();
    }
  }
}
