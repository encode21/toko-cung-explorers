import { tourRegion } from "../touring/model";
import { ownVehicle } from "../vehicles/runtime";
import { inBromo } from "../bromo/model";
import { siteAt } from "@/game/venues/layout";
import { useEffect, useRef } from "react";
import { useProfile } from "@/identity/profile-store";
import { useSecretQuest } from "@/game/secret/store";
import { useGame } from "@/state/game-store";
import { useChannels } from "@/net/channel-store";
import { tryAutoCompleteQuest } from "./auto-complete";
import { clearGameCore, command, useGameCore } from "./store";
import { POSE_TICK_MS, poseDue } from "./pose-schedule";
/** Private HTTPS state only. Never added to multiplayer presence or broadcasts. */
export function GameCoreRuntime() {
  const id = useProfile((s) => s.profile?.id);
  const previousId = useRef<string | null>(null);
  const snapshot = useGameCore((s) => s.snapshot);
  const busy = useGameCore((s) => s.busy);
  const overlay = useGame((s) => s.overlay);
  const secretOpen = useSecretQuest((s) => s.open);

  useEffect(() => {
    // Hanya clear saat logout / ganti akun — jangan hapus snapshot yang sudah
    // diisi dungeon/hub saat profil baru selesai load.
    if (!id) {
      previousId.current = null;
      clearGameCore();
      return;
    }
    if (previousId.current && previousId.current !== id) clearGameCore();
    previousId.current = id;
    void command("read");
    let live = true;
    let sentAt = -Infinity;
    let saved: readonly number[] | null = null;
    // Save the actual landing, never an unmounted destination or the lobby default.
    let arrived = false;
    const unsubscribe = useGame.subscribe((next, before) => {
      if (before.pendingTeleport && !next.pendingTeleport) arrived = true;
    });
    const timer = window.setInterval(() => {
      const pos = useGame.getState().playerPos;
      // Only a placed, playing avatar is a real pose: the lobby default would overwrite the re-entry spot.
      if (
        useGameCore.getState().snapshot &&
        useChannels.getState().playing &&
        !inBromo(pos[0], pos[2]) &&
        !(tourRegion(pos[0],pos[2]) && ownVehicle()) &&
        !siteAt(pos[0], pos[2]) &&
        !useGame.getState().pendingTeleport &&
        poseDue(performance.now() - sentAt, saved, pos, arrived)
      ) {
        arrived = false;
        sentAt = performance.now();
        void command("pose").then((r) => {
          if (live) saved = r.ok ? pos : null;
        });
      }
    }, POSE_TICK_MS);
    const refresh = window.setInterval(() => void command("read"), 30000);
    return () => {
      live = false;
      unsubscribe();
      clearInterval(timer);
      clearInterval(refresh);
    };
  }, [id]);

  useEffect(() => {
    tryAutoCompleteQuest();
  }, [snapshot, busy, overlay, secretOpen]);

  return null;
}
