import type { ContextAction } from "@/game/interactions/context-action";
import { useHome } from "@/game/home/store";
import { useGame } from "@/state/game-store";
import { feedPet, openPet, petScene, usePets } from "./store";

const REACH = 2.6;

export function petContextActions(): ContextAction[] {
  const { data, panel, busy } = usePets.getState();
  const cat = petScene.position;
  if (!data || !cat || panel) return [];
  const p = useGame.getState().playerPos;
  const distance = Math.hypot(p[0] - cat[0], p[2] - cat[2]);
  if (distance > REACH || Math.abs(p[1] - 0.83 - cat[1]) > 1.5) return [];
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
  // Out walking the cat is always near: only offer care that is still due, and never on the F key.
  if (!useHome.getState().inside && data.fedToday && data.strokedToday) return [];
  return [
    {
      id: "pet:care",
      label: data.fedToday && data.strokedToday ? "Main" : "Rawat",
      title: data.name,
      priority: 9,
      distance,
      busy: false,
      shortcut: false,
      anchor,
      execute: openPet,
    },
  ];
}
