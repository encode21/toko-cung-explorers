import { create } from "zustand";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { enterGang, useGang } from "@/game/gang/store";
import { BACK_DOOR_Z, hasGarden, yardPosition } from "@/game/kebun/model";
import { useProlog } from "@/game/prolog/store";
import { canLeaveHome, HOME_SPOTS, homeRoom, homeWorld, insideHomeBounds } from "./model";
import { useWarung } from "@/game/warung/store";
import type { Layout } from "./design";
import { showGuestLayout, loadHomeDesign, useHomeDesign, stopDesign } from "./design-store";
import { deviceOn, homeInteractions } from "./interaction-layout";
import { blockedByPlayer } from "./design";
import { insideLoftWall } from "./loft-rooms";
import { CITY_GANG_GATE, cityHalteArrival } from "@/game/gang/model";
import type { Site } from "@/game/venues/layout";
import {
  beginTravelRequest,
  LOADER_TIMEOUT_MS,
  travelRequestCurrent,
  finishTravelRequest,
  cancelTravelRequest,
} from "@/ui/hud/travel-loader";

const POWER_KEY = "tokocung-home-power";

// shortcut: saved per device and hidden from guests, move to the home API when friends should see it.
function savedPower() {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(POWER_KEY) ?? "[]");
    return new Set<string>(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set<string>();
  }
}

export const useHome = create(() => ({
  inside: false,
  guest: null as string | null,
  windowOpen: false,
  tvOn: false,
  powered: new Set<string>(),
  leaving: false,
}));

useHome.subscribe((home, previous) => {
  if (previous.guest && previous.inside && !home.inside) {
    useHomeDesign.setState(useHomeDesign.getInitialState());
    if (home.guest) useHome.setState({ guest: null });
  }
});

export function setPower(ids: readonly string[], on: boolean) {
  const { guest, powered: current } = useHome.getState();
  const powered = new Set(current);
  const defaults = homeInteractions(useHomeDesign.getState()).normallyLit;
  for (const id of ids)
    if (on !== defaults.has(id)) powered.add(id);
    else powered.delete(id);
  useHome.setState({ powered });
  // Switching a friend's lamp stays a visit-only effect.
  if (!guest)
    try {
      localStorage.setItem(POWER_KEY, JSON.stringify([...powered]));
    } catch {
      // Storage can be blocked or full; the lamp still works for this visit.
    }
}

export function togglePower(id: string) {
  const defaults = homeInteractions(useHomeDesign.getState()).normallyLit;
  const on = !deviceOn(useHome.getState().powered, id, defaults.has(id));
  setPower([id], on);
  return on;
}

export function enterHome(
  resume?: [number, number, number] | null,
  guest?: { player: string; layout: Layout & { level: number } },
) {
  const request = beginTravelRequest(
    "Masuk rumah",
    guest ? "Berkunjung ke rumah teman" : "Pulang dulu, istirahat sebentar",
    "rumah",
    900,
  );
  useHud.getState().setSheet(null);
  useGang.setState({ inside: null, customize: false, board: false });
  const level =
    useWarung.getState().data?.warung?.level ?? useGang.getState().ownHouse?.warung?.level ?? 1;
  stopDesign();
  const loaded = guest
    ? Promise.resolve(showGuestLayout(guest.layout))
    : loadHomeDesign(level, LOADER_TIMEOUT_MS - 1000);
  useHome.setState({
    inside: true,
    guest: guest?.player ?? null,
    tvOn: false,
    powered: guest ? new Set() : savedPower(),
  });
  useGame.setState({ waypoint: null, pendingTeleport: homeWorld(HOME_SPOTS.spawn) });
  // Build the room and its colliders once, from the final layout, under the travel cover.
  void loaded.then(() => {
    if (!travelRequestCurrent(request)) return;
    const s = useHomeDesign.getState();
    if (s.error) useGame.getState().setToast("Perabot belum bisa dimuat. Coba lagi di Atur rumah.");
    // Don't resume on a missing loft or inside newly placed furniture.
    if (
      resume &&
      s.ready &&
      insideHomeBounds(resume, homeRoom(s.level)) &&
      !insideLoftWall(s.level, resume) &&
      !s.placements.some((p) => blockedByPlayer(p, resume, s.level))
    )
      useGame.setState({ pendingTeleport: resume });
    finishTravelRequest(request);
  });
}
/** Stop outside the venue. The regular gate interaction still handles ticket payment and entry. */
export function travelToCourt(site: Site) {
  const home = useHome.getState();
  if (
    home.guest ||
    !home.inside ||
    home.leaving ||
    !site.courts ||
    !canLeaveHome(useProlog.getState().data)
  )
    return;
  const request = beginTravelRequest("Menuju " + site.label, "Beli tiket di gerbang", "kota", 900);
  useHud.getState().setSheet(null);
  useHome.setState({ inside: false });
  useGame.setState({ waypoint: null, pendingTeleport: site.returnPoint, nearby: null });
  finishTravelRequest(request);
}

/** The door opens onto the player's own teras (gang arrival defaults to the own house). */
export async function leaveHome(destination: "front" | "garden" = "front") {
  if (useHome.getState().leaving) return;
  if (!canLeaveHome(useProlog.getState().data)) {
    useGame.getState().setToast("Selesaikan tugas prolog sebelum keluar rumah.");
    return;
  }
  const guest = useHome.getState().guest;
  if (guest) useGame.getState().setSitting(false);
  useHome.setState({ leaving: true });
  let request = beginTravelRequest(
    "Keluar rumah",
    destination === "garden" ? "Menuju kebun belakang" : "Menuju gang kampung",
    "gang",
    900,
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // Ignore a late destination response after the eight-second city fallback.
    const entered = await Promise.race([
      enterGang(undefined, guest ? { playerId: guest } : {}, request).catch(() => false),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), 8000);
      }),
    ]);
    clearTimeout(timer);
    if (!travelRequestCurrent(request)) return;
    if (entered && useGang.getState().inside !== null) {
      const data = useGang.getState().data;
      if (destination === "garden" && data && hasGarden(data)) {
        useGame.setState({ pendingTeleport: yardPosition(data, 0, BACK_DOOR_Z - 1.1) });
      }
      useHome.setState({ inside: false, guest: null });
    } else {
      cancelTravelRequest(request);
      request = beginTravelRequest("Kembali ke kota", "Menuju Gerbang Kampung", "kota", 700);
      const gate = useGang.getState().data?.layout.gate ?? CITY_GANG_GATE;
      useHome.setState({ inside: false, guest: null });
      useGang.setState({ inside: null });
      useGame.setState({ waypoint: null, pendingTeleport: cityHalteArrival(gate) });
    }
    finishTravelRequest(request);
  } finally {
    clearTimeout(timer);
    useHome.setState({ leaving: false });
  }
}
