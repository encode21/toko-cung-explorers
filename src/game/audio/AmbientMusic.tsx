import { useEffect } from "react";
import { useGame } from "@/state/game-store";
import { useChannels } from "@/net/channel-store";
import { venueAt } from "@/game/showroom/layout";
import { inMonasMuseum } from "@/game/world/expansion-plan";
import { useMusic } from "./music-store";
import { getAudioContext } from "./audio-context";
import { startWorldFeedback } from "./world-feedback";
import { startCityAmbience } from "./city-ambience";
import { setAmbientDucked } from "./ambient-music";
import { setWorldAudioQuiet } from "./audio-manager";
import { preloadTransportSounds, stopTransportSounds } from "./transport-sounds";
import { preloadEngineLayers } from "./engine-layers";
import { preloadRecordedBeds } from "./recorded-beds";
import { useLoader, useTravelScene } from "@/ui/hud/travel-loader";
import { useClub } from "@/game/club/store";
import { useClubYoutubeUi } from "@/game/club/youtube-host";

// The player and the scene can change on different frames during a door transition.
function quietLocation({ playerPos, pendingTeleport }: ReturnType<typeof useGame.getState>) {
  return (
    inMonasMuseum(playerPos) ||
    venueAt(playerPos[0], playerPos[2]) !== null ||
    (pendingTeleport !== null && venueAt(pendingTeleport[0], pendingTeleport[2]) !== null)
  );
}

/** Shared gesture unlock, route cleanup and mobile/background suspension. */
export function AmbientMusic() {
  useEffect(() => {
    const syncVenueMute = () => {
      const club = useClub.getState();
      const travel = useTravelScene.getState();
      const art = (travel.mounted ?? travel.target)?.art;
      const quiet =
        quietLocation(useGame.getState()) ||
        travel.target?.art === "showroom" ||
        travel.mounted?.art === "showroom" ||
        art === "venue" ||
        art === "sword" ||
        art === "gun";
      const quietWorld = quiet || !useChannels.getState().playing || !!useLoader.getState().loader;
      setWorldAudioQuiet(quietWorld);
      if (quietWorld) stopTransportSounds();
      setAmbientDucked(
        quiet || (club.inside && !club.outdoor && useClubYoutubeUi.getState().muted),
      );
    };
    syncVenueMute();
    const unsubscribePosition = useGame.subscribe((state, previous) => {
      if (
        (state.playerPos !== previous.playerPos ||
          state.pendingTeleport !== previous.pendingTeleport) &&
        quietLocation(state) !== quietLocation(previous)
      )
        syncVenueMute();
    });
    const unsubscribeClub = useClub.subscribe((state, previous) => {
      if (state.inside !== previous.inside || state.outdoor !== previous.outdoor) syncVenueMute();
    });
    const unsubscribeMute = useClubYoutubeUi.subscribe((state, previous) => {
      if (state.muted !== previous.muted) syncVenueMute();
    });
    const unsubscribeEntry = useChannels.subscribe((state, previous) => {
      if (state.playing !== previous.playing) syncVenueMute();
    });
    const unsubscribeLoader = useLoader.subscribe((state, previous) => {
      if (Boolean(state.loader) !== Boolean(previous.loader)) syncVenueMute();
    });
    const unsubscribeScene = useTravelScene.subscribe((state, previous) => {
      if (state.mounted !== previous.mounted || state.target !== previous.target) syncVenueMute();
    });
    return () => {
      unsubscribePosition();
      unsubscribeScene();
      unsubscribeLoader();
      unsubscribeEntry();
      unsubscribeClub();
      unsubscribeMute();
      setWorldAudioQuiet(false);
      setAmbientDucked(false);
    };
  }, []);

  useEffect(() => {
    let disposed = false;
    let unlocked = false;
    let pending = false;
    const stopFeedback = startWorldFeedback();
    const stopAmbience = startCityAmbience();
    const unlock = async () => {
      if (pending || disposed || document.hidden) return;
      pending = true;
      try {
        await useMusic.getState().ensureStarted();
      } finally {
        pending = false;
      }
      const ctx = getAudioContext();
      unlocked = ctx?.state === "running";
      if (disposed || document.hidden) {
        useMusic.getState().shutdown();
        void getAudioContext()
          ?.suspend()
          .catch(() => undefined);
      } else if (ctx) {
        void preloadTransportSounds(ctx);
        void preloadEngineLayers(ctx);
        void preloadRecordedBeds(ctx);
      }
    };
    const gesture = (event: Event) => {
      if (!event.isTrusted) return;
      // resume() must run inside the gesture itself; iOS unlocks audio on touchend/click, not pointerdown.
      const ctx = getAudioContext();
      if (ctx && ctx.state !== "running" && ctx.state !== "closed" && !document.hidden)
        void ctx.resume().catch(() => undefined);
      void unlock();
    };
    const gestures = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;
    const visibility = () => {
      if (document.hidden) {
        stopTransportSounds();
        useMusic.getState().shutdown();
        void getAudioContext()
          ?.suspend()
          .catch(() => undefined);
      } else if (unlocked) void unlock();
    };
    for (const name of gestures) window.addEventListener(name, gesture, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    return () => {
      disposed = true;
      stopFeedback();
      stopAmbience();
      stopTransportSounds();
      for (const name of gestures) window.removeEventListener(name, gesture);
      document.removeEventListener("visibilitychange", visibility);
      useMusic.getState().shutdown();
      void getAudioContext()
        ?.suspend()
        .catch(() => undefined);
    };
  }, []);
  return null;
}
