import { create } from "zustand";
import { worldRequest } from "@/services/world/client";

export type DailyLoginStatus = {
  enabled: boolean;
  resetAt: number;
  /** The server tracks one business cash cycle per warung. */
  kas?: {
    hasWarung: boolean;
    claimedToday: boolean;
    day: number;
    amount: number;
    schedule: number[];
  };
  /** Promo card: claimable without a warung (Kas goes to tabungan modal). `until` is the last WIB date. */
  promo?: { until: string } | null;
};
export function canClaimLogin(status: DailyLoginStatus | null) {
  const kas = status?.kas;
  const eligible = !!kas?.hasWarung || !!status?.promo;
  return !!status?.enabled && !!kas && eligible && !kas.claimedToday && kas.amount > 0;
}
export const useDailyLogin = create<{
  status: DailyLoginStatus | null;
  busy: boolean;
  error: string;
}>(() => ({ status: null, busy: false, error: "" }));

let revision = 0;
export function clearDailyLogin() {
  revision++;
  useDailyLogin.setState({ status: null, busy: false, error: "" });
}
export async function loadDailyLogin(): Promise<DailyLoginStatus | null> {
  if (useDailyLogin.getState().busy) return useDailyLogin.getState().status;
  const request = ++revision;
  try {
    const status = await worldRequest<DailyLoginStatus>("daily-login");
    if (request !== revision) return null;
    useDailyLogin.setState({ status, error: "" });
    return status;
  } catch {
    if (request === revision) useDailyLogin.setState({ error: "Hadiah belum termuat. Coba lagi." });
    return null;
  }
}
export async function claimDailyLogin() {
  if (useDailyLogin.getState().busy) return;
  const request = ++revision;
  useDailyLogin.setState({ busy: true, error: "" });
  try {
    const status = await worldRequest<DailyLoginStatus>("daily-login-claim");
    if (request !== revision) return;
    useDailyLogin.setState({ status });
    // Kas harian lands in the warung wallet (or tabungan modal during the promo): refresh the Kas pill.
    if (status.kas?.hasWarung || status.promo)
      void import("@/game/warung/store").then(({ warungCommand }) => warungCommand("read"));
  } catch (e) {
    if (request !== revision) return;
    useDailyLogin.setState({
      error: e instanceof Error ? e.message : "Hadiah gagal diambil. Coba lagi.",
    });
  } finally {
    if (request === revision) useDailyLogin.setState({ busy: false });
  }
}
