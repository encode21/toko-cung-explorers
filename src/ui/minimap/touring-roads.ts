import {
  activeBranch,
  paths,
  routes,
  selectedRoute,
  type Route,
  type Branch,
} from "@/game/touring/model";

let lines: { id: Route; path: Path2D }[] | undefined;
export function drawTouringRoads(
  ctx: CanvasRenderingContext2D,
  scale: number,
  route: Route | undefined,
  choice: Branch = "high",
) {
  lines ??= routes.map((id) => ({
    id,
    path: new Path2D("M" + paths[id].map(([x, , z]) => x + "," + z).join("L")),
  }));
  const branch = activeBranch(route, choice);
  for (const { id, path } of lines) {
    ctx.strokeStyle = "#153746";
    ctx.lineWidth = 10 / scale;
    ctx.stroke(path);
    ctx.strokeStyle = selectedRoute(id, branch) ? "#ffbd42" : "#fffef5";
    ctx.lineWidth = 6 / scale;
    ctx.stroke(path);
  }
}
