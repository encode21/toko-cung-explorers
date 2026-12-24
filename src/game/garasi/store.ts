import { create } from "zustand";
import { worldRequest, WorldApiError } from "@/services/world/client";
import { useProfile } from "@/identity/profile-store";
import { legacyParking, type ParkingIds, type ParkingLayout } from "./parking-layout";
import { createId } from "@/lib/id";
import { useGame } from "@/state/game-store";
import { mobilityCommand, useMobility } from "@/game/mobility/store";
import type { ShowroomModel } from "@/game/showroom/models";
import type { VehicleKind } from "@/game/vehicles/definitions";
import { canSummon, inBromo } from "@/game/bromo/model";
import { summonSpace } from "@/game/vehicles/summon";
import type { VehicleTuning } from "@/game/vehicles/tuning";
import { inMandalika, onCircuitLand } from "@/game/mandalika/model";
import { isShowroomRoom } from "@/game/showroom/layout";

export type GarasiKind = "car" | "paint" | "jacket" | "helmet";
export interface GarasiItem {
  id: string;
  name: string;
  price: number;
  color: string;
  blurb?: string;
  model?: string;
  trim?: string;
  shape?: "half" | "full";
}
export type ShowroomItem = GarasiItem & { id: ShowroomModel };

export interface GarasiSnapshot {
  catalog: Record<GarasiKind, GarasiItem[]> & {
    showroom?: ShowroomItem[];
    rgbPaintPrice?: number;
    bodyKitPrices?: Record<string, number>;
  };
  garasi: {
    layout?: ParkingLayout | null;
    hasWarung: boolean;
    cash: number | null;
    motor: { id: string; name: string } | null;
    repairs?: Record<string, number>;
    paintByVehicle?: Record<string, string>;
    tuningByVehicle?: Record<string, VehicleTuning>;
    spotName: string;
    owned: {
      kind: GarasiKind | "showroom" | "bodykit";
      itemId: string;
      equipped: boolean;
    }[];
    /** Kendaraan niaga yang sudah dibeli di Cung Niaga; id `niaga:<varian>` untuk dipanggil. */
    niaga?: {
      id: string;
      name: string;
      model: string;
      color: string;
      capacity: number;
      blurb: string;
    }[];
  };
}

export const useGarasi = create<{
  data: GarasiSnapshot | null;
  featured: string | null;
  parkingDraft: ParkingIds | null;
  localParking: ParkingIds | null;
  busy: boolean;
  error: string | null;
}>(() => ({
  data: null,
  featured: null,
  parkingDraft: null,
  localParking: null,
  busy: false,
  error: null,
}));

// Reject incomplete responses before publishing them to the HUD or importing
// a legacy parking order. The garage can retry without losing the saved bays.
function checkedGarage(data: GarasiSnapshot) {
  const { catalog, garasi } = data ?? {};
  const lists = [catalog?.car, catalog?.paint, catalog?.showroom, garasi?.niaga];
  if (
    !catalog ||
    !Array.isArray(garasi?.owned) ||
    garasi.owned.some((item) => !item?.itemId) ||
    lists.some(
      (items) => items != null && (!Array.isArray(items) || items.some((item) => !item?.id)),
    )
  ) {
    throw new Error("Data koleksi belum lengkap. Coba muat ulang garasi.");
  }
  return data;
}

/** Kas usaha purchases (idempotent requestId) and free equip/take-off of owned style. */
export async function garasiCommand(
  action: "read" | "buy" | "equip" | "showroom-read" | "showroom-buy",
  extra: {
    kind?: GarasiKind;
    itemId?: string;
    requestId?: string;
    room?: string;
    connectionId?: string;
  } = {},
) {
  if (useGarasi.getState().busy) return undefined;
  const profileId = useProfile.getState().profile?.id;
  useGarasi.setState({ busy: true, error: null });
  try {
    const data = await worldRequest<GarasiSnapshot>("garasi", {
      action,
      ...(action === "buy" ? { requestId: createId() } : {}),
      ...extra,
    }).then(checkedGarage);
    if (useProfile.getState().profile?.id !== profileId) return undefined;
    useGarasi.setState({ data });
    return data;
  } catch (e) {
    useGarasi.setState({
      error: e instanceof Error ? e.message : "Garasi gagal dimuat.",
    });
    return undefined;
  } finally {
    useGarasi.setState({ busy: false });
  }
}

function cacheParking(profileId: string, slots: ParkingIds) {
  try {
    localStorage.setItem("tc:garage:order:" + profileId, JSON.stringify(slots));
    return true;
  } catch {
    return false;
  }
}

/** Do not import local data before a fresh read for the signed-in player. */
export async function loadGarageParking(capacity: number) {
  const profileId = useProfile.getState().profile?.id;
  // A read started in the phone or workshop may still be settling when the door opens.
  if (useGarasi.getState().busy) {
    await new Promise<void>((resolve) => {
      const unsubscribe = useGarasi.subscribe(({ busy }) => {
        if (!busy) {
          unsubscribe();
          resolve();
        }
      });
    });
  }
  if (!profileId || useProfile.getState().profile?.id !== profileId) return;
  const snapshot = await garasiCommand("read");
  if (useProfile.getState().profile?.id !== profileId) return;
  if (!snapshot) {
    useGarasi.setState({ data: null });
    return;
  }
  const layout = snapshot.garasi.layout;
  const legacy = legacyParking(snapshot, capacity, profileId);
  // Keep the old editor usable while the server is being upgraded.
  useGarasi.setState({ localParking: layout ? null : legacy });
  if (layout?.revision) cacheParking(profileId, layout.slots);
  else if (layout && legacy) await saveGarageParking(legacy);
}

/** Serialize writes, retaining the latest complete arrangement if several drops happen quickly. */
export async function saveGarageParking(slots: ParkingIds) {
  const state = useGarasi.getState();
  if (state.parkingDraft) {
    useGarasi.setState({ parkingDraft: slots });
    return;
  }
  const profileId = useProfile.getState().profile?.id;
  if (!profileId || state.busy || !state.data) return;
  if (!state.data.garasi.layout) {
    const cached = cacheParking(profileId, slots);
    useGarasi.setState({
      localParking: slots,
      error: cached ? "Susunan hanya tersimpan di perangkat ini." : "Susunan belum tersimpan.",
    });
    return;
  }
  let confirmed = state.data;
  let revision = state.data.garasi.layout.revision;
  const sameAccount = () => useProfile.getState().profile?.id === profileId;
  useGarasi.setState({ busy: true, parkingDraft: slots, error: null });
  try {
    while (sameAccount()) {
      const next = useGarasi.getState().parkingDraft;
      const saved = await worldRequest<GarasiSnapshot>("garasi", {
        action: "save-layout",
        revision,
        slots: next,
      }).then(checkedGarage);
      if (!sameAccount()) return;
      if (!saved.garasi.layout?.revision) throw new Error("Susunan garasi belum tersimpan.");
      confirmed = saved;
      revision = saved.garasi.layout.revision;
      if (useGarasi.getState().parkingDraft === next) break;
    }
  } catch (e) {
    if (!sameAccount()) return;
    // A dropped reply might already have committed, or another device might have saved first.
    const fresh = await worldRequest<GarasiSnapshot>("garasi", {
      action: "read",
    })
      .then(checkedGarage)
      .catch(() => null);
    if (!sameAccount()) return;
    if (fresh) confirmed = fresh;
    const current = confirmed.garasi.layout?.slots;
    if (JSON.stringify(current) !== JSON.stringify(useGarasi.getState().parkingDraft)) {
      const conflict = fresh && e instanceof WorldApiError && e.status === 409;
      useGarasi.setState({
        error: conflict
          ? "Susunan terbaru sudah dimuat. Atur lagi jika perlu."
          : "Perubahan belum tersimpan. Coba atur lagi.",
      });
    }
  } finally {
    const layout = confirmed.garasi.layout;
    if (sameAccount() && layout?.revision) cacheParking(profileId, layout.slots);
    useGarasi.setState({
      data: sameAccount() ? confirmed : null,
      busy: false,
      parkingDraft: null,
    });
  }
}

/** Park the motor ("motor") or an owned car beside the player, or at the Garasi spot. */
export async function summonVehicle(vehicle: string, at: "here" | "garasi", model?: VehicleKind) {
  const [x, , z] = useGame.getState().playerPos;
  if (at === "here" && inMandalika(x, z) && !onCircuitLand(x, z)) {
    useGame.getState().setToast("Panggil kendaraan di jalan dekat dermaga atau di sirkuit.");
    return;
  }
  // Off the road every vehicle is refused; past Jemplang only the Raptor is accepted.
  if (inBromo(x, z) && !canSummon(x, z, model ?? "motorcycle")) {
    useGame
      .getState()
      .setToast("Panggil di jalan antara tol dan Pos Jemplang. Jalur pasir khusus jip dan Reptil.");
    return;
  }
  if (at === "here" && isShowroomRoom(x, z)) {
    useGame.getState().setToast("Keluar ke kota untuk memanggil kendaraan.");
    return;
  }
  const summonYaw =
    at === "here" && model && vehicle !== "motor" ? summonSpace.findYaw?.(model) : undefined;
  if (summonYaw === null) {
    useGame
      .getState()
      .setToast("Tidak ada ruang untuk kendaraan. Pindah ke tempat yang lebih lapang.");
    return;
  }
  await mobilityCommand("vehicle-summon", {
    summonVehicle: vehicle,
    summonAt: at,
    summonYaw,
  });
  if (useMobility.getState().error) return; // The mobility store already toasted the reason.
  const game = useGame.getState();
  if (at === "garasi") {
    game.setWaypoint("garasi-parkir");
    game.setToast(
      `Kendaraanmu parkir di ${useGarasi.getState().data?.garasi.spotName ?? "garasi"}.`,
    );
  } else game.setToast("Kendaraanmu sudah parkir di sebelahmu. Tekan Naik.");
}
