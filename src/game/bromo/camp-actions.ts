import type { ContextAction } from "../interactions/context-action";
import { mobilityCommand, useMobility } from "../mobility/store";
import { useGame } from "@/state/game-store";
import { CAMP_SLOTS, campSeat } from "./camping";
import { useBromoTrip } from "./trip";

export function campActions(): ContextAction[] {
  const { camping, busy } = useMobility.getState();
  if (!camping?.list.length || useBromoTrip.getState().campDraft || useBromoTrip.getState().horse)
    return [];
  const [x, y, z] = useGame.getState().playerPos;
  const actions: ContextAction[] = [];
  for (const camp of camping.list) {
    if (camp.closingAt || Math.hypot(x - camp.x, z - camp.z) > 8) continue;
    for (const slot of CAMP_SLOTS) {
      const seat = campSeat(camp, slot);
      const [a, h, b] = seat.position;
      const distance = Math.hypot(a - x, b - z);
      if (distance > seat.radius || Math.abs(y - h - 0.83) > 1.6 || camp.occupied.includes(slot))
        continue;
      actions.push({
        id: seat.id,
        title: seat.label,
        priority: 2,
        distance,
        busy,
        label: slot === "bed" ? "Rebahan di tenda" : "Duduk dekat api",
        execute: async () => {
          await mobilityCommand("camp", { camp: { op: "use", id: camp.id, slot } });
          if (
            useMobility.getState().camping?.list.some((c) => c.id === camp.id && c.using === slot)
          )
            useGame.getState().setSitting(true, seat.id);
        },
      });
    }
  }
  return actions;
}
