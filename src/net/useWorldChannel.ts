import { localPakisPose } from "@/game/touring/pakis";
import { inBromo } from "@/game/bromo/model";
import { localLrtRider } from "@/game/world/lrt-ride";
import { siteAt } from "@/game/venues/layout";
import { arenaGate } from "@/game/arena/gates";
import { arenaChat, arenaMessage, type ChatLine, type Snapshot } from "@/game/arena/store";
import { sportMessage } from "@/game/venues/sports";
import { RelayChannel } from "./relay";
import { atTrafficHeight } from "@/game/traffic/traffic-math";
import { localGangId } from "@/game/gang/store";
import { isMountainPosition } from "@/game/mountain/model";
import { isPetHouse } from "@/game/pets/layout";
import { isNiagaRoom, isShowroomRoom } from "@/game/showroom/layout";
import { localMountainGear, sanitizeMountainGear } from "@/game/mountain/network-gear";
import { startMinigames } from "@/game/minigames/store";
import {
  handleHorn,
  handleVehicleCrash,
  handleVehicleImpact,
  handleVehiclePose,
  resetVehicles,
} from "@/game/vehicles/runtime";
import { useClub } from "@/game/club/store";
import { handleMissionDrive } from "@/game/missions/runtime";
import { mobilityNow, startMobility } from "@/game/mobility/store";
import {
  missionSessionId,
  startMissions,
  publishMissions,
  handleMissionSnapshot,
  handleMissionCommand,
  handleMissionResult,
} from "@/game/missions/runtime";
import { useEffect, useRef } from "react";
import { realtime as supabase, type WorldChannel as RealtimeChannel } from "@/net/realtime";
import { useKioskQueue } from "@/game/warung/kiosk-queue";
import { connectionId as playerId, renewChannel, useChannels } from "@/net/channel-store";
import { createRoomRecovery } from "./room-recovery";
import type { ChatMessage, RemoteState } from "@/net/net-store";
import { useNet, remoteStates } from "@/net/net-store";
import { useProfile } from "@/identity/profile-store";
import { refreshRemoteProfile, refreshStaleProfiles } from "./profile-sync";
import { useGame } from "@/state/game-store";
import { useGameSettings } from "@/state/game-settings";
import { useLocalAvatar } from "@/state/local-avatar";
import { sharedAvatarModel } from "./avatar-model";
import { validBoat } from "@/game/fleet/crew";
import {
  getLocalNetAnim,
  getLocalParcel,
  getLocalRod,
  getLocalTrophy,
  localBoat,
  localPet,
  localPetFlying,
} from "./local-pose";
import { localSelfie } from "@/game/photo/photo-store";
import type { PlayerProfile } from "@/identity/profile-store";
import {
  handleSocialAction,
  queueSocialHit,
  type SocialAction,
} from "@/game/social/social-actions";
import {
  handleTrafficSnap,
  resetTrafficSync,
  maybePublishTraffic,
  type TrafficSnap,
} from "@/game/traffic/traffic-sync";
import type { VehicleKind } from "@/game/traffic/traffic-math";
import { busPresence, handleBusMessage, publishBus, resetBusSync } from "@/game/world/bus-sync";

/** Live binding to tab connection id (rotates on logout). Account id is profile.id. */
export { playerId, remoteStates };

function receivedPose<T extends { x: number; z: number }>(pose: T) {
  const [x, , z] = useGame.getState().playerPos;
  return localPakisPose(pose, { x, z });
}

// Kiosk queue changes are shared through presence right away.
useKioskQueue.subscribe(() => {
  const channel = getActiveChannel();
  if (channel) void channel.track(presencePayload());
});
useLocalAvatar.subscribe(refreshWorldPresence);
useGameSettings.subscribe((next, prev) => {
  if (next.hiddenKalderaBlades !== prev.hiddenKalderaBlades) refreshWorldPresence();
});

let activeChannel: RealtimeChannel | null = null;
let joinedAt = Date.now();
let activeRoom: string | null = null;
let activeRecovery: ReturnType<typeof createRoomRecovery> | null = null;
/** Retry transport in place; do not unmount the world or reset the player's position. */
export function reconnectWorldChannel() {
  activeRecovery?.retry();
}

export const getActiveChannel = () =>
  activeChannel?.state === "joined" && useNet.getState().connected ? activeChannel : null;
// Bound only while the toll simulation is mounted. Use the relay's sender-stamped traffic event.
export const tollChannel: { receive?: (raw: unknown) => void } = {};
export function refreshWorldPresence() {
  const channel = getActiveChannel();
  if (channel) void channel.track(presencePayload());
}

/**
 * Satu channel realtime per ruangan, dibuat sekali per sesi halaman: posisi
 * pemain (broadcast), roster (presence), dan chat. Channel disimpan di module
 * scope supaya remount komponen 3D tidak memutus koneksi.
 */
function presencePayload() {
  const profile = useProfile.getState().profile;
  const { playerPos, playerYaw, pendingTeleport, sittingBenchId } = useGame.getState();
  const regionPosition = pendingTeleport ?? playerPos;
  return {
    ...busPresence(),
    tollTraffic: !document.hidden && !!tollChannel.receive,
    joinedAt,
    missionSession: missionSessionId(),
    kioskSince: useKioskQueue.getState().since ?? undefined,
    available:
      !document.hidden &&
      !arenaGate(useChannels.getState().lease?.visit?.venue) &&
      localGangId() === null &&
      !(useClub.getState().inside && !useClub.getState().outdoor) &&
      !siteAt(regionPosition[0], regionPosition[2]) &&
      !inBromo(regionPosition[0], regionPosition[2]) &&
      !isMountainPosition(regionPosition[0], regionPosition[2]) &&
      !isShowroomRoom(regionPosition[0], regionPosition[2]) &&
      !isPetHouse(regionPosition[0], regionPosition[2]) &&
      !isNiagaRoom(regionPosition[0], regionPosition[2]),
    name: profile?.displayName ?? useNet.getState().name,
    userId: profile?.id,
    playerId: profile?.id,
    revision: profile?.updatedAt,
    // Arena removes the World pose. The connection still shares its public model.
    avatarModel: sharedAvatarModel(useLocalAvatar.getState()),
    hideKalderaBlade:
      !!profile && useGameSettings.getState().hiddenKalderaBlades.includes(profile.id),
    pose: {
      id: playerId,
      name: profile?.displayName ?? "Pengunjung",
      x: playerPos[0],
      y: playerPos[1],
      z: playerPos[2],
      ry: playerYaw,
      anim: getLocalNetAnim(),
      parcel: getLocalParcel(),
      boat: localBoat,
      selfie: localSelfie(),
      trophy: getLocalTrophy(),
      rod: getLocalRod(),
      seatId: sittingBenchId,
      ...localLrtRider(),
      ...localMountainGear(playerPos),
      gangId: localGangId(),
      pet: localPet,
      petFlying: localPetFlying,
    },
  };
}
function sendOwnSnapshot(channel: RealtimeChannel) {
  if (channel.state !== "joined" || !useNet.getState().connected) return;
  void channel.send({ type: "broadcast", event: "state", payload: presencePayload().pose });
  void channel.track(presencePayload());
  if (!activeRoom?.startsWith("DNG-")) {
    maybePublishTraffic(performance.now(), true);
    publishMissions(true);
  }
}
function validPose(s: RemoteState) {
  return !!s && typeof s.id === "string" && [s.x, s.y, s.z, s.ry].every(Number.isFinite);
}

function joinRoom(room: string) {
  const dungeon = room.startsWith("DNG-");
  if (activeChannel && activeRoom === room) return activeChannel;
  if (activeChannel) {
    const previous = activeChannel;
    activeChannel = null;
    void supabase.removeChannel(previous);
  }

  useNet.setState({ connected: false, connectionError: "" });
  remoteStates.clear();
  useNet.getState().setRoster([]);
  resetTrafficSync();
  resetBusSync();
  resetVehicles();
  const channel = supabase.channel(`world:${room}`, {
    config: { private: true, broadcast: { self: false }, presence: { key: playerId } },
  });
  if (channel instanceof RelayChannel)
    channel.on("broadcast", { event: "sports_state" }, ({ payload }) => {
      if (activeChannel === channel) sportMessage(payload);
    });
  if (channel instanceof RelayChannel)
    channel.on("broadcast", { event: "arena_state" }, ({ payload }) => {
      if (activeChannel === channel) arenaMessage(payload as Snapshot);
    });
  if (channel instanceof RelayChannel)
    channel.on("broadcast", { event: "arena_chat" }, ({ payload }) => {
      if (activeChannel === channel) arenaChat(payload as ChatLine);
    });
  if (channel instanceof RelayChannel)
    channel.on("broadcast", { event: "arena_invite" }, ({ payload }) => {
      if (activeChannel === channel)
        useGame
          .getState()
          .setToast(`${payload.name} mengajakmu main FPS. Buka Peta → Markas Cawang.`);
    });
  activeChannel = channel;
  activeRoom = room;

  channel
    .on("broadcast", { event: "club_changed" }, () => {
      window.dispatchEvent(new Event("club-changed"));
    })
    .on("broadcast", { event: "state" }, ({ payload }) => {
      const s = payload as RemoteState;
      if (validPose(s) && s.id !== playerId)
        remoteStates.set(s.id, {
          ...receivedPose(s),
          boat: validBoat(s.boat, mobilityNow()) ? s.boat : undefined,
          ...sanitizeMountainGear(s, s.x, s.z),
        });
    })
    .on("broadcast", { event: "player_profile_updated" }, ({ payload }) => {
      const p = payload as { userId?: string };
      if (p.userId && useNet.getState().roster.some((r) => r.userId === p.userId))
        useNet
          .getState()
          .roster.filter((r) => r.userId === p.userId)
          .forEach((r) => void refreshRemoteProfile(r.id));
    })
    .on("broadcast", { event: "world_snapshot_request" }, () => sendOwnSnapshot(channel))
    .on(
      "broadcast",
      { event: "mission_snapshot" },
      ({ payload }) => !dungeon && handleMissionSnapshot(payload),
    )
    .on("broadcast", { event: "mission_drive" }, ({ payload }) => handleMissionDrive(payload))
    .on(
      "broadcast",
      { event: "mission_command" },
      ({ payload }) => !dungeon && handleMissionCommand(payload),
    )
    .on(
      "broadcast",
      { event: "mission_result" },
      ({ payload }) => !dungeon && handleMissionResult(payload),
    )
    .on("broadcast", { event: "chat" }, ({ payload }) => {
      const msg = payload as ChatMessage;
      if (msg.from !== playerId) useNet.getState().pushChat(msg);
    })
    .on("broadcast", { event: "social" }, ({ payload }) => {
      if (!dungeon) handleSocialAction(payload as SocialAction);
    })
    .on("broadcast", { event: "vehicle_pose" }, ({ payload }) => handleVehiclePose(payload))
    .on("broadcast", { event: "horn" }, ({ payload }) => !dungeon && handleHorn(payload))
    .on(
      "broadcast",
      { event: "vehicle_impact" },
      ({ payload }) => !dungeon && handleVehicleImpact(payload),
    )
    .on("broadcast", { event: "vehicle_crash" }, ({ payload }) => handleVehicleCrash(payload))
    .on("broadcast", { event: "traffic" }, ({ payload }) => {
      if (dungeon) return;
      if ((payload as { road?: string } | null)?.road === "pakis") tollChannel.receive?.(payload);
      else handleTrafficSnap(payload as TrafficSnap);
    })
    .on("broadcast", { event: "bus" }, ({ payload }) => {
      if (!dungeon) handleBusMessage(payload);
    })
    .on("broadcast", { event: "traffic-hit" }, ({ payload }) => {
      const hit = payload as {
        to: string;
        vx: number;
        vz: number;
        vy?: number;
        kind?: VehicleKind;
      };
      if (
        !dungeon &&
        hit.to === playerId &&
        atTrafficHeight({ x: 0, y: useGame.getState().playerPos[1], z: 0 })
      )
        queueSocialHit(hit.vx, hit.vz, hit.vy ?? 2.1);
    })
    .on("presence", { event: "sync" }, () => {
      if (activeChannel !== channel) return;
      const old = useNet.getState().roster;
      const roster = Object.entries(
        channel.presenceState<
          ReturnType<typeof presencePayload> & { inArena?: boolean; kalderaTier?: number }
        >(),
      ).map(([id, metas]) => {
        const meta = metas.at(-1);
        if (meta?.inArena) remoteStates.delete(id);
        else if (meta?.pose && validPose(meta.pose) && !remoteStates.has(id) && id !== playerId)
          remoteStates.set(id, {
            ...receivedPose(meta.pose),
            boat: validBoat(meta.pose.boat, mobilityNow()) ? meta.pose.boat : undefined,
            ...sanitizeMountainGear(meta.pose, meta.pose.x, meta.pose.z),
          });
        const previous = old.find((p) => p.id === id && p.userId === meta?.userId);
        return {
          ...previous,
          id,
          // Always replace the old override, including when the player returns to Bawaan.
          avatarModel: sharedAvatarModel(meta?.avatarModel),
          ...(meta?.missionSession ? { missionSession: meta.missionSession } : {}),
          joinedAt: meta?.joinedAt ?? Number.MAX_SAFE_INTEGER,
          available: meta?.available !== false,
          tollTraffic: meta?.tollTraffic === true,
          inArena: meta?.inArena === true,
          kalderaTier:
            id !== playerId && meta?.hideKalderaBlade === true ? 0 : (meta?.kalderaTier ?? 0),
          busScene: typeof meta?.busScene === "string" ? meta.busScene : "",
          busClaim: typeof meta?.busClaim === "string" ? meta.busClaim : undefined,
          busTripScene: typeof meta?.busTripScene === "string" ? meta.busTripScene : undefined,
          kioskSince: typeof meta?.kioskSince === "number" ? meta.kioskSince : undefined,
          ...(meta?.userId ? { userId: meta.userId } : {}),
          name: previous?.name ?? "Pengunjung",
        };
      });
      useNet.getState().setRoster(roster);
      for (const id of remoteStates.keys())
        if (!roster.some((p) => p.id === id)) remoteStates.delete(id);
      refreshStaleProfiles(roster, playerId);
      if (!dungeon) maybePublishTraffic(performance.now(), true);
      if (!dungeon) publishBus(true);
    })
    .subscribe((status, err) => {
      if (activeChannel !== channel) return;
      if (status !== "SUBSCRIBED") console.warn("[multiplayer]", status, err?.message);
      useNet.setState({
        connected: status === "SUBSCRIBED",
        connectionError:
          status === "SUBSCRIBED"
            ? ""
            : status === "CHANNEL_ERROR"
              ? "Multiplayer belum tersedia. Coba sambungkan ulang."
              : status === "TIMED_OUT"
                ? "Sambungan multiplayer terlalu lama. Coba lagi."
                : `Koneksi multiplayer terputus${err ? ` (${err.message})` : ""}. Menyambungkan kembali…`,
      });
      if (status === "SUBSCRIBED") {
        activeRecovery?.connected();
        // A reconnected peer rejoins behind the uninterrupted host, preventing stale takeover.
        joinedAt = Date.now();
        remoteStates.clear();
        resetTrafficSync();
        resetBusSync();
        resetVehicles();
        void channel.track(presencePayload());
        void useProfile.getState().load();
        void channel.send({
          type: "broadcast",
          event: "world_snapshot_request",
          payload: { from: playerId },
        });
      } else {
        useNet.getState().setRoster([]);
        remoteStates.clear();
        resetTrafficSync();
        resetBusSync();
        resetVehicles();
        // CLOSED does not auto-rejoin. Error/timeout give the SDK time to recover first.
        activeRecovery?.schedule(status === "CLOSED" ? 0 : 8000);
      }
    });

  return channel;
}

export function useWorldChannel(room: string, name: string, profile?: PlayerProfile | null) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const authorizedRoom = useChannels((s) => s.lease?.channel);
  const accountId = profile?.id;

  useEffect(() => {
    if (!authorizedRoom || authorizedRoom !== room || !accountId) return;
    let disposed = false;
    const recovery = createRoomRecovery({
      current: () =>
        !disposed && useChannels.getState().lease?.channel === room && !useChannels.getState().busy,
      connected: () => !!getActiveChannel(),
      online: () => navigator.onLine !== false,
      authorize: renewChannel,
      reconnect: async () => {
        const previous = activeChannel;
        activeChannel = null;
        activeRoom = null;
        // The SDK caches channels by topic: await removal before creating the replacement.
        if (previous) await supabase.removeChannel(previous);
        if (
          !disposed &&
          useChannels.getState().lease?.channel === room &&
          !useChannels.getState().busy
        )
          channelRef.current = joinRoom(room);
      },
    });
    activeRecovery = recovery;
    channelRef.current = joinRoom(room);
    const dungeon = room.startsWith("DNG-");
    const stopMobility = dungeon ? () => {} : startMobility();
    const stopMinigames = dungeon ? () => {} : startMinigames();
    const stopMissions = dungeon ? () => {} : startMissions(room);
    const refresh = () => {
      const channel = channelRef.current;
      if (!document.hidden && !getActiveChannel()) recovery.retry();
      if (channel && useNet.getState().connected) {
        void channel.track(presencePayload());
        if (!document.hidden)
          void channel.send({
            type: "broadcast",
            event: "world_snapshot_request",
            payload: { from: playerId },
          });
      }
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    // City simulation is unmounted in the mountain. Hand its authority to a peer
    // whose city is active; the separate mobility heartbeat still permits mountain carry.
    const stopLocationAvailability = useGame.subscribe((next, previous) => {
      const after = next.pendingTeleport ?? next.playerPos;
      const before = previous.pendingTeleport ?? previous.playerPos;
      if (
        siteAt(after[0], after[2]) !== siteAt(before[0], before[2]) ||
        inBromo(after[0], after[2]) !== inBromo(before[0], before[2]) ||
        isMountainPosition(after[0], after[2]) !== isMountainPosition(before[0], before[2]) ||
        isShowroomRoom(after[0], after[2]) !== isShowroomRoom(before[0], before[2]) ||
        isPetHouse(after[0], after[2]) !== isPetHouse(before[0], before[2]) ||
        isNiagaRoom(after[0], after[2]) !== isNiagaRoom(before[0], before[2])
      )
        refresh();
    });
    const stopClubAvailability = useClub.subscribe((next, previous) => {
      if ((next.inside && !next.outdoor) !== (previous.inside && !previous.outdoor)) refresh();
    });
    return () => {
      disposed = true;
      recovery.dispose();
      if (activeRecovery === recovery) activeRecovery = null;
      stopMobility();
      stopMinigames();
      stopMissions();
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      stopClubAvailability();
      stopLocationAvailability();
      const channel = channelRef.current;
      if (activeChannel === channel) {
        activeChannel = null;
        activeRoom = null;
        remoteStates.clear();
        useNet.getState().setConnected(false);
        useNet.getState().setRoster([]);
        resetTrafficSync();
        resetBusSync();
        resetVehicles();
        if (channel) void supabase.removeChannel(channel);
      }
    };
  }, [room, authorizedRoom, accountId]);

  // Nama yang diganti saat sesi berjalan tetap tersinkron ke roster.
  useEffect(() => {
    if (activeChannel && useNet.getState().connected) {
      void activeChannel.track(presencePayload());
      if (profile)
        void activeChannel.send({
          type: "broadcast",
          event: "player_profile_updated",
          payload: { playerId, userId: profile.id, revision: profile.updatedAt },
        });
    }
  }, [name, profile]);

  return channelRef;
}

export type ChatSendResult = { ok: true } | { ok: false; error: string };

/** Add a local message only after the current room transport accepts it. */
export async function sendChat(
  channel: RealtimeChannel | null,
  name: string,
  text: string,
): Promise<ChatSendResult> {
  const value = text.trim().slice(0, 200);
  if (!value) return { ok: false, error: "Tulis pesan terlebih dahulu." };
  if (!channel || channel.state !== "joined" || !useNet.getState().connected)
    return { ok: false, error: "Chat belum tersambung. Coba lagi setelah terhubung." };
  const msg: ChatMessage = {
    id: `${playerId}-${Date.now()}`,
    from: playerId,
    name,
    text: value,
    at: Date.now(),
  };
  try {
    const status = await channel.send({ type: "broadcast", event: "chat", payload: msg });
    if (status !== "ok") return { ok: false, error: "Pesan belum terkirim. Coba lagi." };
    if (msg.from !== playerId || channel.state !== "joined" || !useNet.getState().connected)
      return { ok: false, error: "Koneksi chat berubah. Coba lagi setelah terhubung." };
    useNet.getState().pushChat(msg);
    return { ok: true };
  } catch {
    return { ok: false, error: "Pesan belum terkirim. Coba lagi." };
  }
}
