import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useId, type ReactNode } from "react";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import "./purchase-confirmation.css";

type Props = {
  className: string;
  total: number;
  summary: ReactNode;
  error: string | null;
  busy: boolean;
  disabled: boolean;
  onClose: () => void;
  onPay: () => void;
  children: ReactNode;
};

export function PurchaseConfirmation({
  className,
  total,
  summary,
  error,
  busy,
  disabled,
  onClose,
  onPay,
  children,
}: Props) {
  const priceId = useId();
  return (
    <GameModal
      title="Konfirmasi Pembelian"
      className={`game-light purchase-confirmation ${className}`}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          {error ? <p role="alert">{error}</p> : <p aria-live="polite">{summary}</p>}
          <GameButton
            className="purchase-pay"
            aria-label="Konfirmasi beli"
            aria-describedby={priceId}
            aria-busy={busy}
            disabled={busy || disabled}
            onClick={onPay}
          >
            <span id={priceId}>
              <PurchaseAmount amount={total} />
            </span>
          </GameButton>
        </>
      }
    >
      {children}
    </GameModal>
  );
}
