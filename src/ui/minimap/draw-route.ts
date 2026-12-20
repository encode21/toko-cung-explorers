import { useDriveGuide } from "@/game/navigation/drive-guide";

export function drawRoute(
  ctx: CanvasRenderingContext2D,
  x: (n: number) => number,
  z: (n: number) => number,
  gang = false,
  width = 4,
) {
  const guide = useDriveGuide.getState();
  if (guide.gang !== gang || !guide.points.length) return;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const p of guide.points) ctx.lineTo(x(p.x), z(p.z));
  ctx.strokeStyle = "#0c292e";
  ctx.lineWidth = width + 3;
  ctx.stroke();
  ctx.strokeStyle = "#43ead8";
  ctx.lineWidth = width;
  ctx.stroke();
  const end = guide.points.at(-1)!;
  ctx.beginPath();
  ctx.arc(x(end.x), z(end.z), 5, 0, 2 * Math.PI);
  ctx.fillStyle = "#ff923d";
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}
