import { inSeribu, SERIBU_DOCK } from "../seribu/model";
import { useBromoTrip } from "@/game/bromo/trip";
import { inMandalika, MANDALIKA_DOCK } from "../mandalika/model";
import { AIRPORT_ENTRY, inAirport } from "@/game/airport/model";
import { inBromo, post } from "@/game/bromo/model";
import { besideRoad } from "@/game/bromo/offroad";
import { nearestRest, tourRegion } from "@/game/touring/model";
import { siteAt } from "@/game/venues/layout";
import { isGangPosition, useGang } from "@/game/gang/store";
import { isMountainPosition, mountainRespawn } from "@/game/mountain/model";
import { resetMountainSession, useMountain } from "@/game/mountain/store";
import { create } from "zustand";
import { connectionId, useChannels } from "@/net/channel-store";
import { useMobility, mobilityCommand } from "@/game/mobility/store";
import { useDungeon } from "@/game/dungeon/store";
import { useClub, clubCommand, stopDanceOnMove } from "@/game/club/store";
import { closeFishing } from "@/game/fishing/store";
import { useWorldEditor } from "@/game/editor/store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useControls } from "./control-state";
import { useTouchDrive } from "./touch-drive";
import { SPAWN, type Vec3 } from "@/game/world/layout";

export const useRecovery = create(() => ({ busy: false }));

/** World recovery keeps the existing lease and asks the server to release shared activities first. */
export async function returnToSpawn(
  bromoCheckpoint?: Vec3,
  mapTarget?: readonly [number, number, number],
) {
  if (
    useRecovery.getState().busy ||
    !!useMountain.getState().flight ||
    useMobility.getState().busy ||
    !useChannels.getState().playing ||
    !useControls.getState().playerReady ||
    useDungeon.getState().data?.instance ||
    useDungeon.getState().transition ||
    useWorldEditor.getState().mode === "EDITOR" ||
    useGame.getState().pendingTeleport
  )
    return;
  const room = useChannels.getState().lease?.channel;
  const current = () =>
    useChannels.getState().playing &&
    useChannels.getState().lease?.channel === room &&
    !useDungeon.getState().data?.instance;
  useRecovery.setState({ busy: true });
  try {
    const pair = useMobility
      .getState()
      .carries.find((p) => p.carrier === connectionId || p.passenger === connectionId);
    if (pair) {
      await mobilityCommand("release", { id: pair.id });
      if (!current()) return;
      if (
        useMobility
          .getState()
          .carries.some((p) => p.carrier === connectionId || p.passenger === connectionId)
      )
        throw new Error(useMobility.getState().error || "Gendong belum terlepas. Coba Spawn lagi.");
    }
    if (useMobility.getState().flying) {
      await mobilityCommand("flight", { enabled: false });
      if (!current()) return;
      if (useMobility.getState().flying)
        throw new Error(useMobility.getState().error || "Terbang belum berhenti. Coba Spawn lagi.");
    }
    if (useClub.getState().inside) {
      await clubCommand("exit");
      if (!current()) return;
      if (useClub.getState().inside)
        throw new Error(useClub.getState().error || "Belum bisa keluar dari venue. Coba lagi.");
    }
    if (!current()) return;
    // A new invitation may arrive while an asynchronous venue exit is finishing.
    if (
      useMobility.getState().flying ||
      useMobility
        .getState()
        .carries.some((p) => p.carrier === connectionId || p.passenger === connectionId)
    )
      throw new Error("Interaksi baru sedang aktif. Coba Spawn lagi.");
    useMountain.getState().stowFlashlight();
    closeFishing();
    stopDanceOnMove();
    useTouchDrive.getState().reset();
    useControls.setState({ jumpQueued: false });
    useMobility.setState({ vertical: 0 });
    useHud.getState().setSheet(null);
    useHud.setState({ principalPanel: null });
    useGame.setState({ sitting: false, sittingBenchId: null, overlay: "none", nearby: null });
    const position = useGame.getState().playerPos;
    if (mapTarget) {
      if (useGang.getState().inside !== null && !isGangPosition(mapTarget[0], mapTarget[2]))
        useGang.setState({ inside: null, customize: false, cityLot: null });
      if (
        isMountainPosition(position[0], position[2]) !==
        isMountainPosition(mapTarget[0], mapTarget[2])
      )
        resetMountainSession();
      useGame.setState({ waypoint: null, pendingTeleport: [...mapTarget], mapSpawn: true });
      return;
    }
    if (inSeribu(position[0], position[2])) {
      useGame.getState().requestTeleport([...SERIBU_DOCK.spawn]);
      return;
    }
    if (inMandalika(position[0], position[2])) {
      useGame.getState().requestTeleport([...MANDALIKA_DOCK.spawn]);
      return;
    }
    if (inAirport(position[0], position[2])) {
      useGame.getState().requestTeleport([...AIRPORT_ENTRY]);
      return;
    }
    if (inBromo(position[0], position[2])) {
      const vehicleId = useBromoTrip.getState().vehicleId;
      const p = useMobility
        .getState()
        .vehicles?.find((v) => v.id === vehicleId && inBromo(v.pose.x, v.pose.z))?.pose;
      useGame
        .getState()
        .requestTeleport(
          bromoCheckpoint
            ? besideRoad(bromoCheckpoint)
            : p
              ? besideRoad([p.x + 3 * Math.cos(p.yaw), p.y + 1.5, p.z - 3 * Math.sin(p.yaw)])
              : [...post],
        );
      return;
    }
    if (tourRegion(position[0], position[2])) {
      const rest = nearestRest(position[0], position[2]);
      useGame.getState().requestTeleport([...rest.spawn]);
      useGame.getState().setToast(`Kamu di ${rest.label}. Panggil kendaraanmu untuk lanjut.`);
      return;
    }
    const site = siteAt(position[0], position[2]);
    if (site) {
      useGame.getState().requestTeleport(site.spawn);
      return;
    }
    const mountain = isMountainPosition(position[0], position[2]);
    // Read before the teleport, which leaves the kampung.
    const kampung = useGang.getState().inside !== null;
    useGame
      .getState()
      .requestTeleport(mountain ? mountainRespawn(useMountain.getState().checkpoint) : [...SPAWN]);
    useGame
      .getState()
      .setToast(
        mountain
          ? "Kembali ke pos pendakian terakhir."
          : kampung
            ? "Kembali ke kota."
            : "Kembali ke titik spawn.",
      );
  } catch (error) {
    if (current())
      useGame
        .getState()
        .setToast(error instanceof Error ? error.message : "Belum bisa kembali ke spawn.");
  } finally {
    useRecovery.setState({ busy: false });
  }
}
