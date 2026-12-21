import { useEffect, useState } from "react";

/**
 * True bila perangkat menyediakan input sentuh sebagai pointer utama/tersedia.
 * Tidak memakai lebar layar saja — prefer pointer type + maxTouchPoints.
 */
export function touchControlsAvailable() {
  return (
    typeof window !== "undefined" &&
    (navigator.maxTouchPoints > 0 || "ontouchstart" in window) &&
    (window.matchMedia("(any-pointer: coarse)").matches ||
      window.matchMedia("(hover: none)").matches)
  );
}

export function useTouchControls() {
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    const check = () => setTouch(touchControlsAvailable());
    check();
    const coarseMq = window.matchMedia("(any-pointer: coarse)");
    const hoverMq = window.matchMedia("(hover: none)");
    coarseMq.addEventListener("change", check);
    hoverMq.addEventListener("change", check);
    window.addEventListener("resize", check);
    return () => {
      coarseMq.removeEventListener("change", check);
      hoverMq.removeEventListener("change", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  return touch;
}
