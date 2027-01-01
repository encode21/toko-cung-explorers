import { useState } from "react";
import { useFrame } from "@react-three/fiber";

/** Parts to draw so far: one more each frame while a scene arrives mid-drive, else all. */
export function useStages(total: number, gradual: boolean) {
  const [shown, show] = useState(gradual ? 1 : Infinity);
  useFrame(() => {
    if (shown <= total) show(shown + 1);
  });
  return shown;
}

/**
 * Streamed parts: those already drawn plus one new part each frame, in list order.
 * Urgent parts, such as the ground under the player, never wait.
 */
export function usePaced<Item>(
  items: readonly Item[],
  key: (item: Item) => string,
  urgent: (item: Item) => boolean,
  gradual = false,
) {
  const [shown, show] = useState(() => new Set((gradual ? items.slice(0, 1) : items).map(key)));
  const visible = items.filter((item) => shown.has(key(item)) || (!gradual && urgent(item)));
  useFrame(() => {
    if (visible.length === items.length) return;
    const next = items.find((item) => !visible.includes(item))!;
    show(new Set([...visible, next].map(key)));
  });
  return visible;
}
