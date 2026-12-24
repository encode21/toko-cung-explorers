import { create } from "zustand";
import { JOURNAL_LABEL } from "../game/warung/journal.ts";

type Spending = { amount: number; wallet: "cash" | "savings"; reason?: string; fine?: boolean };
export const useSpending = create<{ pending: Spending[] }>(() => ({ pending: [] }));

// Receipts only. Opening a panel or refreshing an older balance must never look like a payment.
export function showSpending(receipt: Spending) {
  if (!Number.isSafeInteger(receipt.amount) || receipt.amount <= 0) return;
  useSpending.setState(({ pending }) => ({ pending: [...pending, receipt] }));
}

/** Keep the confirmed total intact if an older server omits the journal breakdown. */
export function showDebits(wallet: Spending["wallet"], total: number, breakdown?: string) {
  const parts = Array.from(new URLSearchParams(breakdown), ([type, value]) => ({
    wallet,
    amount: Number(value),
    reason: JOURNAL_LABEL[type],
  }));
  if (
    parts.some(
      (p) => !Number.isSafeInteger(p.amount) || p.amount <= 0 || typeof p.reason !== "string",
    ) ||
    parts.reduce((sum, p) => sum + p.amount, 0) !== total
  ) {
    showSpending({
      wallet,
      amount: total,
      reason:
        wallet === "cash"
          ? "Lihat rincian di Warungku → Catatan kas"
          : "Rincian tabungan belum tersedia",
    });
    return;
  }
  for (const p of parts) showSpending({ ...p, reason: p.reason! });
}
