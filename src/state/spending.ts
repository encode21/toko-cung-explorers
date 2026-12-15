import { create } from "zustand";

type Spending = { amount: number; wallet: "cash" | "savings"; reason?: string };
export const useSpending = create<{ pending: Spending[] }>(() => ({ pending: [] }));

// Receipts only. Opening a panel or refreshing an older balance must never look like a payment.
export function showSpending(receipt: Spending) {
  if (!Number.isSafeInteger(receipt.amount) || receipt.amount <= 0) return;
  useSpending.setState(({ pending }) => ({ pending: [...pending, receipt] }));
}
