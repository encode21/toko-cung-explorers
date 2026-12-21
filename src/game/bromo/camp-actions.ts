import type { ContextAction } from "../interactions/context-action";
import { mobilityCommand, useMobility } from "../mobility/store";
import { useGame } from "@/state/game-store";
import { CAMP_SLOTS, GRILL, campPoint, campSeat, satayStage, type PlayerCamp } from "./camping";
import { useBromoTrip } from "./trip";

function grillAction(camp: PlayerCamp, distance: number): ContextAction {
  const current = useBromoTrip.getState().satay;
  const skewers = current?.camp === camp.id ? current : null;
  const stage = satayStage(skewers, Date.now());
  const labels = {
    idle: "Panggang sate",
    cooking: "Memanggang…",
    flip: "Balik sate",
    serve: "Angkat sate",
    burnt: "Buang sate gosong",
  };
  return {
    id: "camp-grill:" + camp.id,
    title: "Panggangan",
    label: labels[stage],
    priority: 2,
    distance,
    busy: stage === "cooking",
    execute: () => {
      const done = stage === "serve" || stage === "burnt";
      useBromoTrip.setState({
        satay: done ? null : { camp: camp.id, started: Date.now(), flipped: stage === "flip" },
      });
      useGame
        .getState()
        .setToast(
          stage === "serve"
            ? "Sate matang! Selamat makan."
            : stage === "burnt"
              ? "Gosong! Yuk, panggang lagi."
              : stage === "flip"
                ? "Tunggu sisi satunya matang."
                : "Balik sate saat sudah kecokelatan.",
        );
    },
  };
}

export function campActions(): ContextAction[] {
  const { camping, busy } = useMobility.getState();
  if (!camping?.list.length || useBromoTrip.getState().campDraft || useBromoTrip.getState().horse)
    return [];
  const [x, y, z] = useGame.getState().playerPos;
  const actions: ContextAction[] = [];
  for (const camp of camping.list) {
    if (camp.closingAt || Math.hypot(x - camp.x, z - camp.z) > 8) continue;
    const [gx, gy, gz] = campPoint(camp, GRILL.side, GRILL.front);
    const distanceToGrill = Math.hypot(gx - x, gz - z);
    if (distanceToGrill <= 1.65 && Math.abs(y - gy - 0.83) < 1.6)
      actions.push(grillAction(camp, distanceToGrill));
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
