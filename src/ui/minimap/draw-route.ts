import { useDriveGuide } from "@/game/navigation/drive-guide";

export function drawRoute(
  ctx: CanvasRenderingContext2D,
  x: (n: number) => number,
  z: (n: number) => number,
  gang = false,
  width = 4,
) {
  const guide = useDriveGuide.getState();
  const roadEnd = guide.points.at(-1);
  const end = guide.door ?? roadEnd;
  if (guide.gang !== gang || !end) return;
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
  if (guide.door && roadEnd) {
    ctx.beginPath();
    ctx.moveTo(x(roadEnd.x), z(roadEnd.z));
    ctx.lineTo(x(end.x), z(end.z));
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ff923d";
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.beginPath();
  ctx.arc(x(end.x), z(end.z), 5, 0, 2 * Math.PI);
  ctx.fillStyle = "#ff923d";
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}
