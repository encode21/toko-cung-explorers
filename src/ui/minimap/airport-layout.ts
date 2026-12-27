import { CGK, RUNWAY } from "@/game/airport/model";
import { MAP_PALETTE as colors } from "./map-palette";

// Shared world coordinates for the map and both walking and driving minimaps.
export const airportBlocks: [number, number, number, number, string][] = [
  [3193, -3270, 142, 570, colors.parking],
  [3282, -2700, 46, 234, "#879299"],
  [3328, -2514, 80, 48, "#879299"],
  [RUNWAY - 22.5, -3590, 45, 1180, "#465564"],
  [2920, -3058, 160, 36, colors.walk],
  [3080, -3090, 56, 160, colors.parking],
  [3136, -3122, 57, 264, colors.walk],
  [CGK.x, -3116, 38, 252, colors.store],
  [3055, -2715, 130, 90, colors.store],
  [3167, -2851, 20, 20, colors.store],
  ...[-105, -56, 0, 56, 105].map((offset): [number, number, number, number, string] => [
    3152,
    CGK.z + offset - 16,
    43,
    32,
    "#cf9061",
  ]),
  ...[3084, 3102, 3120].flatMap((x) =>
    [-3023, -2984].map((z): [number, number, number, number, string] => [x, z, 6, 27, "#a5b19e"]),
  ),
  [CGK.x, -2996, 38, 12, "#fff5db"],
  [3193, -2994, 42, 8, "#225e72"],
  [3241, -3011, 6, 34, "#ffffff"],
  [3227, -2996, 34, 4, "#ffffff"],
];
export const airportPaths: [string, string, number, number][] = [
  ["M3305 -2994V-2520Q3305 -2490 3335 -2490H3400Q3430 -2490 3430 -2520", "#f7c75f", 3, 0],
  ["M3430 -3580V-2420", "#faf4da", 2.5, 16],
  ["M2930 -3030H3096V-3005H3106", "#386391", 4, 0],
  ["M3106 -3005V-2990H3162.5", "#ad5623", 4, 0],
  ["M3162.5 -2990H3233V-2992", "#0c7c81", 4, 0],
  ["M3132 -2998V-3129H3407", "#fff5db", 5, 6],
];
let paths: Path2D[] | undefined;
export function drawAirport(ctx: CanvasRenderingContext2D) {
  paths ??= airportPaths.map(([d]) => new Path2D(d));
  ctx.fillStyle = colors.ground;
  ctx.fillRect(2300, -3800, 1400, 1600);
  for (const [x, z, w, h, color] of airportBlocks) {
    ctx.fillStyle = color;
    ctx.fillRect(x, z, w, h);
  }
  airportPaths.forEach(([, color, width, dash], i) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash ? [dash] : []);
    ctx.stroke(paths![i]!);
  });
}
