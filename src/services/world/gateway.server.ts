import { getCookie, setCookie, deleteCookie, getRequest } from "@tanstack/react-start/server";
import type { ApiResult } from "./contracts";
import { backendErrorMessage, clientIp, rateLimitError, UNREACHABLE_MESSAGE } from "./gateway-http";
const cookie = import.meta.env.PROD ? "__Host-tc_world" : "tc_world";

/** DEV-only: loopback or RFC1918 so LAN multi-device can reach a local Laravel HTTP API. */
function isDevTrustedBackendHost(hostname: string) {
  if (["localhost", "127.0.0.1", "[::1]"].includes(hostname)) return true;
  if (/^10(?:\.\d{1,3}){3}$/.test(hostname)) return true;
  if (/^192\.168(?:\.\d{1,3}){2}$/.test(hostname)) return true;
  const m = /^172\.(\d{1,3})\./.exec(hostname);
  if (m) {
    const second = Number(m[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function assertOrigin() {
  const request = getRequest();
  const origin = request.headers.get("origin");
  const requestOrigin = new URL(request.url).origin;
  // Trim: .env CRLF / accidental spaces break exact Origin match in production.
  const configured = (process.env["WORLD_ORIGIN"] || "").trim().replace(/\/$/, "");
  // Production: exact WORLD_ORIGIN only. DEV: also accept the URL the browser actually hit
  // (localhost vs LAN IP) so phones/laptops can share one Vite process.
  const allowed = import.meta.env.DEV
    ? new Set([configured, requestOrigin].filter(Boolean))
    : new Set(configured ? [configured] : []);
  if (!origin || !allowed.has(origin)) throw new Error("Permintaan lintas situs ditolak.");
}
export function clearAccountCookie() {
  deleteCookie(cookie, {
    path: "/",
    secure: import.meta.env.PROD,
    httpOnly: true,
    sameSite: "lax",
  });
}
export function accountToken() {
  return getCookie(cookie);
}
export function saveAccountCookie(token: string, seconds: number) {
  setCookie(cookie, token, {
    path: "/",
    httpOnly: true,
    secure: import.meta.env.PROD,
    sameSite: "lax",
    maxAge: Math.min(seconds, 60 * 60 * 24 * 30),
  });
}
export async function backend(
  path: string,
  method = "GET",
  data?: unknown,
  token = accountToken(),
): Promise<ApiResult> {
  const base = process.env["TOKO_CUNG_API_URL"];
  if (!base) return { ok: false, status: 503, message: "Layanan akun Toko Cung belum tersedia." };
  const url = new URL(base);
  if (url.protocol !== "https:" && !(import.meta.env.DEV && isDevTrustedBackendHost(url.hostname)))
    return { ok: false, status: 503, message: "Konfigurasi layanan akun belum siap." };
  // Laravel sees this server's IP for every player; hand it the real one so login/register
  // throttles are per player, not global. Laravel only honours it with the shared secret.
  const gatewaySecret = process.env["WORLD_GATEWAY_SECRET"]?.trim();
  const ip = gatewaySecret ? clientIp(getRequest().headers) : null;
  try {
    const response = await fetch(base.replace(/\/$/, "") + "/api/world/" + path, {
      method,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(ip ? { "X-World-Gateway-Secret": gatewaySecret!, "X-World-Client-Ip": ip } : {}),
      },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
      // Quest mutations + snapshot after commit; keep under UX patience but
      // above lock-wait noise from concurrent pose heartbeats.
      signal: AbortSignal.timeout(path.startsWith("quests/") ? 20000 : 10000),
      redirect: "error",
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401) clearAccountCookie();
      const serverMessage = typeof body?.message === "string" ? body.message : "";
      if (response.status === 429)
        return {
          ok: false,
          status: 429,
          ...rateLimitError(path, response.headers.get("retry-after"), serverMessage),
        };
      return {
        ok: false,
        status: response.status,
        message: backendErrorMessage(response.status, serverMessage),
      };
    }
    if (body === null)
      return {
        ok: false,
        status: 503,
        message: "Layanan akun belum dapat merespons. Coba lagi sebentar.",
      };
    const cash = Number(response.headers.get("X-World-Spent-cash"));
    const savings = Number(response.headers.get("X-World-Spent-savings"));
    return {
      ok: true,
      value: body,
      ...(cash > 0
        ? { spentCash: cash, cashDebits: response.headers.get("X-World-Debits-cash") ?? "" }
        : {}),
      ...(savings > 0
        ? {
            spentSavings: savings,
            savingsDebits: response.headers.get("X-World-Debits-savings") ?? "",
          }
        : {}),
    };
  } catch (e) {
    // Server-side log only; the player gets plain copy plus the retry button.
    console.error("[world-gateway]", method, path, e instanceof Error ? e.message : String(e));
    return { ok: false, status: 503, message: UNREACHABLE_MESSAGE };
  }
}
