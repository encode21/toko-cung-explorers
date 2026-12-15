import { create } from "zustand";
import { MONAS } from "@/game/world/expansion-plan";
import { useGame } from "@/state/game-store";

export const MONAS_LEVELS = [
  { name: "Keluar ke Medan Merdeka", y: 0, z: 34.5, hint: "Kembali ke Jakarta" },
  { name: "Museum Sejarah Nasional", y: 4, z: 6.5, hint: "Galeri dan Ruang Kemerdekaan" },
  { name: "Pelataran Cawan", y: 17, z: 6.5, hint: "17 m · Taman Medan Merdeka" },
  { name: "Pelataran Puncak", y: 115, z: 6.5, hint: "115 m · Panorama Jakarta" },
] as const;
export const useLift = create(() => ({ level: -1 }));
export function monasStop([x, y, z]: readonly [number, number, number]) {
  return MONAS_LEVELS.findIndex(
    (f) => Math.abs(y - 0.83 - f.y) < 1.4 && Math.hypot(x - MONAS.x, z - MONAS.z - f.z) <= 3,
  );
}
export function visitMonas(level: number) {
  const stop = MONAS_LEVELS[level];
  const game = useGame.getState();
  const from = monasStop(game.playerPos);
  useLift.setState({ level: -1 });
  if (!stop || from < 0 || (from === 0 && level !== 1) || game.pendingTeleport) return;
  game.requestTeleport([MONAS.x, stop.y + 0.83, MONAS.z + stop.z]);
  game.setWaypoint(null);
  if (level > 0) game.setToast(stop.name + " · " + stop.hint);
}
