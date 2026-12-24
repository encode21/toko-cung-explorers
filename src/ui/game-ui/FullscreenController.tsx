import { useEffect, useState } from "react";
import { fullscreenLandscape } from "@/lib/landscape";
import { GameButton } from "./GamePanel";

/** Fullscreen and orientation lock are optional, and only requested from a click. */
export function FullscreenController() {
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const update = () => setActive(!!document.fullscreenElement);
    update();
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  const toggle = async () => {
    setMessage("");
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      const root = document.querySelector<HTMLElement>(".world-viewport");
      if (!root?.requestFullscreen) {
        setMessage("Layar penuh tidak tersedia di browser ini. Kamu tetap bisa bermain landscape.");
        return;
      }
      await fullscreenLandscape(root);
    } catch {
      setMessage("Layar penuh tidak tersedia. Putar perangkat ke landscape untuk bermain.");
    }
  };
  return (
    <div className="game-fullscreen-control">
      <GameButton onClick={() => void toggle()}>
        {active ? "Keluar layar penuh" : "Layar penuh"}
      </GameButton>
      {message ? (
        <p role="status" className="game-fullscreen-status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
