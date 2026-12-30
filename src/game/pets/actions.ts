import { petDisplayAt } from "./layout";
import type { ContextAction } from "@/game/interactions/context-action";
import { useHome } from "@/game/home/store";
import { useGame } from "@/state/game-store";
import { CAT_WORLD_SCALE, isCat } from "./catCoats";
import { largeAdult, petLook, stageFor } from "./model";
import { trickFrame, trickHold } from "./tricks";
import { petOutdoors } from "./on-foot";
import { petTravelMode, petTravelLabel, mountPet, usePetRide } from "./ride";
import { closePet, feedPet, openPet, petScene, setPetOut, usePets } from "./store";

const REACH = 2.6;
// Top of Kirana's horns in the world at each age, with clearance for the hand.
const kiranaMarker = [0.37, 1.11, 1.56, 2.19] as const;
// Both hatchlings share the same height until the four-legged stage.
const dragonMarker = [0.38, 1.17, 1.52] as const;
// Ear tips in metres before the world reduction, independent of the waving tail.
const catEarHeight = [0.31, 0.78, 0.91, 1] as const;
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
  if (!data || busy || usePetRide.getState().look) return;
  const mode = petTravelMode(data);
  if (!mode) return;
  if (!petOutdoors()) {
    if (panel)
      usePets.setState({
        error:
          mode === "carry"
            ? "Berdiri di luar ruangan di Jakarta, Kampung, atau Bromo agar bisa digendong Gorila."
            : "Berdiri di luar ruangan di Jakarta, Kampung, atau Bromo untuk menunggangi pet.",
      });
    return;
  }
  if (!out) setPetOut(true);
  mountPet(petLook(data));
  if (panel) closePet();
  if (mode === "air")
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
  const label = petTravelLabel(data);
  if (mountDistance <= REACH && out && label && petOutdoors())
    actions.push({
      id: "pet:mount",
      label,
      title: data.name,
      priority: 8,
      distance: mountDistance,
      busy,
      execute: rideActivePet,
    });
  if (distance > REACH) return actions;

  // The stray uses the adult Oyen model until adopted.
  const stage = data.adopted ? stageFor(data.bond) : 3;
  let markerHeight = 0.85;
  if (!data.adopted || (isCat(data.kind) && !data.egg))
    markerHeight = catEarHeight[stage] * CAT_WORLD_SCALE + 0.055;
  else if (!data.egg) {
    // Above the tallest horns the touch target would leave the phone's safe area.
    if (largeAdult(data.kind, stage)) markerHeight = 2.76;
    else if (data.kind === "kirana") markerHeight = kiranaMarker[stage];
    else if (stage !== 3 && (data.kind === "naga" || data.kind === "celestial"))
      markerHeight = data.kind === "celestial" && stage === 2 ? 2.05 : dragonMarker[stage];
  }
  const anchor = () => {
    const at = petScene.position;
    if (!at) return null;
    // Follow Nila's takeoff and landing without moving the interaction point on the ground.
    let height = markerHeight;
    if (data.kind === "nila" && !data.egg) {
      const { trick } = usePets.getState();
      const frame = trick?.kind === "nila" && trickFrame(trick, performance.now());
      if (frame && (frame.id === "hover" || frame.id === "glide" || frame.id === "jump"))
        height += 0.28 * catEarHeight[stage] * CAT_WORLD_SCALE * trickHold(frame.progress);
    }
    return [at[0], at[1] + height, at[2]] as const;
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
