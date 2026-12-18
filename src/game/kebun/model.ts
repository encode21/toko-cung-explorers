import { housePose, type GangData, type GangHouse } from "../gang/model.ts";

export type Crop = {
  id: string;
  name: string;
  seedPrice: number;
  sellPrice: number;
  growSeconds: number;
  yield: number;
};
export type Plot = { crop: string; readyAt: number };
export type KebunSnapshot = {
  serverTime: number;
  level: number;
  catalog: Crop[];
  seeds: Record<string, number>;
  produce: Record<string, number>;
  plots: (Plot | null)[];
  kas: { cash: number | null; savings: number };
};
export type KebunCommand =
  | { action: "buy" | "sell"; crop: string; qty: number }
  | { action: "plant"; crop: string; plot: number }
  | { action: "harvest"; plot: number };

type Position = [number, number, number];
// Persisted plot IDs remain in row order, including the original eight beds.
export const PLOTS = [-17, -21, -25].flatMap((z) => [-5.4, -2, 2, 5.4].map((x) => ({ x, z })));
const unlockOrder = [1, 2, 0, 3, 5, 6, 4, 7, 8, 9, 10, 11];
const byLevel = [2, 4, 6, 8, 12].map((count) => unlockOrder.slice(0, count));

export function houseLevel(house?: GangHouse) {
  return Math.max(1, Math.min(5, house?.warung?.level ?? 1));
}
export function unlockedPlots(level: number): readonly number[] {
  return byLevel[level - 1] ?? byLevel[0]!;
}
export function plotNumber(index: number) {
  return unlockOrder.indexOf(index) + 1;
}
/** Previously planted beds outside the current boundary remain until their last harvest. */
export function visiblePlot(index: number, level: number, plots?: readonly (Plot | null)[]) {
  return unlockedPlots(level).includes(index) || !!plots?.[index];
}
export function formatGrowTime(seconds: number) {
  const total = Math.max(0, Math.ceil(seconds));
  if (!total) return "Siap panen";
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  return [h && h + " jam", m && m + " menit", !h && s && s + " detik"].filter(Boolean).join(" ");
}
export const STALL: Position = [10.6, 0, -7];
export const GARAGE_X = 9.65;
export const SHOP_REACH = 3.4;
export const BACK_DOOR_Z = -13.45;
export function shopPosition({ origin }: GangData["layout"]): Position {
  return [origin[0] + 8, 0.83, origin[2] + STALL[2]];
}
export function hasGarden(data: GangData) {
  return (
    data.gang === data.home.gang && data.houses.some((h) => h.mine && h.number === data.home.number)
  );
}
export function yardPosition(data: GangData, x: number, z: number): Position {
  const p = housePose(data.home.number, data.layout);
  const [ox, , oz] = data.layout.origin;
  const dir = Math.sin(p.yaw);
  return [ox + p.x + dir * z, 0.83, oz + p.z - dir * x];
}
export function nearestPlot(data: GangData, pos: Position, snapshot?: KebunSnapshot | null) {
  if (data.gang !== data.home.gang || Math.abs(pos[1] - 0.83) > 1.8) return null;
  const house = data.houses.find((h) => h.mine && h.number === data.home.number);
  if (!house) return null;
  const [cx, , cz] = yardPosition(data, 0, -21);
  if (Math.abs(pos[0] - cx) > 7 || Math.abs(pos[2] - cz) > 8) return null;
  const level = snapshot?.level ?? houseLevel(house);
  let nearest: { index: number; distance: number } | null = null;
  for (const [index, plot] of PLOTS.entries()) {
    if (!visiblePlot(index, level, snapshot?.plots)) continue;
    const [x, , z] = yardPosition(data, plot.x, plot.z);
    const distance = Math.hypot(pos[0] - x, pos[2] - z);
    if (distance < (nearest?.distance ?? 2.4)) nearest = { index, distance };
  }
  return nearest;
}
export function plotAction(plot: Plot | null, now: number) {
  if (!plot) return "plant";
  return now >= plot.readyAt ? "harvest" : "grow";
}
