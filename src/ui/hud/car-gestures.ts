import { useEffect, useMemo, type PointerEvent } from "react";
import { LOCK_DEGREES, useCarControls } from "../../game/vehicles/car-controls.ts";
import { useGameSettings } from "../../state/game-settings.ts";

export { LOCK_DEGREES };

/** A thumb starting on the rim rotates it. Near the hub a sideways drag
 * steers without needing a precise circular gesture on a small screen. */
function wheelDrag(rect: DOMRect, x: number, y: number) {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const rim = Math.hypot(x - cx, y - cy) > rect.width * 0.28;
  const gain = useGameSettings.getState().joystickSensitivity;
  let angle = Math.atan2(y - cy, x - cx);
  let turn = 0;
  return (px: number, py: number) => {
    if (!rim) return ((px - x) * gain) / (rect.width * 0.42);
    if (Math.hypot(px - cx, py - cy) < rect.width * 0.12) return turn;
    const next = Math.atan2(py - cy, px - cx);
    const delta = Math.atan2(Math.sin(next - angle), Math.cos(next - angle));
    angle = next;
    turn = Math.max(-1, Math.min(1, turn + (delta * gain * 180) / (Math.PI * LOCK_DEGREES)));
    return turn;
  };
}

/** Both the shared native touch surface and desktop pointer capture use
 * these bindings. Releasing one pedal must not cancel another finger. */
export function createCarGestures() {
  let wheel: { id: number; drag: ReturnType<typeof wheelDrag> } | null = null;
  let gas: number | null = null;
  let brake: number | null = null;
  return {
    start(button: HTMLButtonElement, id: number, x: number, y: number) {
      const controls = useCarControls.getState();
      switch (button.dataset["vehicleDriveAction"]) {
        case "steering":
          if (!wheel) wheel = { id, drag: wheelDrag(button.getBoundingClientRect(), x, y) };
          break;
        case "gas":
          if (gas === null) {
            gas = id;
            controls.setGas(true);
          }
          break;
        case "brake":
          if (brake === null) {
            brake = id;
            controls.setBrake(true);
          }
          break;
        default:
          return false;
      }
      return true;
    },
    move(id: number, x: number, y: number) {
      if (wheel?.id === id) useCarControls.getState().setSteer(wheel.drag(x, y));
    },
    end(id: number) {
      const controls = useCarControls.getState();
      if (id === wheel?.id) {
        wheel = null;
        controls.setSteer(0);
      }
      if (id === gas) {
        gas = null;
        controls.setGas(false);
      }
      if (id === brake) {
        brake = null;
        controls.setBrake(false);
      }
    },
    reset() {
      wheel = gas = brake = null;
      useCarControls.getState().release();
    },
  };
}

/** Touch devices route through MobileControls. Capture mouse/pen drags on
 * the physical control so moving beyond the rim cannot leave it stuck. */
export function useCarPointers(enabled: boolean) {
  const inputs = useMemo(createCarGestures, []);
  useEffect(() => {
    if (!enabled) return;
    window.addEventListener("blur", inputs.reset);
    document.addEventListener("visibilitychange", inputs.reset);
    return () => {
      window.removeEventListener("blur", inputs.reset);
      document.removeEventListener("visibilitychange", inputs.reset);
      inputs.reset();
    };
  }, [enabled, inputs]);
  if (!enabled) return;
  const release = (e: PointerEvent) => inputs.end(e.pointerId);
  return {
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      const button = (e.target as Element).closest("button");
      if (!button || button.disabled || e.button !== 0) return;
      e.preventDefault();
      if (inputs.start(button, e.pointerId, e.clientX, e.clientY)) {
        button.setPointerCapture(e.pointerId);
      }
    },
    onPointerMove(e: PointerEvent) {
      inputs.move(e.pointerId, e.clientX, e.clientY);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
  };
}
