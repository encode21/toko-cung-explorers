import { create } from "zustand";
import { useAccount } from "@/auth/useSession";
import { command as syncGame } from "@/game/core/store";
import { useGang } from "@/game/gang/store";
import { useWarung } from "@/game/warung/store";
import { worldRequest, WorldApiError } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import type { PetData, PetSnapshot } from "./model";

const OUT_KEY = "tokocung-pet-out";
type State = {
  data: PetData | null;
  panel: boolean;
  busy: boolean;
  error: string | null;
  /** Joins walks outside. At home the cat is always around. */
  out: boolean;
  /** performance.now() of the last roll and the last happy moment. */
  rolledAt: number;
  happyAt: number;
};
export const usePets = create<State>(() => ({
  data: null,
  panel: false,
  busy: false,
  error: null,
  out: typeof window === "undefined" || window.localStorage.getItem(OUT_KEY) !== "0",
  rolledAt: -Infinity,
  happyAt: -Infinity,
}));

/** The rendered own cat, written every frame: null while hidden. */
export const petScene: { position: [number, number, number] | null } = { position: null };

let generation = 0;
let mutations = 0;
export function resetPets() {
  generation++;
  petScene.position = null;
  usePets.setState({ data: null, panel: false, busy: false, error: null });
}
export function openPet() {
  usePets.setState({ panel: true, error: null });
  // Kas earned since the last read decides whether food is affordable.
  void loadPets();
}
export const closePet = () => usePets.setState({ panel: false, error: null });
export function setPetOut(out: boolean) {
  window.localStorage.setItem(OUT_KEY, out ? "1" : "0");
  usePets.setState({ out });
}
export function rollPet() {
  usePets.setState({ rolledAt: performance.now(), panel: false });
}

async function request(payload: { action: string; name?: string }) {
  const read = payload.action === "read";
  if (!read && usePets.getState().busy) return false;
  const ticket = generation;
  // A slow read must not overwrite the result of a later feed or stroke.
  const revision = read ? mutations : ++mutations;
  const user = useAccount.getState().user?.id;
  const current = () => ticket === generation && user === useAccount.getState().user?.id;
  if (!read) usePets.setState({ busy: true, error: null });
  try {
    const before = usePets.getState().data;
    // The server checks that the player really stands beside the stray.
    const stray = payload.action === "feed" && !before?.adopted;
    if (stray) await syncGame("pose");
    const send = () => worldRequest<PetSnapshot>("pets", payload);
    const next = await send().catch(async (error) => {
      // Pose updates are limited to one per second, so a player who just arrived may need another.
      if (!stray || !(error instanceof WorldApiError) || error.status !== 422) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1050));
      await syncGame("pose");
      return send();
    });
    if (!current() || revision !== mutations) return false;
    const data = next.enabled ? next : null;
    usePets.setState({ data });
    if (!data || read) return true;
    usePets.setState({ happyAt: performance.now() });
    const { cash } = data.kas;
    if (before?.adopted && payload.action === "feed" && cash != null)
      useWarung.setState((w) =>
        w.data?.warung ? { data: { ...w.data, warung: { ...w.data.warung, cash } } } : w,
      );
    if (stray) {
      if (data.adopted) usePets.setState({ panel: true });
      else useGame.getState().setToast(strayMessage(data));
    }
    const unlocked = data.levels.find((l, i) => l.reached && before && !before.levels[i]?.reached);
    if (unlocked)
      useGame.getState().setToast(`${data.name} makin sayang! Terbuka: ${unlocked.label}`);
    return true;
  } catch (e) {
    if (!current() || read) return false;
    const error = e instanceof Error ? e.message : "Belum bisa. Coba lagi.";
    if (usePets.getState().panel) usePets.setState({ error });
    else useGame.getState().setToast(error);
    return false;
  } finally {
    if (current() && !read) usePets.setState({ busy: false });
  }
}

export function strayMessage(pet: PetData) {
  if (pet.guest)
    return "Dia makan lahap! Untuk mengadopsinya perlu akun terdaftar, dan kedekatan sebagai tamu tidak ikut pindah.";
  const left = pet.trustDays - pet.trust;
  return pet.trust === 1
    ? `Dia makan lahap, tapi masih malu-malu. Beri makan ${left} hari lagi supaya dia percaya.`
    : `Dia mulai mengikutimu! Beri makan ${left} hari lagi supaya dia mau ikut pulang.`;
}

export const loadPets = () => request({ action: "read" });
export const feedPet = () => request({ action: "feed" });
export const strokePet = () => request({ action: "stroke" });
export const namePet = (name: string) => request({ action: "name", name });
/** In the player's own street, where the stray waits. */
export const inOwnGang = () => {
  const { inside, data } = useGang.getState();
  return !!data && inside === data.gang && data.gang === data.home.gang;
};
