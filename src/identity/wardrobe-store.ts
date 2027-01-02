import { create } from "zustand";
import { worldRequest } from "@/services/world/client";
import { useProfile } from "./profile-store";
import { publishKas, type KasSnapshot } from "@/game/warung/publish-kas";
import { isPlayerItemFor } from "./player-wardrobe";
import type { WardrobeItem } from "./wardrobe";
export interface WardrobeSnapshot {
  catalog: WardrobeItem[];
  owned: string[];
  kas: KasSnapshot;
}
interface WardrobeState extends Omit<WardrobeSnapshot, "kas"> {
  kas: WardrobeSnapshot["kas"] | null;
  account: string | null;
  loading: boolean;
  busy: boolean;
  error: string | null;
  load: () => Promise<void>;
  buy: (item: WardrobeItem, requestId: string) => Promise<boolean>;
}
let generation = 0;
export const useWardrobe = create<WardrobeState>((set, get) => ({
  catalog: [],
  owned: [],
  kas: null,
  account: null,
  loading: false,
  busy: false,
  error: null,
  load: async () => {
    const account = useProfile.getState().profile?.id ?? null,
      ticket = ++generation;
    set({
      loading: true,
      error: null,
      ...(account !== get().account ? { account, catalog: [], owned: [], kas: null } : {}),
    });
    try {
      const { catalog, owned, kas } = await worldRequest<WardrobeSnapshot>("cosmetics");
      if (ticket !== generation || account !== useProfile.getState().profile?.id) return;
      if (!kas) throw new Error("Pembayaran Kas belum tersedia.");
      set({ catalog, owned, kas, loading: false });
      publishKas(kas);
    } catch (e) {
      if (ticket === generation)
        set({ loading: false, error: e instanceof Error ? e.message : "Katalog belum tersedia." });
    }
  },
  buy: async (item, requestId) => {
    const { account, busy, kas } = get();
    const { appearanceDraft, profile } = useProfile.getState();
    const wardrobeGender = (appearanceDraft ?? profile?.avatar)?.explorer?.gender ?? "male";
    if (busy || !kas || !isPlayerItemFor(item, wardrobeGender)) return false;
    ++generation;
    set({ busy: true, error: null });
    try {
      const snapshot = await worldRequest<WardrobeSnapshot>("buy-cosmetic", {
        itemId: item.id,
        wardrobeGender,
        requestId,
        expectedPrice: item.price,
        wallet: kas.cash === null ? "savings" : "cash",
      });
      if (account !== useProfile.getState().profile?.id) return false;
      set({ ...snapshot, loading: false });
      publishKas(snapshot.kas);
      return true;
    } catch (e) {
      if (account !== useProfile.getState().profile?.id) return false;
      set({
        error:
          e instanceof Error
            ? e.message
            : "Koneksi terputus. Coba lagi dengan konfirmasi yang sama.",
      });
      return false;
    } finally {
      if (account === useProfile.getState().profile?.id) set({ busy: false });
    }
  },
}));
useProfile.subscribe((state, previous) => {
  if (state.profile?.id !== previous.profile?.id) {
    ++generation;
    useWardrobe.setState({
      account: null,
      catalog: [],
      owned: [],
      kas: null,
      error: null,
      loading: false,
      busy: false,
    });
  }
});
