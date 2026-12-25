import { useState } from "react";
import { TURNED_FRAME } from "@/lib/landscape";
import "./turned-world.css";

/**
 * The world in a landscape-sized frame, turned a quarter while the phone is upright. A frame rather
 * than a rotated element: media queries, vw/vh and touch coordinates inside it are all landscape.
 */
export function TurnedWorld() {
  const [src] = useState(() => window.location.pathname + window.location.search);
  return (
    <main className="turned-world">
      <iframe
        name={TURNED_FRAME}
        title="Toko Cung World"
        src={src}
        allow="autoplay; fullscreen; clipboard-write; web-share"
      />
    </main>
  );
}
