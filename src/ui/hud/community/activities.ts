import { inSeribu } from "@/game/seribu/model";
import { useHud } from "@/state/hud-store";
import { useGame } from "@/state/game-store";
import { useChannels, connectionId, joinChannel } from "@/net/channel-store";
import { useMobility, mobilityAvailable } from "@/game/mobility/store";
import { vehicleFor } from "@/game/vehicles/model";
import { useGang, busToGangBlocked } from "@/game/gang/store";
import { useHome, enterHome, leaveHome } from "@/game/home/store";
import type { Layout } from "@/game/home/design";
import { useWarung, enterWarung, exitWarung } from "@/game/warung/store";
import { useProlog } from "@/game/prolog/store";
import { inMandalika } from "@/game/mandalika/model";
import { inBromo } from "@/game/bromo/model";
import { inAirport } from "@/game/airport/model";
import { isPetHouse } from "@/game/pets/layout";
import { isNiagaRoom, isShowroomRoom } from "@/game/showroom/layout";
import { useBusRide } from "@/game/world/bus-ride";
import { useCommunity, community, refreshInbox, type Invitation } from "@/game/social/community";
import type { WaypointId } from "@/game/navigation/map-destinations";

export function guide(id: WaypointId, hint: string) {
  if (useHome.getState().inside || useWarung.getState().inside)
    throw new Error("Keluar ke jalan dulu untuk mulai.");
  useGame.getState().setWaypoint(id);
  useGame.getState().setToast(hint);
  useHud.getState().setSheet(null);
}

function requireWalking() {
  const g = useGame.getState();
  const [x, , z] = g.playerPos;
  const m = useMobility.getState();
  const prolog = useProlog.getState().data;
  if (
    useHome.getState().inside ||
    g.inside ||
    useBusRide.getState().riding ||
    !mobilityAvailable() ||
    vehicleFor(m.vehicles ?? [], connectionId) ||
    m.flying ||
    m.carries.some((p) => p.carrier === connectionId || p.passenger === connectionId) ||
    inSeribu(x, z) ||
    inMandalika(x, z) ||
    inBromo(x, z) ||
    inAirport(x, z) ||
    isPetHouse(x, z) ||
    isNiagaRoom(x, z) ||
    isShowroomRoom(x, z) ||
    busToGangBlocked() ||
    (prolog?.version === 2 && !prolog.completedAt)
  )
    throw new Error("Selesaikan kegiatanmu dan berjalan kaki di kota atau kampung dulu.");
}

export async function switchRoom(room: string) {
  requireWalking();
  if (useGang.getState().inside) throw new Error("Kembali ke kota dulu untuk pindah channel.");
  useHud.getState().setSheet(null);
  await joinChannel(room);
  if (useChannels.getState().lease?.channel === room)
    useGame.getState().setToast("Buka Bareng untuk melanjutkan.");
}

export async function acceptVisit(i: Invitation) {
  requireWalking();
  const dest = await community<{
    shop?: number;
    layout?: Layout & { level: number };
    address: string;
  }>("accept", { id: i.id });
  requireWalking();
  if (dest.layout) enterHome(null, { player: i.player, layout: dest.layout });
  else if (!dest.shop || !(await enterWarung(dest.shop)))
    throw new Error(useWarung.getState().error || "Warung belum bisa dikunjungi.");
  useCommunity.setState({ visit: { id: i.id, shop: dest.shop ?? null }, tab: "people" });
  useHud.getState().setSheet(null);
  useGame.getState().setToast(`${dest.address} · Kirim salam lewat Bareng → Teman.`);
  void refreshInbox().catch(() => {});
}

export function returnFromVisit() {
  const visit = useCommunity.getState().visit;
  if (!visit) return;
  useCommunity.setState({ visit: null });
  if (useHud.getState().sheet === "community") useHud.getState().setSheet(null);
  if (visit.shop && useWarung.getState().inside?.id === visit.shop) exitWarung();
  else if (useHome.getState().guest) void leaveHome();
  void community("decline", { id: visit.id }).catch(() => {});
}
