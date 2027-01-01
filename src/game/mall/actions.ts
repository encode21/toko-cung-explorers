import type { ContextAction } from "../interactions/context-action";
import { useProfile } from "@/identity/profile-store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { BARISTA, inMall, mallPoint, nearestDisplay } from "./layout";

export function finishFitting() {
  if (!useHud.getState().mallFitting) return;
  useHud.setState({ mallFitting: false });
  useProfile.getState().endAppearanceEdit();
}

export function mallActions(): ContextAction[] {
  const [x, y, z] = useGame.getState().playerPos;
  if (!inMall(x, y, z)) return [];
  const distance = Math.hypot(x - BARISTA[0], z - BARISTA[2]);
  if (y < 2.6 && distance < 2.45)
    return [
      {
        id: "mall:cafe",
        label: "Bicara",
        title: "Lia · Barista",
        priority: 1,
        distance,
        busy: false,
        anchor: () => mallPoint(-10.6, 2.45, 18.6),
        execute: () => useHud.getState().setSheet("mall-cafe"),
      },
    ];
  const d = nearestDisplay(x, y, z);
  if (!d) return [];
  return [
    {
      id: "mall:try:" + d.id,
      label: "Coba",
      title: "Toko pakaian",
      priority: 1,
      distance: d.distance,
      busy: useProfile.getState().saving,
      anchor: () => mallPoint(d.x, d.y + d.stand + (d.stand < 0.3 ? 2.02 : 1.21), d.z),
      execute: () => useHud.getState().setSheet("shop"),
    },
  ];
}
