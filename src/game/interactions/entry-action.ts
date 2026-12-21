import type { ContextAction } from "./context-action";
import { touchControlsAvailable } from "@/hooks/use-touch";

type Entry = {
  position: [number, number, number];
  label: string;
  onEnter: () => unknown;
  canEnter?: (() => boolean) | undefined;
};
const entries = new Set<Entry>();

/** Use the same mounted scene, gate and callback as the touch ring. */
export function registerEntry(entry: Entry) {
  entries.add(entry);
  return () => {
    entries.delete(entry);
  };
}

export function entryActions([x, y, z]: Entry["position"]): ContextAction[] {
  const actions: ContextAction[] = [];
  for (const {
    position: [px, py, pz],
    label,
    onEnter,
    canEnter,
  } of entries) {
    if (Math.abs(x - px) > 1.8 || Math.abs(z - pz) > 1.8 || Math.abs(y - py - 0.83) >= 1.5)
      continue;
    const distance = Math.hypot(x - px, z - pz);
    if (distance > 1.8 || touchControlsAvailable() || (canEnter && !canEnter())) continue;
    actions.push({
      id: `entry:${px}:${py}:${pz}`,
      label: "Buka pintu",
      title: label,
      priority: -0.5,
      distance,
      busy: false,
      execute: onEnter,
    });
  }
  return actions;
}
