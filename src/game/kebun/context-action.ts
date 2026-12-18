import type { ContextAction } from "@/game/interactions/context-action";
import type { GangData } from "@/game/gang/model";
import { enterHome } from "@/game/home/store";
import { useGame } from "@/state/game-store";
import { homeBay, inBay } from "@/game/garasi/home-bay";
import { useHud } from "@/state/hud-store";
import {
  BACK_DOOR_Z,
  SHOP_REACH,
  formatGrowTime,
  plotNumber,
  STALL,
  hasGarden,
  nearestPlot,
  plotAction,
  shopPosition,
  yardPosition,
} from "./model";
import { useKebun, openKebun, transactKebun, loadKebun } from "./store";

export function kebunActions(gang: GangData): ContextAction[] {
  const pos = useGame.getState().playerPos;
  const { busy, data, now, panel, equipped } = useKebun.getState();
  if (panel !== null || Math.abs(pos[1] - 0.83) >= 1.8) return [];
  const distance = ([x, , z]: typeof pos) => Math.hypot(x - pos[0], z - pos[2]);
  const shop = distance(shopPosition(gang.layout));
  const [ox, , oz] = gang.layout.origin;
  if (shop <= SHOP_REACH)
    return [
      {
        id: "kebun:shop",
        label: "Beli benih atau jual panen",
        title: "Toko Benih & Panen",
        priority: 2,
        busy: false,
        distance: shop,
        anchor: () => [ox + STALL[0] - 0.78, 2.1, oz + STALL[2]],
        execute: () => openKebun("shop"),
      },
    ];
  if (!hasGarden(gang)) return [];
  const bay = homeBay(gang);
  if (bay && inBay(bay, pos[0], pos[2], 2.25))
    return [
      {
        id: "kebun:garage",
        label: "Lihat koleksi kendaraan",
        title: "Kendaraanku",
        priority: 3,
        distance: Math.abs(pos[2] - bay.z),
        busy: false,
        execute: () => useHud.getState().setSheet("garasi"),
      },
    ];
  const bed = nearestPlot(gang, pos, data);
  const plot = bed ? (data?.plots[bed.index] ?? null) : null;
  const doorDistance = distance(yardPosition(gang, 0, BACK_DOOR_Z));
  if (
    equipped &&
    data?.seeds[equipped] &&
    doorDistance >= 1.83 &&
    (bed || distance(yardPosition(gang, 0, -21)) < 10.5)
  ) {
    const canPlant = bed && !plot;
    const name = data.catalog.find((c) => c.id === equipped)?.name;
    return [
      {
        id: "kebun:seed:" + equipped + ":" + (canPlant ? bed.index : "move"),
        label: "Tanam " + name,
        title: canPlant ? "Petak " + plotNumber(bed.index) : "Dekati petak kosong",
        priority: 2,
        distance: bed?.distance ?? 0,
        busy,
        execute: () => {
          if (!canPlant)
            return useGame
              .getState()
              .setToast("Dekati petak kosong atau tekan × untuk menyimpan benih.");
          return transactKebun({ action: "plant", plot: bed.index, crop: equipped }).then((ok) => {
            if (!ok) void loadKebun();
          });
        },
      },
    ];
  }
  if (bed) {
    const { index, distance } = bed;
    const action = plotAction(plot, now);
    const crop = data?.catalog.find((c) => c.id === plot?.crop);
    const label = { plant: "Pilih benih", grow: "Cek waktu panen", harvest: "Panen" }[action];
    const title = "Petak " + plotNumber(index) + (crop ? " · " + crop.name : "");
    return [
      {
        id: "kebun:" + action + ":" + index,
        label,
        title,
        distance,
        priority: 2,
        busy,
        execute: () => {
          if (!plot) return openKebun(index);
          if (action === "grow") {
            useGame
              .getState()
              .setToast(title + " · " + formatGrowTime((plot.readyAt - now) / 1000));
            return;
          }
          return transactKebun({ action: "harvest", plot: index }).then((ok) => {
            if (!ok) void loadKebun();
          });
        },
      },
    ];
  }
  return doorDistance < 1.83
    ? [
        {
          id: "kebun:home",
          homeDoor: "enter",
          label: "Masuk rumah",
          title: "Pintu belakang",
          priority: 2,
          busy: false,
          distance: doorDistance,
          execute: () => enterHome(),
        },
      ]
    : [];
}
