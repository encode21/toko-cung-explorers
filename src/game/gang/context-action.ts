import type { ContextAction } from "@/game/interactions/context-action";
import { useGame } from "@/state/game-store";
import { useWarung } from "@/game/warung/store";
import { gangWarungEntrance, startWarungEntry } from "@/game/warung/entrance";
import { useUsaha } from "@/game/usaha/store";
import { gangText, gangName, houseFront, gangHalte, ownPorchWarung } from "./model";
import { useBusRide } from "@/game/world/bus-ride";
import { useGang, enterGang, leaveGang, openHomeShop } from "./store";
import { openBusMenu } from "@/game/world/halte-actions";
import { openNpcGiverDialogue } from "@/game/daily/quest-giver-dialogue";
import { KADES_LOCAL } from "@/game/npc/quest-marker";
import { kebunActions } from "@/game/kebun/context-action";

export function gangContextActions(): ContextAction[] {
  const s = useGang.getState(),
    d = s.data;
  if (!d || useWarung.getState().inside || useUsaha.getState().inside) return [];
  const p = useGame.getState().playerPos;
  const actions: ContextAction[] = [];
  const add = (
    id: string,
    label: string,
    title: string,
    at: [number, number, number],
    execute: () => unknown,
    homeDoor?: ContextAction["homeDoor"],
  ) => {
    const distance = Math.hypot(p[0] - at[0], p[2] - at[2]);
    if (distance < 4 && Math.abs(p[1] - at[1]) < 2)
      actions.push({
        id,
        label,
        title,
        homeDoor,
        distance,
        priority: 2,
        busy: s.busy || useBusRide.getState().riding,
        error: s.error,
        execute,
      });
  };
  if (!s.inside) {
    add(
      "gang:board",
      d.text["directory"]!,
      d.text["open_now"]!,
      [d.layout.gate.x - 6.2, 0.83, d.layout.gate.z - 1.8],
      () => useGang.setState({ board: true }),
    );
    return actions;
  }
  if (s.inside === d.gang && !s.busy && !useBusRide.getState().riding) {
    actions.push(...kebunActions(d));
  }
  add("gang:bus", "Naik bus · pilih tujuan", gangName(d), gangHalte(d.layout), () =>
    openBusMenu("kampung"),
  );
  add(
    "gang:kades",
    "Bicara",
    "Pak Kades",
    [d.layout.origin[0] + KADES_LOCAL[0], 0.83, d.layout.origin[2] + KADES_LOCAL[2]],
    () => openNpcGiverDialogue("npc-pak-kades"),
  );
  const end = Math.ceil(d.houses.length / 2) * d.layout.house_spacing + 5;
  // The end gate faces a player walking +z, so its "← previous" text sits at world +x: match it.
  for (const side of ["previous", "next"] as const) {
    const target = d.neighbors[side];
    if (target)
      add(
        `gang:${side}`,
        gangText(d, `${side}_gang`, { gang: target }),
        d.text["visit"]!,
        [d.layout.origin[0] + (side === "previous" ? 4 : -4), 0.83, d.layout.origin[2] + end],
        () => enterGang(undefined, { gang: target }),
      );
  }
  const ownShop = ownPorchWarung(d);
  for (const house of d.houses) {
    const w = house.warung;
    const at = houseFront(house.number, d.layout);
    if (w && (!house.inactive || w === ownShop))
      add(
        `gang:shop:${w.id}`,
        w === ownShop
          ? "Pilih tujuan"
          : w.lot === null
            ? d.text["visit_shop"]!
            : d.text["navigate_city_shop"]!,
        w.lot === null ? w.name : `${w.name} · ${gangText(d, "city_shop", { lot: w.lot + 1 })}`,
        at,
        () =>
          w.lot === null
            ? startWarungEntry(gangWarungEntrance(w.id, house.number, d.layout))
            : leaveGang(w.lot),
        w === ownShop ? "enter" : undefined,
      );
    else if (house.mine && !w)
      add("gang:open", d.text["open_shop"]!, d.text["empty_shop"]!, at, openHomeShop);
  }
  return actions;
}
