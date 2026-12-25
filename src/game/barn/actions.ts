import type { ContextAction } from "@/game/interactions/context-action";
import { useGame } from "@/state/game-store";
import { BARN_DOOR, lockedMessage, missing } from "./model";
import { openBarn, takePart, useBarn } from "./store";

/** The server allows 5 m from a part and 12 m from the middle of the warehouse. */
const REACH = 2.8;

export function barnContextActions(): ContextAction[] {
  const { data, busy } = useBarn.getState();
  if (!data || data.opened) return [];
  const [x, y, z] = useGame.getState().playerPos;
  const away = (p: readonly number[]) =>
    Math.abs(y - 0.83 - p[1]!) < 6 ? Math.hypot(x - p[0]!, z - p[2]!) : Infinity;
  const left = missing(data);
  for (const part of left) {
    const distance = away(part.at!);
    if (distance <= REACH)
      return [
        {
          id: `barn:take:${part.id}`,
          label: "Ambil",
          title: part.name,
          priority: 1,
          distance,
          busy,
          execute: () => void takePart(part.id),
        },
      ];
  }
  const distance = away(BARN_DOOR);
  if (distance > REACH) return [];
  return [
    {
      id: "barn:door",
      label: left.length ? "Intip" : "Buka pintu",
      title: "Gudang tua",
      priority: 2,
      distance,
      busy,
      execute: () =>
        left.length ? useGame.getState().setToast(lockedMessage(data)) : void openBarn(),
    },
  ];
}
