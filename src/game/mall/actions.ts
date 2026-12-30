import type { ContextAction } from "../interactions/context-action";
import { HAIR_STYLES } from "@/identity/avatar";
import { equipExplorer, normalizeExplorer } from "@/identity/explorer";
import { useProfile } from "@/identity/profile-store";
import { CROWN_HATS, WARDROBE } from "@/identity/wardrobe";
import { useWardrobe } from "@/identity/wardrobe-store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { BARISTA, inMall, mallPoint, nearestDisplay } from "./layout";

export function finishFitting() {
  if (!useHud.getState().mallFitting) return;
  useHud.setState({ mallFitting: false });
  useProfile.getState().endAppearanceEdit();
}

function tryDisplay(id: string) {
  const { profile, beginAppearanceEdit, updateAppearance } = useProfile.getState();
  if (!profile) return useGame.getState().setToast("Tunggu sebentar, profil sedang dimuat.");
  if (!useHud.getState().mallFitting) {
    beginAppearanceEdit();
    useHud.setState({ mallFitting: true });
    void useWardrobe.getState().load();
  }
  const outfit = normalizeExplorer(useProfile.getState().appearanceDraft?.explorer);
  const hair = HAIR_STYLES.find((h) => "hair:" + h.id === id);
  const item = WARDROBE.find((w) => w.id === id);
  if (hair) {
    updateAppearance("hair", hair.id);
    if (CROWN_HATS.includes(outfit.headwear))
      updateAppearance("explorer", equipExplorer(outfit, "headwear", "none"));
  } else if (item && item.slot !== "set" && item.slot !== "hair" && item.slot !== "expression") {
    updateAppearance("explorer", equipExplorer(outfit, item.slot, id));
  }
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
  const label =
    WARDROBE.find((w) => w.id === d.id)?.label ??
    "Rambut " + HAIR_STYLES.find((h) => "hair:" + h.id === d.id)?.label;
  return [
    {
      id: "mall:try:" + d.id,
      label: "Coba",
      title: label,
      priority: 1,
      distance: d.distance,
      busy: useProfile.getState().saving,
      anchor: () => mallPoint(d.x, d.y + d.stand + (d.stand < 0.3 ? 2.02 : 1.21), d.z),
      execute: () => tryDisplay(d.id),
    },
  ];
}
