import type { ContextAction } from "@/game/interactions/context-action";
import { useBromoTrip } from "@/game/bromo/trip";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { mobilityNow } from "@/game/mobility/store";
import { useGame } from "@/state/game-store";
import { eventAt, sites, type RoadEvent } from "./events";
import {
  MENU,
  nearestStall,
  nearestWorkshop,
  parcelTargets,
  type Dish,
  type RoadStall,
} from "./places";
import { eventKey, deliverParcel, helpPatch, takeParcel, useRoadside } from "./store";
import { askMechanic } from "./mechanic-talk";
import { tyrePlace } from "./tyre-work";

const wheels = VEHICLE_DEFINITIONS.motorcycle.wheels;
const REAR = wheels.findIndex(([, , z]) => z === Math.min(...wheels.map((w) => w[2])));
/** The rider of a broken-down bike stands on the verge beside it. */
export function strandedAt({ site }: RoadEvent) {
  const d = site.side * 5.6;
  return {
    x: site.p[0] + d * Math.cos(site.yaw),
    y: site.p[1],
    z: site.p[2] - d * Math.sin(site.yaw),
  };
}
/** The broken-down motorcycle, as RoadLife draws it. */
export function strandedBike({ site }: RoadEvent) {
  const d = site.side * 3.1;
  return {
    x: site.p[0] + d * Math.cos(site.yaw),
    y: site.p[1],
    z: site.p[2] - d * Math.sin(site.yaw),
    yaw: site.yaw + (site.side > 0 ? 0 : Math.PI),
    speed: 0,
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
    // A lower priority number wins the F key: the parcel in hand, then the menu, then a new parcel.
    stall.dishes.forEach((dish, i) => {
      const [a, , c] = i ? stall.table : stall.counter;
      const distance = Math.hypot(a - x, c - z);
      if (distance > (sitting ? 6 : 3.4)) return;
      actions.push({
        id: `jalan:${dish}`,
        label: MENU[dish].label,
        title: stall.title,
        priority: 1,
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
        priority: 0,
        distance: 0,
        busy,
        execute: () => void deliverParcel(stall),
      });
    else if (!parcel && !sitting && parcelTargets(stall).length)
      actions.push({
        id: "jalan:titipan",
        label: "Bawa titipan warga",
        title: stall.title,
        priority: 2,
        distance: near.distance,
        busy,
        execute: () => void takeParcel(stall),
      });
  }
  if (sitting) return actions;
  const shop = nearestWorkshop(x, z);
  if (shop && shop.distance < 3.4)
    actions.push({
      id: "jalan:ngobrol",
      label: "Ngobrol",
      title: "Bang Jali",
      priority: 1,
      distance: shop.distance,
      busy: false,
      execute: () => askMechanic(shop.item.id),
    });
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
        execute: () =>
          helpPatch(event, (from) => tyrePlace("motorcycle", strandedBike(event), REAR, from)),
      });
  }
  return actions;
}
