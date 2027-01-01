import type { ContextAction } from "@/game/interactions/context-action";
import { useBromoTrip } from "@/game/bromo/trip";
import { mobilityNow } from "@/game/mobility/store";
import { useGame } from "@/state/game-store";
import { eventAt, sites, type RoadEvent } from "./events";
import { MENU, nearestStall, parcelTargets, type Dish, type RoadStall } from "./places";
import { eventKey, deliverParcel, startPatch, takeParcel, useRoadside } from "./store";

/** The rider of a broken-down bike stands on the verge beside it. */
export function strandedAt({ site }: RoadEvent) {
  const d = site.side * 5.6;
  return {
    x: site.p[0] + d * Math.cos(site.yaw),
    y: site.p[1],
    z: site.p[2] - d * Math.sin(site.yaw),
  };
}
export const roadStall = (stall: RoadStall, dish: Dish) => ({
  id: `jalan-${dish}-${stall.id}`,
  title: stall.title,
  x: stall.p[0],
  z: stall.p[2],
  ...MENU[dish],
});

export function roadsideContextActions(): ContextAction[] {
  const { playerPos, sitting } = useGame.getState();
  const [x, y, z] = playerPos;
  if (z < 892) return [];
  const { busy, parcel, helped } = useRoadside.getState();
  const actions: ContextAction[] = [];
  const near = nearestStall(x, z);
  if (near && near.distance < 6 && Math.abs(y - 0.83 - near.item.p[1]) < 1.2) {
    const stall = near.item;
    const ordering = useBromoTrip.getState().ordering;
    stall.dishes.forEach((dish, i) => {
      const [a, , c] = i ? stall.table : stall.counter;
      const distance = Math.hypot(a - x, c - z);
      if (distance > (sitting ? 6 : 3.4)) return;
      actions.push({
        id: `jalan:${dish}`,
        label: MENU[dish].label,
        title: stall.title,
        priority: 2,
        distance,
        busy: ordering,
        execute: () =>
          useBromoTrip.setState({
            panel: "menu",
            stall: roadStall(stall, dish),
            talk: null,
            orderError: "",
          }),
      });
    });
    if (parcel?.to === stall.id)
      actions.push({
        id: "jalan:serahkan",
        label: "Serahkan titipan",
        title: stall.title,
        priority: 3,
        distance: 0,
        busy,
        execute: () => void deliverParcel(stall.id),
      });
    else if (!parcel && !sitting && parcelTargets(stall).length)
      actions.push({
        id: "jalan:titipan",
        label: "Bawa titipan warga",
        title: stall.title,
        priority: 1,
        distance: near.distance,
        busy,
        execute: () => void takeParcel(stall.id),
      });
  }
  if (sitting) return actions;
  const seconds = mobilityNow() / 1000;
  for (const site of sites) {
    if (Math.abs(site.p[0] - x) > 30 || Math.abs(site.p[2] - z) > 30) continue;
    const event = eventAt(site, seconds);
    if (event?.kind !== "mogok" || helped.includes(eventKey(event))) continue;
    const at = strandedAt(event);
    const distance = Math.hypot(at.x - x, at.z - z);
    if (distance < 4)
      actions.push({
        id: "jalan:tolong",
        label: "Bantu tambal ban",
        title: "Pengendara mogok",
        priority: 3,
        distance,
        busy,
        execute: () => startPatch(event),
      });
  }
  return actions;
}
