import { WARDROBE, itemOwned } from "@/identity/wardrobe";
import { worldRequest as clubRequest, WorldApiError } from "../club/client";
export { WorldApiError };
export function onAccountExpired() {}
export async function worldRequest(operation: string, data: any) {
  const w = window as any;
  if (w.dockTransport && ["pets", "garasi", "mobility"].includes(operation))
    return w.dockTransport(operation, data);
  if (operation === "community" && w.communityTransport) return w.communityTransport(data);
  if (["adventure", "mobility"].includes(operation) && w.adventureTransport)
    return w.adventureTransport(operation, data);
  if (operation === "adventure" && data.action === "read")
    return { level: 1, stamps: [], levels: [] };
  if (["story", "finale"].includes(operation) && w.bookTransport)
    return w.bookTransport(operation, data);
  if (operation === "staff" && w.staffTransport) return w.staffTransport(data);
  if (operation === "home" && w.homeTransport) return w.homeTransport(data);
  if (operation === "warung" && w.warungTransport) return w.warungTransport(data);
  if (operation === "incidents") return { serverNow: Date.now(), incidents: [] };
  if (operation === "customer-shops") return { shops: w.customerShops ?? [] };
  if (operation === "sosmed") return { posts: [], counts: [], hasMore: false };
  if (["events", "jobs"].includes(operation) && w.townTransport)
    return w.townTransport(operation, data);
  if (operation === "events") return { events: [], gameDay: 1, kas: { cash: null } };
  if (operation === "missions" && w.missionBoard) return w.missionBoard;
  if (operation === "missions")
    return {
      gameDay: 1,
      week: "2026-W48",
      daily: [],
      weekly: [],
      lines: [],
      regulars: [],
      dailyBonus: {
        key: "daily-bonus",
        title: "Bonus harian",
        progress: 0,
        target: 5,
        kas: 0,
        points: 0,
        claimed: false,
        ready: false,
        locked: true,
      },
    };
  if (operation === "garasi" && w.ojekServer && data.action === "read") {
    const { motor, hasWarung, cash } = w.ojekServer.ojek;
    return {
      catalog: { car: [], paint: [], jacket: [], helmet: [] },
      garasi: { motor, hasWarung, cash, owned: [] },
    };
  }
  if (operation === "ojek" && w.ojekTransport) return w.ojekTransport(data);
  if ((operation === "fleet" || operation === "boat") && w.juraganTransport)
    return w.juraganTransport(operation, data);
  if (operation === "daily-login" || operation === "daily-login-claim") {
    if (w.loginTransport) return w.loginTransport(operation);
    return {
      enabled: false,
      points: 50,
      claimedToday: false,
      budgetExhausted: false,
      currentDay: 1,
      resetAt: Date.now() + 86400000,
      days: Array.from({ length: 7 }, (_, i) => ({
        day: i + 1,
        points: 50,
        claimed: false,
        date: null,
      })),
    };
  }
  if (["dungeon", "fishing"].includes(operation) && w.activityTransport)
    return w.activityTransport(operation, data);
  if (operation === "daily-quests" && w.missionTransport)
    return w.missionTransport("daily-quests", data);
  if (operation === "daily-quests") {
    if (!w.dailyFixture) return { enabled: false };
    const s = w.dailyFixture;
    w.dailyRequests ??= [];
    w.dailyRequests.push(structuredClone(data));
    if (data.action === "interact") {
      const q = s.quests.find((q: any) => q.id === data.instanceId);
      const o = q?.definition.objectives[data.objective];
      if (!o || o.targetId !== data.targetId) throw new Error("Tujuan tidak valid");
      q.progress[data.objective] = o.required;
      if (q.definition.objectives.every((o: any, i: number) => q.progress[i] >= o.required)) {
        q.status = "CLAIMABLE";
        s.completedCount++;
      }
    }
    if (data.action === "open") s.introduced = true;
    if (data.action === "accept") s.quests.forEach((q: any) => (q.status = "ACTIVE"));
    if (data.action === "claim") {
      const q = s.quests.find((q: any) => q.id === data.instanceId);
      if (q.status === "CLAIMABLE") {
        q.status = "CLAIMED";
        s.claimedCount++;
        q.receipt = {
          cungPoint: 20,
          requestedPoint: 20,
          xp: 50,
          bonusXp: s.claimedCount === 5 ? 150 : 0,
        };
        s.wallet.current_balance += 20;
        s.profile.xp += 50 + q.receipt.bonusXp;
      }
      if (w.dailyLoseResponse) {
        w.dailyLoseResponse = false;
        throw new Error("Respons terputus. Coba lagi.");
      }
    }
    s.revision++;
    return structuredClone(s);
  }
  if (operation === "cosmetics" || operation === "buy-cosmetic") {
    if (operation === "cosmetics" && w.failCatalog)
      throw new Error("Permintaan tidak dapat diproses.");
    w.wardrobeFixture ??= JSON.parse(sessionStorage.getItem("qa-wardrobe") || "null") ?? {
      balance: 1250000,
      owned: [],
      receipts: {},
      calls: 0,
    };
    const state = w.wardrobeFixture;
    if (operation === "buy-cosmetic") {
      state.calls++;
      await new Promise((resolve) => setTimeout(resolve, 100));
      const item = WARDROBE.find((i) => i.id === data.itemId)!;
      if (data.expectedPrice !== item.price || data.wallet !== (w.noWarung ? "savings" : "cash"))
        throw new Error("Harga atau sumber dana berubah.");
      if (state.failBefore) {
        state.failBefore = false;
        throw new Error("Koneksi terputus");
      }
      if (!state.receipts[data.requestId] && !itemOwned(item, state.owned)) {
        if (state.balance < item.price) throw new Error("Kas tidak cukup.");
        state.balance -= item.price;
        state.owned.push(
          item.id,
          ...Object.values(item.setOnly ? {} : (item.preset ?? {})).filter((id) => id !== "none"),
        );
        state.receipts[data.requestId] = item.id;
      }
      sessionStorage.setItem("qa-wardrobe", JSON.stringify(state));
      if (state.loseResponse) {
        state.loseResponse = false;
        throw new Error("Respons terputus. Coba lagi.");
      }
    }
    return {
      catalog: WARDROBE,
      owned: [...state.owned],
      kas: w.noWarung
        ? { cash: null, savings: state.balance }
        : { cash: state.balance, savings: 0 },
    };
  }
  if (operation === "channels")
    return Array.from({ length: w.lobbyChannelCount ?? 3 }, (_, n) => ({
      id: `CHANNEL-0${n + 1}`,
      occupied: 0,
      capacity: 25,
    }));
  if (operation === "public-profile" && w.publicProfileTransport)
    return w.publicProfileTransport(data.id);
  if (operation === "connection-profile") {
    const profile = { ...w.profile.getState().profile, id: "bob", displayName: "Budi" };
    delete profile.wardrobePresets;
    return profile;
  }
  if (operation === "me")
    return { profile: w.profile.getState().profile, owned: w.profile.getState().owned };
  if (operation === "profile") {
    const { wardrobePreset, ...patch } = data;
    const current = w.profile.getState().profile;
    if ("wardrobePresets" in patch) throw Error("Slot preset ditentukan server.");
    const profile = { ...current, ...patch, revision: (current.revision ?? 0) + 1 };
    if (wardrobePreset !== undefined) {
      if (![1, 2, 3].includes(wardrobePreset) || !patch.avatar?.explorer)
        throw Error("Preset tidak valid.");
      const { explorer, hair, expression } = patch.avatar;
      profile.wardrobePresets = {
        active: wardrobePreset,
        slots: {
          ...current.wardrobePresets.slots,
          [wardrobePreset]: { explorer, hair, expression },
        },
      };
    }
    sessionStorage.setItem("qa-profile", JSON.stringify(profile));
    return profile;
  }
  if (operation === "dungeon" && data?.action === "leaderboard")
    return {
      top: [],
      period: "all-time",
      participants: 0,
      own: null,
      reward: "XP",
      achievements: [],
    };
  return clubRequest(operation, data);
}
