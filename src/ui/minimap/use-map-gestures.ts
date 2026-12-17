import {
  useEffect,
  useCallback,
  useRef,
  type PointerEvent,
  type MouseEvent,
  type RefObject,
} from "react";
import { PLAY_AREAS } from "@/game/world/expansion-plan";
import type { MapView } from "./map-layout";

const city = {
  minX: Math.min(...PLAY_AREAS.map((r) => r.minX)),
  maxX: Math.max(...PLAY_AREAS.map((r) => r.maxX)),
  minZ: Math.min(...PLAY_AREAS.map((r) => r.minZ)),
  maxZ: Math.max(...PLAY_AREAS.map((r) => r.maxZ)),
};
const club = { minX: -16, maxX: 16, minZ: -18, maxZ: 20 };
export const CLUB_MAP_RANGE = 44;
export const MIN_RANGE = 84;
export const MAX_RANGE = city.maxZ - city.minZ + 80;
type Point = { x: number; y: number };
type Camera = Pick<MapView, "x" | "z" | "range">;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

function measure(points: Map<number, Point>) {
  const [a, b] = [...points.values()];
  if (!b) return { ...a!, span: 0 };
  return { x: (a!.x + b.x) / 2, y: (a!.y + b.y) / 2, span: Math.hypot(a!.x - b.x, a!.y - b.y) };
}

// Move the world point under the old midpoint to the new one, including during a pinch.
function move(
  view: Camera,
  from: Point,
  to: Point,
  range: number,
  edge: number,
  bounds: typeof city,
): Camera {
  const next = bounds === club ? CLUB_MAP_RANGE : clamp(range, MIN_RANGE, MAX_RANGE);
  return {
    x: clamp(view.x + (from.x * view.range - to.x * next) / edge, bounds.minX, bounds.maxX),
    z: clamp(view.z + (from.y * view.range - to.y * next) / edge, bounds.minZ, bounds.maxZ),
    range: next,
  };
}

export function useMapGestures(
  stage: RefObject<HTMLDivElement | null>,
  view: MapView,
  underground: boolean,
  change: (v: Camera) => void,
) {
  const camera = useRef<Camera>(view);
  const points = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const frame = useRef(0);
  const goal = useRef<Camera | null>(null);
  const edge = Math.min(view.width, view.height);
  const bounds = underground ? club : city;
  const stop = useCallback(() => {
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = 0;
    goal.current = null;
  }, []);
  const commit = useCallback(
    (next: Camera) => {
      camera.current = next;
      change(next);
    },
    [change],
  );
  const zoom = useCallback(
    (factor: number, pivot = { x: 0, y: 0 }) => {
      if (underground || points.current.size) return;
      const start = goal.current ?? camera.current;
      goal.current = move(start, pivot, pivot, start.range * factor, edge, bounds);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        commit(goal.current);
        stop();
        return;
      }
      if (frame.current) return;
      let last = performance.now();
      const tick = (now: number) => {
        const target = goal.current!;
        const current = camera.current;
        const t = 1 - Math.exp(-Math.max(1, now - last) / 64);
        last = now;
        if (
          Math.max(
            Math.abs(target.range - current.range),
            Math.abs(target.x - current.x),
            Math.abs(target.z - current.z),
          ) <
          current.range * 0.0002
        ) {
          commit(target);
          stop();
          return;
        }
        commit({
          x: current.x + (target.x - current.x) * t,
          z: current.z + (target.z - current.z) * t,
          range: current.range + (target.range - current.range) * t,
        });
        frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    },
    [underground, edge, bounds, commit, stop],
  );
  useEffect(() => {
    const activePoints = points.current;
    const node = stage.current;
    if (!node) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = node.getBoundingClientRect();
      const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? edge : 1);
      zoom(Math.exp(clamp(pixels * (e.ctrlKey ? 0.009 : 0.002), -0.28, 0.28)), {
        x: e.clientX - rect.left - rect.width / 2,
        y: e.clientY - rect.top - rect.height / 2,
      });
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => {
      node.removeEventListener("wheel", wheel);
      stop();
      activePoints.clear();
    };
  }, [stage, edge, zoom, stop]);

  const local = (event: PointerEvent<HTMLDivElement>) => {
    const rect = stage.current?.getBoundingClientRect();
    return {
      x: event.clientX - (rect?.left ?? 0) - view.width / 2,
      y: event.clientY - (rect?.top ?? 0) - view.height / 2,
    };
  };
  const end = (event: PointerEvent) => {
    points.current.delete(event.pointerId);
  };
  return {
    zoom,
    handlers: {
      onPointerDown(event: PointerEvent<HTMLDivElement>) {
        if (event.button !== 0 || points.current.size >= 2) return;
        const button = (event.target as Element).closest("button");
        if (button && !button.matches(".world-map-pin, .world-map-lot")) return;
        stop();
        if (!points.current.size) dragged.current = false;
        points.current.set(event.pointerId, local(event));
        if (points.current.size === 2) dragged.current = true;
        (button ?? event.currentTarget).setPointerCapture(event.pointerId);
      },
      onPointerMove(event: PointerEvent<HTMLDivElement>) {
        const previous = points.current.get(event.pointerId);
        if (!previous) return;
        const next = local(event);
        if (!dragged.current && Math.hypot(next.x - previous.x, next.y - previous.y) < 4) return;
        dragged.current = true;
        const from = measure(points.current);
        points.current.set(event.pointerId, next);
        const to = measure(points.current);
        const ratio = from.span > 8 && to.span > 8 ? from.span / to.span : 1;
        commit(move(camera.current, from, to, camera.current.range * ratio, edge, bounds));
      },
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: end,
      onClickCapture(event: MouseEvent) {
        if (
          dragged.current &&
          event.detail &&
          (event.target as Element).closest(".world-map-pin, .world-map-lot")
        ) {
          event.stopPropagation();
        }
      },
    },
  };
}
