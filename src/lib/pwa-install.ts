import { create } from "zustand";
import { DISMISS_DAYS, installCardHidden } from "./pwa-platform";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Chromium hands out the install prompt once, often while the studio splash still plays: keep it here. */
export const usePwaInstall = create<{ prompt: InstallPromptEvent | null; installed: boolean }>(
  () => ({ prompt: null, installed: false }),
);

const KEY = "world-pwa-install";

function remember(value: string) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* Private mode: the card simply shows again next visit. */
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    usePwaInstall.setState({ prompt: e as InstallPromptEvent });
  });
  window.addEventListener("appinstalled", () => {
    usePwaInstall.setState({ prompt: null, installed: true });
    remember("installed");
  });
}

/** Opened from the home-screen icon (Android, desktop, or iOS `navigator.standalone`). */
export function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function installCardDismissed() {
  try {
    return installCardHidden(localStorage.getItem(KEY), Date.now());
  } catch {
    return false;
  }
}

export function dismissInstallCard(installed = false) {
  remember(installed ? "installed" : String(Date.now() + DISMISS_DAYS * 86_400_000));
}

/** Android/desktop one-tap install. The event works once, so it is cleared either way. */
export async function promptInstall() {
  const event = usePwaInstall.getState().prompt;
  if (!event) return;
  usePwaInstall.setState({ prompt: null });
  await event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === "accepted") usePwaInstall.setState({ installed: true });
  dismissInstallCard(outcome === "accepted");
}
