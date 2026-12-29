import { petDisplayAt } from "./layout";
import type { ContextAction } from "@/game/interactions/context-action";
import { useHome } from "@/game/home/store";
import { useGame } from "@/state/game-store";
import { petLook } from "./model";
import { petOutdoors } from "./on-foot";
import { adultPet, hasWings, mountPet, usePetRide } from "./ride";
import { closePet, feedPet, openPet, petScene, setPetOut, usePets } from "./store";

const REACH = 2.6;
function shopAction(p: readonly [number, number, number]): ContextAction | null {
  const display = petDisplayAt(p);
  if (!display) return null;
  const { view, kind, point, title, distance } = display;
  return {
    id: "pet:house:" + (kind ?? view),
    label: view === "shop" ? (kind ? "Lihat pet" : "Katalog") : "Belanja",
    title,
    distance,
    execute: () => openPet(view, kind),
    priority: 2,
    busy: false,
    ...(point ? { anchor: () => point } : {}),
  };
}

export function rideActivePet() {
  const { data, busy, panel, out } = usePets.getState();
  if (!data || busy || !adultPet(data) || usePetRide.getState().look) return;
  if (!petOutdoors()) {
    if (panel)
      usePets.setState({
        error: "Berdiri di luar ruangan di Jakarta, Kampung, atau Bromo untuk menunggangi pet.",
      });
    return;
  }
  if (!out) setPetOut(true);
  mountPet(petLook(data));
  if (panel) closePet();
  if (hasWings(data.kind))
    useGame.getState().setToast("Ketuk Terbang atau tekan Spasi untuk lepas landas.");
}

export function petContextActions(): ContextAction[] {
  const { data, panel, busy, out } = usePets.getState();
  const { position, mountPoint } = petScene;
  const p = useGame.getState().playerPos;
  if (panel) return [];
  const door = shopAction(p);
  if (door) return [door];
  if (!data || !position || Math.abs(p[1] - 0.83 - position[1]) > 1.5) return [];
  const distance = Math.hypot(p[0] - position[0], p[2] - position[2]);
  // Allow boarding by the red dragon's moving head without extending care or feeding range.
  const mountDistance = mountPoint
    ? Math.min(distance, Math.hypot(p[0] - mountPoint.x, p[2] - mountPoint.z))
    : distance;
  // A follower is almost always nearby. Give vehicles and local interactions first use of F.
  const actions: ContextAction[] = [];
  if (mountDistance <= REACH && out && adultPet(data) && petOutdoors())
    actions.push({
      id: "pet:mount",
      label: "Tunggangi",
      title: data.name,
      priority: 8,
      distance: mountDistance,
      busy,
      execute: rideActivePet,
    });
  if (distance > REACH) return actions;

  const anchor = () => {
    const at = petScene.position;
    return at && ([at[0], at[1] + 0.85, at[2]] as const);
  };
  if (!data.adopted)
    return data.fedToday
      ? []
      : [
          {
            id: "pet:feed",
            label: "Kasih makan",
            title: "Kucing oranye",
            priority: 3,
            distance,
            busy,
            anchor,
            execute: () => void feedPet(),
          },
        ];
  // Keep tricks reachable after daily care without taking over the F shortcut.
  const done =
    !useHome.getState().inside &&
    data.fedToday &&
    data.strokedToday &&
    data.playedToday &&
    data.restedToday &&
    data.bathedToday;
  return [
    ...actions,
    {
      id: "pet:care",
      label: data.egg ? "Tetaskan" : done ? "Trik" : "Rawat",
      title: data.name,
      priority: 9,
      distance,
      busy: false,
      shortcut: false,
      anchor,
      execute: () => openPet(data.egg ? "collection" : done ? "tricks" : "care"),
    },
  ];
}
