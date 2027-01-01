import { onPakis, PAKIS_SIDE } from "../touring/pakis";
import { arenaGate, returnPoint } from "../arena/gates";
import { inSeribu } from "@/game/seribu/model";
import { inMandalika } from "../mandalika/model";
import { inAirport } from "../airport/model";
import { inBromo } from "../bromo/model";
import { tollTunnel } from "../bromo/toll";
import { ownVehicle } from "../vehicles/runtime";
import { siteAt } from "@/game/venues/layout";
import { hallAt } from "@/game/entertainment/layout";
import { visitArena, recoverVisit, useVisit } from "@/game/venues/store";
import { useLayoutEffect } from "react";
import { useChannels } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { useGame } from "@/state/game-store";
import { useClub, clubTeleport } from "@/game/club/store";
import { useDungeon } from "@/game/dungeon/store";
import { useGang, leaveGang } from "@/game/gang/store";
import { useHome } from "@/game/home/store";
import { useUsaha, exitUsaha } from "@/game/usaha/store";
import { useWarung, exitWarung } from "@/game/warung/store";
import { isMountainPosition } from "@/game/mountain/model";
import { isNiagaRoom, isShowroomRoom, NIAGA_NAME, SHOWROOM_NAME } from "@/game/showroom/layout";
import { PET_DOOR, isPetHouse } from "@/game/pets/layout";
import { exitShowroom } from "@/game/showroom/passage";
import {
  prepareScene,
  startTravelRuntime,
  stopTravelRuntime,
  useTravelScene,
  useLoader,
  travelRequestPending,
  type TravelPlace,
} from "@/ui/hud/travel-loader";

function currentPlace(): TravelPlace {
  const dungeon = useDungeon.getState();
  const rev = dungeon.sceneRevision;
  function place(location: string, art: TravelPlace["art"], title: string) {
    return { key: `${rev}/${location}`, revision: rev, art, title };
  }
  const gate = arenaGate(useChannels.getState().lease?.visit?.venue);
  if (gate) return place("battle/" + gate.key, gate.key, gate.label);
  const instance = dungeon.data?.instance;
  if (instance && instance.realm !== "WORLD")
    return place("dungeon:" + instance.realm, "misi", "Menuju Principal Dungeon");
  if (useClub.getState().inside && !useClub.getState().outdoor)
    return place("club", "klub", "Masuk Cung Underground");
  const shop = useWarung.getState().inside;
  if (shop) return place("warung:" + shop.id, "warung", shop.name);
  const business = useUsaha.getState().inside;
  if (business)
    return place(
      "usaha:" + business,
      "usaha",
      business === "warteg" ? "Masuk warteg" : "Masuk kos",
    );
  if (useHome.getState().inside) return place("home", "rumah", "Masuk rumah");
  const gang = useGang.getState().inside;
  if (gang !== null) return place("gang:" + gang, "gang", "Menuju Gang Kampung");
  const game = useGame.getState(),
    pos = game.pendingTeleport ?? game.playerPos;
  const hall = hallAt(...pos);
  if (hall) return place("hall/" + hall.kind, "venue", "Masuk " + hall.label);
  const site = siteAt(pos[0], pos[2]);
  if (site && (site.sport === "explore" || useVisit.getState().visit?.venue === site.key))
    return place("venue/" + site.key, "venue", site.label);
  if (isPetHouse(pos[0], pos[2])) return place("pets", "showroom", "Masuk Cung Pet House");
  if (isShowroomRoom(pos[0], pos[2]))
    return place("showroom", "showroom", `Masuk ${SHOWROOM_NAME}`);
  if (isNiagaRoom(pos[0], pos[2])) return place("niaga", "showroom", `Masuk ${NIAGA_NAME}`);
  if (inSeribu(pos[0], pos[2])) return place("seribu", "seribu", "Menuju Kepulauan Seribu");
  if (inMandalika(pos[0], pos[2]))
    return place("mandalika", "mandalika", "Menuju Sirkuit Mandalika");
  if (inAirport(pos[0], pos[2]))
    return place("airport", "bandara", "Menuju Bandara Soekarno-Hatta");
  if (inBromo(pos[0], pos[2])) return place("bromo", "bromo", "Menuju Bromo lewat Malang");
  if (isMountainPosition(pos[0], pos[2])) return place("mountain", "gunung", "Menuju Gunung Cung");
  return place("city", "kota", "Menuju kota");
}

export function failWorldEntry() {
  // Returning to entry unmounts the failed boundary and offers the existing retry/channel actions.
  stopTravelRuntime();
  useChannels.setState({ playing: false, sceneReady: false });
  useNet.setState({ connectionError: "Lokasi belum bisa dimuat. Coba masuk kembali." });
}

function recoverLocation() {
  // A failed download must release the input lock. Leave through the existing room exit
  // so its transient state and return position stay consistent with a normal departure.
  const place = currentPlace();
  if (place.art === "kota" || place.art === "misi") {
    failWorldEntry();
    return;
  }
  const arena = arenaGate(useChannels.getState().lease?.visit?.venue);
  if (arena) {
    void visitArena(arena, false);
    return;
  }
  if (place.art === "venue") {
    const g = useGame.getState(),
      p = g.pendingTeleport ?? g.playerPos;
    const hall = hallAt(...p);
    const site = siteAt(p[0], p[2]);
    if (hall) g.requestTeleport(hall.cityReturn);
    else if (site?.sport === "explore") g.requestTeleport(site.returnPoint);
    else recoverVisit();
  } else if (place.art === "warung") exitWarung();
  else if (place.art === "usaha") exitUsaha();
  else if (place.art === "gang") leaveGang();
  else if (place.key.endsWith("/pets")) useGame.getState().requestTeleport([...PET_DOOR]);
  else if (place.art === "showroom") exitShowroom();
  else if (place.art === "klub") {
    useClub.setState({ inside: false, outdoor: false });
    clubTeleport(true);
  } else {
    if (useHome.getState().inside) useHome.setState({ inside: false, leaving: false });
    useGame.getState().requestTeleport([0, 0.83, 12]);
  }
  startTravelRuntime(currentPlace());
  useGame.getState().setToast("Lokasi belum bisa dimuat. Silakan coba lagi.");
}

/** Batch changes made by the individual room and teleport stores into a single destination. */
export function useSceneTravel() {
  const mounted = useTravelScene((s) => s.mounted);
  useLayoutEffect(() => {
    let live = true;
    let scheduled = false;
    let directTeleport = false;
    let tunnel: ReturnType<typeof tollTunnel>;
    startTravelRuntime(currentPlace());
    function reconcile() {
      if (scheduled || !live) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if (!live || !useTravelScene.getState().target || travelRequestPending()) return;
        const place = currentPlace();
        if (useTravelScene.getState().target?.key !== place.key || directTeleport) {
          prepareScene(
            place,
            () => {
              recoverLocation();
              directTeleport = false;
            },
            tunnel,
          );
        }
        tunnel = undefined;
        directTeleport = false;
      });
    }
    const stops = [
      useChannels.subscribe((s, old) => {
        const previous = arenaGate(old.lease?.visit?.venue);
        if (s.lease && previous !== arenaGate(s.lease.visit?.venue)) {
          if (previous) useGame.setState({ pendingTeleport: returnPoint(previous) });
          reconcile();
        }
        if (s.lease && !old.lease && !useTravelScene.getState().target)
          startTravelRuntime(currentPlace());
      }),
      useLoader.subscribe((s, old) => {
        if (s.commit === old.commit) return;
        // On reconnect the canvas can start on the destination before the layout arrives.
        if (s.loader?.mode === "request" && (s.loader.art === "rumah" || s.loader.art === "gang"))
          directTeleport = true;
        reconcile();
      }),
      useWarung.subscribe((s, old) => {
        if (s.inside?.id !== old.inside?.id) reconcile();
      }),
      useUsaha.subscribe((s, old) => {
        if (s.inside !== old.inside) reconcile();
      }),
      useHome.subscribe((s, old) => {
        if (s.inside !== old.inside) reconcile();
      }),
      useGang.subscribe((s, old) => {
        if (s.inside !== old.inside) reconcile();
      }),
      useClub.subscribe((s, old) => {
        if (s.inside !== old.inside || s.outdoor !== old.outdoor) reconcile();
      }),
      useDungeon.subscribe((s, old) => {
        if (
          s.sceneRevision !== old.sceneRevision ||
          s.data?.instance?.realm !== old.data?.instance?.realm
        )
          reconcile();
      }),
      useGame.subscribe((s, old) => {
        const next = s.pendingTeleport ?? s.playerPos,
          before = old.pendingTeleport ?? old.playerPos;
        // A continuous crossing must keep the current Rapier world and the rider's inputs.
        if (
          !s.pendingTeleport &&
          !old.pendingTeleport &&
          onPakis({ x: next[0], z: next[2] }, PAKIS_SIDE) &&
          onPakis({ x: before[0], z: before[2] }, PAKIS_SIDE) &&
          inBromo(next[0], next[2]) !== inBromo(before[0], before[2]) &&
          !travelRequestPending()
        ) {
          const place = currentPlace();
          useTravelScene.setState({ mounted: place, target: place });
          return;
        }
        if (inBromo(next[0], next[2]) !== inBromo(before[0], before[2]) && ownVehicle())
          tunnel = tollTunnel(before, next);
        if (s.pendingTeleport && s.pendingTeleport !== old.pendingTeleport) {
          // Fast travel within a region reuses its mounted geometry. Short ground corrections
          // (steps, dismounts) are part of normal movement and do not interrupt play.
          if (Math.hypot(next[0] - before[0], next[1] - before[1], next[2] - before[2]) >= 12)
            directTeleport = true;
          reconcile();
        } else if (
          inSeribu(next[0], next[2]) !== inSeribu(before[0], before[2]) ||
          inMandalika(next[0], next[2]) !== inMandalika(before[0], before[2]) ||
          inBromo(next[0], next[2]) !== inBromo(before[0], before[2]) ||
          inAirport(next[0], next[2]) !== inAirport(before[0], before[2]) ||
          hallAt(...next) !== hallAt(...before) ||
          siteAt(next[0], next[2]) !== siteAt(before[0], before[2]) ||
          isMountainPosition(next[0], next[2]) !== isMountainPosition(before[0], before[2]) ||
          isShowroomRoom(next[0], next[2]) !== isShowroomRoom(before[0], before[2]) ||
          isPetHouse(next[0], next[2]) !== isPetHouse(before[0], before[2]) ||
          isNiagaRoom(next[0], next[2]) !== isNiagaRoom(before[0], before[2])
        ) {
          reconcile();
        }
      }),
    ];
    return () => {
      live = false;
      stops.forEach((stop) => stop());
      stopTravelRuntime();
    };
  }, []);
  return mounted;
}
