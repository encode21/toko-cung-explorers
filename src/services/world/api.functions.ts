import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { compatibleLook, isMaleCut } from "../../identity/garment-variants.ts";
import { isPlayerItemFor } from "../../identity/player-wardrobe.ts";
import { WARDROBE } from "../../identity/wardrobe.ts";
import type { ExplorerAppearance } from "../../identity/explorer.ts";
import type { ApiResult } from "./contracts";
const SOURCE = z.string().regex(/^[a-z0-9_-]{1,32}$/);
export const worldApi = createServerFn({ method: "POST" })
  .inputValidator((value: unknown) =>
    z
      .object({
        operation: z.enum([
          "sosmed",
          "incidents",
          "customer-shops",
          "daily-quests",
          "daily-login",
          "daily-login-claim",
          "daily-recap",
          "daily-debug",
          "intro-complete",
          "cosmetics",
          "buy-cosmetic",
          "targets",
          "save-targets",
          "me",
          "state",
          "bromo",
          "mountain",
          "minigames",
          "venues",
          "mobility",
          "fishing",
          "club",
          "warung",
          "home",
          "ojek",
          "fleet",
          "boat",
          "energy",
          "jobs",
          "events",
          "flights",
          "roadside",
          "charters",
          "bus",
          "community",
          "voice",
          "adventure",
          "missions",
          "pasar",
          "kebun",
          "pets",
          "barn",
          "komoditas",
          "garasi",
          "usaha",
          "staff",
          "story",
          "finale",
          "prolog",
          "gang",
          "dungeon",
          "login",
          "app-handoff",
          "guest",
          "funnel",
          "register",
          "pin-request",
          "pin-setup",
          "pin-reset",
          "logout",
          "profile",
          "command",
          "channels",
          "join",
          "leave",
          "public-profile",
          "connection-profile",
          "push-config",
          "push-token",
          "push-token-delete",
          "daily-recap",
        ]),
        data: z.record(z.unknown()).optional(),
      })
      .parse(value),
  )
  .handler(async ({ data }): Promise<ApiResult> => {
    const g = await import("./gateway.server");
    g.assertOrigin();
    const startSession = async (result: ApiResult): Promise<ApiResult> => {
      if (!result.ok) return result;
      const auth = z
        .object({ token: z.string().min(20), expiresIn: z.number().positive() })
        .parse(result.value);
      const me = await g.backend("me", "GET", undefined, auth.token);
      if (me.ok) g.saveAccountCookie(auth.token, auth.expiresIn);
      return me; // Never serialize account tokens into browser JavaScript.
    };
    if (data.operation === "app-handoff") {
      const request = z.object({ code: z.string().regex(/^[a-f0-9]{48}$/) }).parse(data.data);
      return startSession(await g.backend("app-handoff/redeem", "POST", request, ""));
    }
    if (data.operation === "guest") {
      // Mode tamu: a throwaway server account; same cookie flow as login.
      const request = z.object({ source: SOURCE.optional() }).parse(data.data ?? {});
      return startSession(await g.backend("guest", "POST", request, ""));
    }
    if (data.operation === "funnel") {
      const request = z
        .object({
          visitor: z.string().uuid(),
          source: SOURCE,
          step: z.enum([
            "visit",
            "guest",
            "register",
            "login",
            "rotate",
            "lobby",
            "enter",
            "play_1m",
            "path",
            "first_goal",
            "prolog_done",
          ]),
        })
        .parse(data.data);
      return g.backend("funnel", "POST", request, "");
    }
    if (data.operation === "pin-request") {
      const request = z
        .object({ phone: z.string().regex(/^[+0-9]{9,16}$/), purpose: z.enum(["setup", "reset"]) })
        .parse(data.data);
      return g.backend("pin/request", "POST", request, "");
    }
    if (
      data.operation === "register" ||
      data.operation === "login" ||
      data.operation === "pin-setup" ||
      data.operation === "pin-reset"
    ) {
      const credentials = z
        .object({
          phone: z.string().regex(/^[+0-9]{9,16}$/),
          pin: z.string().regex(/^[0-9]{6}$/),
          ...(data.operation === "register"
            ? {
                name: z.string().trim().min(1).max(18),
                source: SOURCE.optional(),
                pin_confirmation: z.string().regex(/^[0-9]{6}$/),
              }
            : {}),
          ...(data.operation === "login" || data.operation === "register"
            ? {}
            : {
                code: z.string().regex(/^(?:[0-9]{6}|[a-f0-9]{48})$/),
                pin_confirmation: z.string().regex(/^[0-9]{6}$/),
              }),
        })
        .parse(data.data);
      const path =
        data.operation === "register"
          ? "register"
          : data.operation === "login"
            ? "login"
            : data.operation === "pin-setup"
              ? "pin/setup"
              : "pin/reset";
      return startSession(await g.backend(path, "POST", credentials, ""));
    }
    if (data.operation === "logout") {
      const result = await g.backend("logout", "POST", {});
      g.clearAccountCookie();
      return result.ok || result.status === 401 ? { ok: true, value: null } : result;
    }
    if (!g.accountToken())
      return { ok: false, status: 401, message: "Masuk dengan akun Toko Cung." };
    if (data.operation === "push-config") {
      // Firebase web config is public by design; runtime env so the Docker build needs no extra ARGs.
      const env = (k: string) => process.env[k]?.trim() || "";
      const config = {
        apiKey: env("FIREBASE_WEB_API_KEY"),
        projectId: env("FIREBASE_WEB_PROJECT_ID"),
        messagingSenderId: env("FIREBASE_WEB_SENDER_ID"),
        appId: env("FIREBASE_WEB_APP_ID"),
      };
      return { ok: true, value: Object.values(config).every(Boolean) ? config : null };
    }
    if (data.operation === "push-token" || data.operation === "push-token-delete") {
      // FCM tokens have no fixed length. safeParse: a bad token must show a clear message, not "server unreachable".
      const parsed = z
        .object({
          token: z.string().min(20).max(4096),
          ...(data.operation === "push-token"
            ? { platform: z.enum(["web", "android", "ios"]) }
            : {}),
        })
        .safeParse(data.data);
      if (!parsed.success)
        return { ok: false, status: 422, message: "Token notifikasi tidak valid. Coba lagi." };
      return g.backend(
        "push-token",
        data.operation === "push-token" ? "POST" : "DELETE",
        parsed.data,
      );
    }
    if (data.operation === "public-profile") {
      const id = z.string().uuid().parse(data.data?.["id"]);
      return g.backend(`profiles/${id}`);
    }
    if (data.operation === "connection-profile") {
      const id = z.string().uuid().parse(data.data?.["id"]);
      const channel = z
        .string()
        .regex(/^(?:CHANNEL-0[1-3]|DNG-[0-9A-Z]{26})$/)
        .parse(data.data?.["channel"]);
      return g.backend(`connections/${id}/profile?channel=${encodeURIComponent(channel)}`);
    }
    // The fitting room can switch models before saving. Validate against the
    // selected cut here, then keep the upstream purchase and ownership schema intact.
    if (data.operation === "buy-cosmetic") {
      const { wardrobeGender, ...purchase } = data.data ?? {};
      const item = WARDROBE.find((entry) => entry.id === purchase["itemId"]);
      if (
        !item ||
        (wardrobeGender !== "female" && wardrobeGender !== "male") ||
        !isPlayerItemFor(item, wardrobeGender)
      )
        return {
          ok: false,
          status: 422,
          message: "Item ini tidak tersedia untuk karakter yang dipilih.",
        };
      return g.backend("cosmetics/buy", "POST", purchase);
    }
    if (data.operation === "profile") {
      const avatar = data.data?.["avatar"] as
        { explorer?: ExplorerAppearance; hair?: string } | undefined;
      if (isMaleCut(avatar?.hair) && avatar?.explorer?.gender !== "male")
        return { ok: false, status: 422, message: "Pilih rambut yang sesuai dengan karakter." };
      if (avatar?.explorer !== undefined && (!avatar.explorer || !compatibleLook(avatar.explorer)))
        return { ok: false, status: 422, message: "Pilih pakaian yang sesuai dengan karakter." };
      // Profile saves replace the entire look. An absent bag clears it, and
      // older World servers reject the new key even when its value is "none".
      if (avatar?.explorer?.bag === "none") {
        const explorer: Partial<ExplorerAppearance> = { ...avatar.explorer };
        delete explorer.bag;
        return g.backend("profile", "PATCH", { ...data.data, avatar: { ...avatar, explorer } });
      }
    }
    const routes = {
      sosmed: ["sosmed", "POST"],
      incidents: ["incidents", "GET"],
      "customer-shops": ["customer-shops", "GET"],
      "daily-quests": ["daily-quests", "POST"],
      "daily-login": ["daily-login", "GET"],
      "daily-login-claim": ["daily-login/claim", "POST"],
      "daily-debug": ["daily-quests/debug", "POST"],
      "intro-complete": ["intro/complete", "POST"],
      cosmetics: ["cosmetics", "GET"],
      targets: ["targets", "GET"],
      "save-targets": ["targets", "PUT"],
      bromo: ["bromo", "POST"],
      mountain: ["mountain", "POST"],
      venues: ["venues", "POST"],
      minigames: ["minigames", "POST"],
      mobility: ["mobility", "POST"],
      fishing: ["fishing", "POST"],
      club: ["club", "POST"],
      warung: ["warung", "POST"],
      home: ["home", "POST"],
      "daily-recap": ["daily-recap", "GET"],
      ojek: ["ojek", "POST"],
      fleet: ["fleet", "POST"],
      boat: ["boat", "POST"],
      energy: ["energy", "POST"],
      jobs: ["jobs", "POST"],
      events: ["events", "POST"],
      flights: ["flights", "POST"],
      roadside: ["roadside", "POST"],
      charters: ["charters", "POST"],
      bus: ["bus", "POST"],
      community: ["community", "POST"],
      voice: ["voice", "POST"],
      adventure: ["adventure", "POST"],
      missions: ["missions", "POST"],
      pasar: ["pasar", "POST"],
      kebun: ["kebun", "POST"],
      pets: ["pets", "POST"],
      barn: ["barn", "POST"],
      komoditas: ["komoditas", "POST"],
      garasi: ["garasi", "POST"],
      usaha: ["usaha", "POST"],
      staff: ["staff", "POST"],
      story: ["story", "POST"],
      finale: ["finale", "POST"],
      prolog: ["prolog", "POST"],
      gang: ["gang", "POST"],
      dungeon: ["dungeon", "POST"],
      me: ["me", "GET"],
      state: ["state", "GET"],
      profile: ["profile", "PATCH"],
      command: ["quests/command", "POST"],
      channels: ["channels", "GET"],
      join: ["channels/join", "POST"],
      leave: ["channels/leave", "POST"],
    } as const;
    const [path, method] = routes[data.operation];
    return g.backend(path, method, method === "GET" ? undefined : data.data);
  });
