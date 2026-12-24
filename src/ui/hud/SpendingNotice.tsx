import { useEffect } from "react";
import { useSpending } from "@/state/spending";
import { useGameUi } from "@/state/game-ui-store";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import "./spending-notice.css";

export function SpendingNotice() {
  const traveling = useGameUi((s) => s.traveling);
  const payment = useSpending((s) => s.pending[0]);
  useEffect(() => {
    if (!payment || traveling) return;
    const timer = setTimeout(
      () => {
        useSpending.setState(({ pending }) => ({ pending: pending.slice(1) }));
      },
      payment.reason ? 3400 : 2300,
    );
    return () => clearTimeout(timer);
  }, [payment, traveling]);
  if (!payment || traveling) return null;
  return (
    <div role="status" aria-atomic="true" className="spending-notice">
      <KasMoneyIcon />
      {payment.fine && (
        <div className="spending-bills" aria-hidden>
          <KasMoneyIcon />
          <KasMoneyIcon />
          <KasMoneyIcon />
        </div>
      )}
      <div>
        <div className="spending-reason">{payment.reason ?? "Pengeluaran"}</div>
        {payment.wallet === "cash" ? "Kas usaha" : "Tabungan"}
        <strong>−Rp{payment.amount.toLocaleString("id-ID")}</strong>
      </div>
    </div>
  );
}
