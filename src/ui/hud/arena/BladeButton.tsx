import { useBlade } from "@/game/arena/blade";
import { GameButton } from "@/ui/game-ui/GamePanel";

/** Puts the Kaldera sword on the avatar's back in World, or takes it off. */
export function BladeButton({ className }: { className?: string }) {
  const { worn, toggle } = useBlade();
  return (
    <GameButton {...(className && { className })} onClick={toggle}>
      {worn ? "Lepas pedang" : "Pasang pedang"}
    </GameButton>
  );
}
