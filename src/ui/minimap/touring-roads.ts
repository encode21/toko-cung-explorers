import {
  activeBranch,
  paths,
  routes,
  panoramaZones,
  selectedRoute,
  type Route,
  type Branch,
} from "@/game/touring/model";

import { intoMalang } from "@/game/touring/pakis";
import { routes as bromo } from "@/game/bromo/model";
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
  "M" + shoreLine.map(([x, , z]) => x + "," + z).join("L") + "L9600,9680V22000H-3600V9700Z";
export const plots = (
  [
    ["main", 285, 525],
    ["main", 545, 1015],
    ["main", 1114, 1432],
    ["high", 761, 1034],
    ["pakis", 17, 116],
    ["town", 0, paths.town.length - 1],
  ] as const
).map(([route, a, b]) => ({ d: line(route, a, b), city: route === "town" }));
export const panoramas = panoramaZones.map(([route, a, b, name]) => {
  const [x, , z] = paths[route][Math.round((a + b) / 2)]!;
  return { name, x, z, d: line(route, a, b + 1) };
});
export const pakisRoad =
  "M" +
  bromo.malang
    .slice(87, 254)
    .map(([x, z]) => x + intoMalang.x + "," + (z + intoMalang.z))
    .join("L");

export function tourPoint(x: number, z: number): [number, number] {
  return x < -7400 && Math.abs(z - 2180) < 500 ? [x + intoMalang.x, z + intoMalang.z] : [x, z];
}

let junction: Path2D | undefined;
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
  ctx.strokeStyle = "#fffef5";
  ctx.lineWidth = 6 / scale;
  ctx.stroke((junction ??= new Path2D(pakisRoad)));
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
