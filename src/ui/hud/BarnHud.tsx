import { useEffect } from "react";
import { useAccount } from "@/auth/useSession";
import { closeBarnPanel, loadBarn, resetBarn, useBarn } from "@/game/barn/store";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import "./barn.css";

export function BarnHud() {
  const user = useAccount((s) => s.user?.id);
  const panel = useBarn((s) => s.panel);
  useEffect(() => {
    if (!user) return;
    void loadBarn();
    return resetBarn;
  }, [user]);
  if (!panel) return null;
  return (
    <GameModal
      title="Mobil di gudang tua"
      className="game-light barn-modal"
      onClose={closeBarnPanel}
      footer={
        <GameButton data-game-initial-focus onClick={closeBarnPanel}>
          Mantap!
        </GameButton>
      }
    >
      <div className="barn-found">
        <img
          src="/assets/vehicles/showroom/cung-eclipse-gsx.webp"
          alt=""
          width={320}
          height={168}
          decoding="async"
        />
        <strong>Mitos Eklips 1999 jadi milikmu!</strong>
        <p>
          Tujuh bagiannya terpasang dan mesinnya menyala lagi. Mobilnya sudah ada di Garasi, lengkap
          dengan plat Temuan yang tidak dijual di mana pun.
        </p>
      </div>
    </GameModal>
  );
}
