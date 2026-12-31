import type { WorldChannel } from "@/services/world/contracts";

/** Everyone gathers in the busiest channel that still has room; ties go to the first. */
export function busiestChannel(channels: WorldChannel[]) {
  return channels
    .filter((c) => c.occupied < c.capacity)
    .reduce<WorldChannel | null>(
      (best, c) => (best && best.occupied >= c.occupied ? best : c),
      null,
    );
}
