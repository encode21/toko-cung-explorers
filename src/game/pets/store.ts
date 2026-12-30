import { stopRide } from "./ride";
import { create } from "zustand";
import { useAccount } from "@/auth/useSession";
import { command as syncGame } from "@/game/core/store";
import { useGang } from "@/game/gang/store";
import { publishKas } from "@/game/warung/publish-kas";
import type { HomeItem } from "../home/design";
import { isPetHouse } from "./layout";
import { worldRequest, WorldApiError } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { hasReward, levelFor, stageFor } from "./model";
import { bark } from "./bark";
import { tricksFor, type PetTrick, type TrickPlay } from "./tricks";
import type { PetData, PetSnapshot, PetKind } from "./model";

const OUT_KEY = "tokocung-pet-out";
export type CelestialCare = {
  id: number;
  at: number;
  action: "feed" | "pet" | null;
  levelUp: boolean;
};

// A repeated daily action can return HTTP success with the same bond.
// Only acknowledge a change for the same hatched companion.
export function confirmedCelestialCare(
  before: PetData | null,
  after: PetData | null,
  command: string,
  id: number,
): CelestialCare | null {
  if (
    before?.kind !== "celestial" ||
    after?.kind !== before.kind ||
    !before.adopted ||
    before.egg ||
    !after.adopted ||
    after.egg ||
    !(after.bond > before.bond) ||
    !["feed", "stroke", "play", "bath", "rest", "walk"].includes(command)
  )
    return null;
  const action = command === "feed" ? "feed" : command === "stroke" ? "pet" : null;
  const levelUp = levelFor(after.bond) > levelFor(before.bond);
  return action || levelUp ? { id, at: performance.now(), action, levelUp } : null;
}
type State = {
  data: PetData | null;
  panel: boolean;
  view: "shop" | "collection" | "care" | "tricks" | "food" | "furniture";
  focus: PetKind | null;
  busy: boolean;
  error: string | null;
  /** Joins walks outside. At home the cat is always around. */
  out: boolean;
  trick: (TrickPlay & { kind: PetKind }) | null;
  happyAt: number;
  celestialCare: CelestialCare | null;
};
export const usePets = create<State>(() => ({
  data: null,
  view: "care",
  focus: null,
  panel: false,
  busy: false,
  error: null,
  out: typeof window === "undefined" || window.localStorage.getItem(OUT_KEY) !== "0",
  trick: null,
  happyAt: -Infinity,
  celestialCare: null,
}));

/** World positions of the local follower only. Hidden while mounted. */
export const petScene: {
  position: [number, number, number] | null;
  mountPoint: { x: number; z: number } | null;
} = { position: null, mountPoint: null };

let generation = 0;
let mutations = 0;
export function resetPets() {
  stopRide();
  generation++;
  petScene.position = null;
  petScene.mountPoint = null;
  walk.kind = null;
  usePets.setState({
    data: null,
    panel: false,
    busy: false,
    error: null,
    trick: null,
    happyAt: -Infinity,
    celestialCare: null,
  });
}
export function openPet(view: State["view"] = "care", focus: PetKind | null = null) {
  usePets.setState({ panel: true, error: null, view, focus });
  // Kas earned since the last read decides whether food is affordable.
  void loadPets();
}
export const closePet = () => usePets.setState({ panel: false, error: null });
export function setPetOut(out: boolean) {
  window.localStorage.setItem(OUT_KEY, out ? "1" : "0");
  usePets.setState({ out });
}
export function performTrick(id: PetTrick) {
  const { data, busy } = usePets.getState();
  if (
    !data?.adopted ||
    data.egg ||
    busy ||
    !tricksFor(data.kind).includes(id) ||
    (id === "roll" && !hasReward(data, "trick"))
  )
    return;
  const started = performance.now();
  if (id === "bark") bark(data.kind, stageFor(data.bond), started);
  usePets.setState({
    trick: { id, kind: data.kind, started },
    panel: false,
    error: null,
  });
}

async function request(payload: {
  action: string;
  name?: string;
  kind?: PetKind;
  coat?: number;
  requestId?: string;
  useStock?: boolean;
  expectedPrice?: number;
  quantity?: number;
}) {
  const read = payload.action === "read";
  if (usePets.getState().busy) return false;
  const ticket = generation;
  // A slow read must not overwrite the result of a later feed or stroke.
  const revision = ++mutations;
  const user = useAccount.getState().user?.id;
  const current = () => ticket === generation && user === useAccount.getState().user?.id;
  if (!read) usePets.setState({ busy: true, error: null });
  try {
    const before = usePets.getState().data;
    // The server checks that the player really stands beside the stray.
    const stray = payload.action === "feed" && !before?.adopted;
    if (!read && payload.action !== "buyFood" && !payload.kind && before?.kind)
      payload.kind = before.kind;
    if (payload.action === "feed" && before?.adopted && (before.foodStock ?? 0) > 0)
      payload.useStock = true;
    const needsPose = stray || payload.action === "buy" || payload.action === "buyFood";
    if (needsPose) await syncGame("pose");
    const send = () =>
      current()
        ? worldRequest<PetSnapshot>("pets", payload)
        : Promise.reject(new Error("Akun berubah."));
    const next = await send().catch(async (error) => {
      // Pose updates are limited to one per second, so a player who just arrived may need another.
      if (!needsPose || !(error instanceof WorldApiError) || error.status !== 422) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1050));
      await syncGame("pose");
      return send();
    });
    if (!current() || revision !== mutations) return false;
    const data = next.enabled ? next : null;
    const care = confirmedCelestialCare(before, data, payload.action, revision);
    usePets.setState({
      data,
      celestialCare: data?.kind === "celestial" ? (care ?? usePets.getState().celestialCare) : null,
    });
    if (!data) {
      if (usePets.getState().panel) usePets.setState({ error: "Fitur pet belum tersedia." });
      return false;
    }
    if (read) return true;
    usePets.setState({ happyAt: performance.now() });
    if (payload.action === "buy" || payload.action === "feed" || payload.action === "buyFood")
      publishKas(data.kas);
    if (payload.action === "buyFood") return true;
    if (stray) {
      if (data.adopted) usePets.setState({ panel: true, view: "care" });
      else useGame.getState().setToast(strayMessage(data));
    }
    const unlocked = data.levels.find((l, i) => l.reached && before && !before.levels[i]?.reached);
    if (payload.action === "buy" || payload.action === "select") {
      if (data.adopted) setPetOut(true);
      useGame
        .getState()
        .setToast(
          data.adopted
            ? data.egg
              ? "Telur " + data.name + " ikut bersamamu!"
              : data.name + " ikut bersamamu!"
            : "Temui Oyen di depan rumahmu di Kampung.",
        );
    } else if (unlocked)
      useGame.getState().setToast(`${data.name} makin sayang! Terbuka: ${unlocked.label}`);
    else if (payload.action === "walk")
      useGame.getState().setToast(`${data.name} senang diajak jalan! Ikatan bertambah.`);
    return true;
  } catch (e) {
    if (!current() || (read && (!usePets.getState().panel || usePets.getState().data)))
      return false;
    const error = e instanceof Error ? e.message : "Belum bisa. Coba lagi.";
    if (usePets.getState().panel) usePets.setState({ error });
    else useGame.getState().setToast(error);
    return false;
  } finally {
    if (current() && !read) usePets.setState({ busy: false });
  }
}

function inPetShop() {
  const {
    playerPos: [x, y, z],
    pendingTeleport,
  } = useGame.getState();
  return !pendingTeleport && y >= 0 && y <= 6 && isPetHouse(x, z);
}

export async function buyPetFood(quantity: number, expectedPrice: number, requestId: string) {
  const { data } = usePets.getState();
  if (
    !inPetShop() ||
    data?.foodStock == null ||
    data.guest ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 99 ||
    expectedPrice !== data.foodPrice ||
    !requestId
  )
    return false;
  return request({ action: "buyFood", quantity, expectedPrice, requestId });
}

// Use the house's regular price quote and receipt. This only adds to storage, never places an item.
export async function buyPetFurniture(
  item: HomeItem,
  quantity: number,
  expectedPrice: number,
  requestId: string,
) {
  const { busy, data } = usePets.getState();
  if (busy || !data || item.category !== "pet" || !inPetShop() || !requestId) return false;
  const ticket = generation;
  const user = useAccount.getState().user?.id;
  const current = () => generation === ticket && useAccount.getState().user?.id === user;
  ++mutations;
  usePets.setState({ busy: true, error: null });
  try {
    const { buyHomeItem, useHomeDesign } = await import("../home/design-store");
    if (!current() || !inPetShop()) return false;
    const ok = await buyHomeItem(item, requestId, expectedPrice, quantity);
    if (!current()) return false;
    const { kas, error } = useHomeDesign.getState();
    if (!ok) throw new Error(error || "Cek saldo dan muat ulang harga perabot.");
    usePets.setState({ data: { ...data, kas } });
    return true;
  } catch (e) {
    if (current())
      usePets.setState({ error: e instanceof Error ? e.message : "Perabot belum bisa dibeli." });
    return false;
  } finally {
    if (current()) usePets.setState({ busy: false });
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

export const petCommand = (
  action: "buy" | "select" | "hatch" | "bath" | "play" | "rest" | "walk",
  kind: PetKind,
  coat?: number,
) => request({ action, kind, ...(action === "buy" && coat != null ? { coat } : {}) });

/** Metres the active pet must follow its owner for the daily walk bond. */
export const WALK_METRES = 300;
const walk = { kind: null as PetKind | null, metres: 0 };
export const walkedMetres = (kind: PetKind) => (walk.kind === kind ? walk.metres : 0);
// shortcut: the server trusts this distance like the other daily care, verify it there if bond gains value.
export function walkPet(metres: number) {
  const { data, busy } = usePets.getState();
  if (!data?.adopted || data.egg || data.walkedToday !== false) return;
  if (walk.kind !== data.kind) Object.assign(walk, { kind: data.kind, metres: 0 });
  walk.metres += metres;
  if (walk.metres < WALK_METRES || busy) return;
  // Start over either way, so a failed request waits for another walk instead of repeating every frame.
  walk.metres = 0;
  void petCommand("walk", data.kind);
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
