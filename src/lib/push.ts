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

/** iOS app = Capacitor shell loading this site (native/ios); WKWebView has no Web Push, so APNs via FCM. */
export function nativeShell() {
  return (
    typeof window !== "undefined" &&
    !!(
      window as { Capacitor?: { isNativePlatform?: () => boolean } }
    ).Capacitor?.isNativePlatform?.()
  );
}

type NativeMessaging = {
  requestPermissions(): Promise<{ receive: string }>;
  checkPermissions(): Promise<{ receive: string }>;
  getToken(): Promise<{ token: string }>;
  deleteToken(): Promise<void>;
};
// Plugin JS lives in the shell (@capacitor-firebase/messaging); the page only needs the proxy.
const nativeMessaging = async () =>
  (await import("@capacitor/core")).registerPlugin<NativeMessaging>("FirebaseMessaging");

export function pushSupported() {
  return (
    nativeShell() ||
    (typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window)
  );
}

/** Android TWA opens the site with an android-app:// referrer on first load. */
function platform(): "web" | "android" | "ios" {
  if (nativeShell()) return "ios";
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
  if (!storedToken()) return false;
  // Native: the stored token is the source of truth (permission revoked in iOS Settings = no delivery).
  return nativeShell() || (pushSupported() && Notification.permission === "granted");
}

async function nativeToken(): Promise<string | null> {
  const plugin = await nativeMessaging();
  if ((await plugin.requestPermissions()).receive !== "granted") return null;
  return (await plugin.getToken()).token;
}

async function webToken(): Promise<string | null> {
  if ((await Notification.requestPermission()) !== "granted") return null;
  const registration = await navigator.serviceWorker.register(SW_URL);
  const { m, instance } = await messaging();
  return m.getToken(instance, { serviceWorkerRegistration: registration });
}

/** Asks permission, gets the FCM token and registers it. Returns false when the player declined. */
export async function enablePush(): Promise<boolean> {
  if (!pushSupported()) throw new Error("Browser ini belum mendukung notifikasi.");
  const token = await (nativeShell() ? nativeToken() : webToken());
  if (token === null) return false;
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
    if (nativeShell()) await (await nativeMessaging()).deleteToken();
    else {
      const { m, instance } = await messaging();
      await m.deleteToken(instance);
    }
  } catch {
    // Server row is gone already; a stale browser subscription gets no more pushes.
  }
}
