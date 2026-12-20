import { useEffect, useRef, type HTMLAttributes } from "react";

// Let the browser handle touch panning, momentum and tap cancellation. Only
// emulate grab-to-scroll for a mouse, and keep keyboard activation intact.
export function useHorizontalRail<T extends HTMLElement>(
  selection: string | undefined,
  onBounds?: (element: T) => void,
) {
  const ref = useRef<T>(null);
  const drag = useRef<{ id: number; x: number; left: number } | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    const rail = ref.current;
    if (!rail) return;
    // Keep the current choice in view on entry, selection and resizing.
    // Ordinary scrolling only updates the arrows and never moves the choice.
    const observer = new ResizeObserver(() => {
      rail.querySelector('[aria-pressed="true"]')?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
      });
      onBounds?.(rail);
    });
    observer.observe(rail);
    if (rail.firstElementChild) observer.observe(rail.firstElementChild);
    return () => observer.disconnect();
  }, [selection, onBounds]);

  const events: HTMLAttributes<T> = {
    onScroll: (event) => onBounds?.(event.currentTarget),
    onDragStart: (event) => event.preventDefault(),
    onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0) return;
      moved.current = false;
      drag.current =
        event.pointerType === "mouse"
          ? { id: event.pointerId, x: event.clientX, left: event.currentTarget.scrollLeft }
          : null;
    },
    onPointerMove(event) {
      const start = drag.current;
      if (!start || start.id !== event.pointerId || !(event.buttons & 1)) return;
      const rail = event.currentTarget;
      const distance = start.x - event.clientX;
      if (!moved.current) {
        if (Math.abs(distance) < 6 || rail.scrollWidth <= rail.clientWidth) return;
        moved.current = true;
        rail.setPointerCapture(event.pointerId);
      }
      rail.scrollLeft = start.left + distance;
    },
    onPointerUp() {
      drag.current = null;
    },
    onPointerCancel() {
      drag.current = null;
    },
    onClickCapture(event) {
      if (moved.current && event.detail > 0) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    onWheel(event) {
      if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY))
        return;
      const rail = event.currentTarget;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rail.clientWidth : 1;
      rail.scrollLeft += event.deltaY * unit;
    },
  };
  return { ref, ...events };
}
