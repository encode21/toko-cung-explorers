import { useSyncExternalStore } from "react";

// Keep existing #proporsi links on the male preview, including after a reload.
export const looks = {
  chibi: "Chibi",
  proporsi: "Pria",
  perempuan: "Wanita",
};
function readLook(): keyof typeof looks {
  if (location.hash === "#chibi") return "chibi";
  if (location.hash === "#perempuan") return "perempuan";
  return "proporsi";
}
function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
export function useLook() {
  return useSyncExternalStore(subscribe, readLook);
}
