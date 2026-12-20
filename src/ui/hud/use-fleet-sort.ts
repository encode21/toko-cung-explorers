import { useEffect, useRef, useState, type ButtonHTMLAttributes } from "react";

type Drag = {
  pointer: number;
  from: number;
  to: number;
  startY: number;
  y: number;
  scrollTop: number;
  pitch: number;
  direct: boolean;
  active: boolean;
  timer?: number;
  frame?: number;
};

function stop(drag: Drag | null) {
  if (drag?.timer) window.clearTimeout(drag.timer);
  if (drag?.frame) cancelAnimationFrame(drag.frame);
}

/** Preview movement on the cards only. Rebuild the 3D row just once, on release. */
export function useFleetSort(count: number, move: (from: number, to: number) => void) {
  const list = useRef<HTMLDivElement>(null);
  const gesture = useRef<Drag | null>(null);
  const suppressTap = useRef(false);
  const [preview, setPreview] = useState<{
    from: number;
    to: number;
    pitch: number;
    offset: number;
  } | null>(null);

  useEffect(() => {
    const el = list.current;
    // Quick swipes still scroll natively. Once a held row lifts, keep touch input for the drag.
    const touch = (e: TouchEvent) => {
      if (gesture.current?.active && e.cancelable) e.preventDefault();
    };
    el?.addEventListener("touchmove", touch, { passive: false });
    return () => {
      el?.removeEventListener("touchmove", touch);
      stop(gesture.current);
    };
  }, []);

  function paint(drag: Drag) {
    const el = list.current;
    if (!el || gesture.current !== drag) return;
    const { from, pitch, y, startY } = drag;
    const offset = Math.max(
      -from * pitch,
      Math.min((count - from - 1) * pitch, y - startY + el.scrollTop - drag.scrollTop),
    );
    drag.to = from + Math.round(offset / pitch);
    setPreview({ from, to: drag.to, pitch, offset });
    if (drag.frame) cancelAnimationFrame(drag.frame);
    if (Math.abs(y - startY) < 5) return;
    const bounds = el.getBoundingClientRect();
    const direction = y < bounds.top + 30 ? -1 : y > bounds.bottom - 30 ? 1 : 0;
    if (direction) {
      drag.frame = requestAnimationFrame(() => {
        const before = el.scrollTop;
        el.scrollTop += 6 * direction;
        if (before !== el.scrollTop) paint(drag);
      });
    }
  }

  function lift(drag: Drag) {
    drag.active = true;
    suppressTap.current = true;
    paint(drag);
  }

  function finish(pointer: number, commit: boolean) {
    const drag = gesture.current;
    if (!drag || drag.pointer !== pointer) return;
    stop(drag);
    gesture.current = null;
    setPreview(null);
    if (commit && drag.active && drag.to !== drag.from) move(drag.from, drag.to);
  }

  // Preview both the card positions and their bay numbers without moving the captured DOM node.
  function position(index: number) {
    if (!preview) return index;
    const { from, to } = preview;
    if (index === from) return to;
    if (index > from && index <= to) return index - 1;
    if (index < from && index >= to) return index + 1;
    return index;
  }

  function row(
    index: number,
    pick: () => void,
    sortable: boolean,
  ): ButtonHTMLAttributes<HTMLButtonElement> {
    const offset =
      preview &&
      (index === preview.from ? preview.offset : (position(index) - index) * preview.pitch);
    return {
      style: offset ? { transform: `translateY(${offset}px)` } : undefined,
      "aria-keyshortcuts": sortable ? "ArrowUp ArrowDown" : undefined,
      onKeyDown(e) {
        if (!sortable || gesture.current || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
        e.preventDefault();
        const to = index + (e.key === "ArrowDown" ? 1 : -1);
        if (to < 0 || to >= count) return;
        const button = e.currentTarget;
        move(index, to);
        requestAnimationFrame(() => button.scrollIntoView({ block: "nearest" }));
      },
      onClick(e) {
        if (!e.detail || !suppressTap.current) pick();
      },
      onContextMenu(e) {
        if (sortable) e.preventDefault();
      },
      onPointerDown(e) {
        if (gesture.current || !e.isPrimary || e.button !== 0) return;
        suppressTap.current = false;
        const el = list.current;
        if (!sortable || !el) return;
        const handle = !!(e.target as Element).closest(".garage-fleet-grip");
        suppressTap.current = handle;
        e.currentTarget.setPointerCapture(e.pointerId);
        const drag: Drag = {
          pointer: e.pointerId,
          from: index,
          to: index,
          startY: e.clientY,
          y: e.clientY,
          scrollTop: el.scrollTop,
          pitch: e.currentTarget.offsetHeight + parseFloat(getComputedStyle(el).rowGap),
          direct: handle || e.pointerType === "mouse",
          active: false,
        };
        gesture.current = drag;
        drag.timer = window.setTimeout(() => lift(drag), 320);
      },
      onPointerMove(e) {
        const drag = gesture.current;
        if (!drag || drag.pointer !== e.pointerId) return;
        drag.y = e.clientY;
        if (drag.active) paint(drag);
        else if (Math.abs(drag.y - drag.startY) > 5) {
          if (!drag.direct) {
            suppressTap.current = true;
            finish(e.pointerId, false);
            return;
          }
          window.clearTimeout(drag.timer);
          lift(drag);
        }
      },
      onPointerUp: (e) => finish(e.pointerId, true),
      onPointerCancel: (e) => finish(e.pointerId, false),
      onLostPointerCapture: (e) => finish(e.pointerId, false),
    };
  }
  return { list, row, preview, position };
}
