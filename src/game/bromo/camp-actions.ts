import type { ContextAction } from "../interactions/context-action";
import { isMeal } from "../avatar/meal";
import { peekLocalSocialAnim } from "../social/social-actions";
import { consumeMeal } from "./actions";
import { connectionId } from "@/net/channel-store";
import { mobilityCommand, mobilityNow, useMobility } from "../mobility/store";
import { useGame } from "@/state/game-store";
import { CAMP_SLOTS, GRILL, campPoint, campSeat, grillStep, type PlayerCamp } from "./camping";
import { serveMeal, useBromoTrip } from "./trip";

function grillAction(camp: PlayerCamp, distance: number, busy: boolean): ContextAction | null {
  const step = grillStep(camp.grill ?? null, connectionId, mobilityNow());
  const dish = useBromoTrip.getState().portions[0];
  if ((!step || step === "start") && dish?.meal === "EatSatay") {
    return {
      id: `camp-grill:${camp.id}:eat`,
      label: "Makan sate",
      title: dish.left + " tusuk",
      priority: 2,
      distance,
      busy: isMeal(peekLocalSocialAnim()),
      execute: consumeMeal,
    };
  }
  if (!step) return null;
  const labels = {
    start: "Panggang sate",
    cooking: "Memanggang…",
    flip: "Balik sate",
    serve: "Angkat sate",
    burnt: "Buang sate gosong",
  };
  return {
    id: `camp-grill:${camp.id}:${step}`,
    title: "Panggangan",
    label: labels[step],
    priority: step === "start" ? 2 : 1,
    distance,
    busy: busy || step === "cooking",
    execute: async () => {
      if (step === "cooking") return;
      await mobilityCommand("camp", { camp: { op: "grill", id: camp.id, step } });
      const state = useMobility.getState();
      const updated = state.camping?.list.find((c) => c.id === camp.id);
      if (state.error || !updated || (step === "serve" && updated.grill !== null)) return;
      if (step === "serve") serveMeal("EatSatay", 4);
      const messages = {
        start: "Balik sate saat sudah kecokelatan.",
        flip: "Tunggu sisi satunya matang.",
        serve: "Sate matang! Pilih Makan sate untuk menikmati 4 tusuk.",
        burnt: "Gosong! Yuk, panggang lagi.",
      };
      useGame.getState().setToast(messages[step]);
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
    if (distanceToGrill <= 1.65 && Math.abs(y - gy - 0.83) < 1.6) {
      const action = grillAction(camp, distanceToGrill, busy);
      if (action) actions.push(action);
    }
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
