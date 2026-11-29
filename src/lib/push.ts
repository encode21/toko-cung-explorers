import { worldRequest } from "@/services/world/client";

/**
 * Push notif World (FEAT-166). Token goes to Laravel `world_push_tokens` via the BFF; the server only
 * pushes real-world (WIB) events: bencana, Top 10 mingguan, pengingat login harian.
 * The SW is plain (no Firebase in it): FCM only needs a push subscription on our registration.
 */
const SW_URL = "/world-push-sw.js";
const TOKEN_KEY = "world-push-token";

type FirebaseWebConfig = {
  apiKey: string;
  projectId: string;
  messagingSenderId: string;
  appId: string;
};

export function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** Android TWA opens the site with an android-app:// referrer on first load. */
function platform(): "web" | "android" {
  return document.referrer.startsWith("android-app://") ? "android" : "web";
}

function storedToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
function storeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Private mode: the token still works, it just cannot be unregistered on logout.
  }
}

async function messaging() {
  const config = await worldRequest<FirebaseWebConfig | null>("push-config");
  if (!config) throw new Error("Notifikasi belum tersedia.");
  const [{ initializeApp, getApps }, m] = await Promise.all([
    import("firebase/app"),
    import("firebase/messaging"),
  ]);
  const app = getApps()[0] ?? initializeApp(config);
  return { m, instance: m.getMessaging(app) };
}

export function pushEnabled() {
  return pushSupported() && Notification.permission === "granted" && !!storedToken();
}

/** Asks permission, gets the FCM token and registers it. Returns false when the player declined. */
export async function enablePush(): Promise<boolean> {
  if (!pushSupported()) throw new Error("Browser ini belum mendukung notifikasi.");
  if ((await Notification.requestPermission()) !== "granted") return false;
  const registration = await navigator.serviceWorker.register(SW_URL);
  const { m, instance } = await messaging();
  const token = await m.getToken(instance, { serviceWorkerRegistration: registration });
  if (!token) throw new Error("Token notifikasi tidak tersedia.");
  await worldRequest("push-token", { token, platform: platform() });
  storeToken(token);
  return true;
}

/** Unregisters this device (toggle off, or right before logout while the session still works). */
export async function disablePush() {
  const token = storedToken();
  if (!token) return;
  storeToken(null);
  await worldRequest("push-token-delete", { token }).catch(() => {});
  try {
    const { m, instance } = await messaging();
    await m.deleteToken(instance);
  } catch {
    // Server row is gone already; a stale browser subscription gets no more pushes.
  }
}
