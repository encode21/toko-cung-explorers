import {
  activeBranch,
  paths,
  routes,
  panoramaZones,
  selectedRoute,
  type Route,
  type Branch,
} from "@/game/touring/model";

import { islands, shoreLine, shoreX, shoreZ } from "@/game/touring/regions";

const line = (route: Route, from: number, to: number) =>
  "M" +
  paths[route]
    .slice(from, to + 1)
    .map(([x, , z]) => x + "," + z)
    .join("L");
const shore = (points: number[][]) =>
  "M" + points.map(([x, z]) => [x! + shoreX, z! + shoreZ].join(",")).join("L") + "Z";
export const lakePath = shore(paths.shore);
export const islandPath =
  shore(paths.island) +
  islands
    .map(
      (site) =>
        "M" + site.shape.map(([u, v]) => [site.x + u!, site.z + v!].join(",")).join("L") + "Z",
    )
    .join("");
export const coastPath =
  "M" + shoreLine.map(([x, , z]) => x + "," + z).join("L") + "L-40000,3900V22000H40000V10000Z";
export const plots = (
  [
    ["main", 285, 525],
    ["main", 545, 780],
    ["main", 832, 1150],
    ["high", 480, 775],
    ["pakis", 19, 140],
    ["town", 0, 109],
  ] as const
).map(([route, a, b]) => ({ d: line(route, a, b), city: route === "town" }));
export const panoramas = panoramaZones.map(([route, a, b, name]) => {
  const [x, , z] = paths[route][Math.round((a + b) / 2)]!;
  return { name, x, z, d: line(route, a, b + 1) };
});
let water: Path2D | undefined,
  land: Path2D | undefined,
  beds: Path2D | undefined,
  views: Path2D | undefined;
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
  ctx.fillStyle = "#549fb1";
  ctx.fill((water ??= new Path2D(coastPath + lakePath)));
  ctx.fillStyle = "#76945e";
  ctx.fill((land ??= new Path2D(islandPath)));
  ctx.strokeStyle = "#8aab5e";
  ctx.lineWidth = 120;
  ctx.stroke(
    (beds ??= new Path2D(
      plots
        .filter((p) => !p.city)
        .map((p) => p.d)
        .join(""),
    )),
  );
  const branch = activeBranch(route, choice);
  for (const { id, path } of lines) {
    ctx.strokeStyle = "#153746";
    ctx.lineWidth = 10 / scale;
    ctx.stroke(path);
    ctx.strokeStyle = selectedRoute(id, branch) ? "#ffbd42" : "#fffef5";
    ctx.lineWidth = 6 / scale;
    ctx.stroke(path);
  }
  ctx.strokeStyle = "#f87b29";
  ctx.lineWidth = 3 / scale;
  ctx.stroke((views ??= new Path2D(panoramas.map((p) => p.d).join(""))));
}
