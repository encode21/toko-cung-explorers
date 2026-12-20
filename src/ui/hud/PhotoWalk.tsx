import { useEffect, useRef, type PointerEvent } from "react";
import { Footprints } from "lucide-react";
import { usePhotoWalk } from "@/game/photo/photo-store";

const rest = { x: 0, y: 0 };

export function PhotoWalk() {
  const stick = usePhotoWalk();
  const finger = useRef<number | null>(null);
  useEffect(() => {
    const held = new Set<string>();
    const clear = () => {
      held.clear();
      finger.current = null;
      usePhotoWalk.setState(rest);
    };
    const key = (event: KeyboardEvent) => {
      if (!["KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)) return;
      if (event.type === "keyup") held.delete(event.code);
      else if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey)
        held.add(event.code);
      if (finger.current === null)
        usePhotoWalk.setState({
          x: Number(held.has("KeyD")) - Number(held.has("KeyA")),
          y: Number(held.has("KeyS")) - Number(held.has("KeyW")),
        });
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", clear);
    return () => {
      clear();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", clear);
    };
  }, []);
  function steer(event: PointerEvent<HTMLButtonElement>) {
    if (finger.current !== event.pointerId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    const distance = Math.hypot(x, y);
    const radius = Math.max(distance, rect.width * 0.32);
    usePhotoWalk.setState(distance < 4 ? rest : { x: x / radius, y: y / radius });
  }
  return (
    <button
      type="button"
      className="photo-walk"
      aria-label="Berjalan sambil memotret atau merekam"
      aria-keyshortcuts="W A S D"
      onPointerDown={(e) => {
        if (finger.current !== null || e.button !== 0) return;
        finger.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        steer(e);
      }}
      onPointerMove={steer}
      onLostPointerCapture={(e) => {
        if (finger.current !== e.pointerId) return;
        finger.current = null;
        usePhotoWalk.setState(rest);
      }}
    >
      <span style={{ transform: `translate(${stick.x * 60}%, ${stick.y * 60}%)` }}>
        <Footprints size={18} aria-hidden />
      </span>
    </button>
  );
}
