import { bend } from "./curve.ts";
import { paths, type Route } from "./model.ts";

function road(route: Route) {
  const points = paths[route];
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, , z] = points[i]!,
      [a, , b] = points[i - 1]!;
    lengths.push(lengths[i - 1]! + Math.hypot(a - x, b - z));
  }
  return { route, lengths, total: lengths.at(-1)! };
}
const main = road("main"),
  high = road("high"),
  coast = road("coast"),
  town = road("town"),
  pakis = road("pakis");
const length = main.total + high.total + town.total + pakis.total;
const count = 2 * Math.floor(length / 1400);
const interval = length / count;

// Alternate branches. A slightly faster coastal cruise keeps separation on rejoining.
export const touringFleet = Array.from({ length: count * 2 }, (_, i) => ({
  id: "touring-" + i,
  direction: i < count ? 1 : -1,
  seaside: i % 2 === 1,
  offset: ((i % count) + (i < count ? 0.2 : 0.61) + 0.09 * Math.sin(i * 7)) * interval,
  kind: (["family-mpv", "city-car", "sedan"] as const)[i % 3]!,
  color: ["#c8d0d2", "#ad3d34", "#394b5b", "#f1eee7", "#739eab"][i % 5]!,
}));
export type Car = (typeof touringFleet)[number];
/** Where a survey point of a route lies on the shared line of both branches. */
export function travelAt(route: Route, i: number) {
  const at = { main, high, coast, town, pakis }[route].lengths[i]!;
  if (route === "main") return at;
  if (route === "high") return main.total + at;
  if (route === "coast") return main.total + (at * high.total) / coast.total;
  return main.total + high.total + (route === "pakis" ? town.total : 0) + at;
}
export const lineLength = length;
export const scheduled = (car: Car, seconds: number) => (car.offset + seconds * 10) % length;
function centre(at: number, seaside: boolean) {
  let line = main;
  if (at > main.total) {
    at -= main.total;
    if (at < high.total) {
      line = seaside ? coast : high;
      at *= line.total / high.total;
    } else {
      at -= high.total;
      line = town;
      if (at > town.total) {
        line = pakis;
        at -= town.total;
      }
    }
  }
  const { lengths, route } = line;
  let lo = 0,
    hi = lengths.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (lengths[mid]! <= at) lo = mid;
    else hi = mid;
  }
  const t = (at - lengths[lo]!) / (lengths[hi]! - lengths[lo]!);
  return bend(route, lo, t);
}
export function carAt(car: Pick<Car, "direction" | "seaside">, travel: number, lane = 2.55) {
  const at = car.direction > 0 ? travel : length - travel;
  if (at < 61 || at > length - 80) return;
  const p = centre(at, car.seaside),
    a = centre(at - car.direction * 4, car.seaside),
    b = centre(at + car.direction * 4, car.seaside);
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  const pitch = -Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
  return {
    x: p.x + lane * Math.cos(yaw),
    y: p.y + 0.025,
    z: p.z - lane * Math.sin(yaw),
    yaw,
    pitch,
  };
}
export function followingSpeed(gap: number) {
  return Math.min(10, Math.max(0, (gap - 7) * 0.65));
}
