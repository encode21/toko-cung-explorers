import { tickSummitTracking } from "./leaderboard";
import { useEffect } from "react";
import { useChannels } from "@/net/channel-store";
import { playCrossing } from "./audio";
import {
  CROSSING_MS,
  finishCrossing,
  landHelicopter,
  resetMountainSession,
  useMountain,
} from "./store";

/** Timer lifetime is scoped to the active room, including logout and channel switches. */
export function MountainRuntime() {
  const playing = useChannels((s) => s.playing);
  const room = useChannels((s) => s.lease?.channel);
  const flight = useMountain((s) => s.flight);
  useEffect(() => {
    if (!playing) resetMountainSession();
    return resetMountainSession;
  }, [playing, room]);
  useEffect(() => {
    if (!flight || !playing || flight.arriving) return;
    const stop = !flight.pilot && playCrossing(flight.mode, CROSSING_MS / 1000);
    const timer = window.setTimeout(
      () => (flight.pilot ? landHelicopter(flight) : finishCrossing(flight)),
      Math.max(0, (flight.pilot?.deadline ?? flight.startedAt + CROSSING_MS) - Date.now()),
    );
    return () => {
      window.clearTimeout(timer);
      if (stop) stop();
    };
  }, [flight, playing]);
  useEffect(() => {
    if (!playing) return;
    const tick = () => {
      const state = useMountain.getState();
      tickSummitTracking(state.checkpoint, !!state.flight);
    };
    tick();
    const timer = window.setInterval(tick, 1500);
    return () => window.clearInterval(timer);
  }, [playing, room]);
  return null;
}
