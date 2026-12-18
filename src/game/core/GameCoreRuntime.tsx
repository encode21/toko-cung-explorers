import { inBromo } from "../bromo/model";
import { siteAt } from "@/game/venues/layout";
import { useEffect, useRef } from "react";
import { useProfile } from "@/identity/profile-store";
import { useSecretQuest } from "@/game/secret/store";
import { useGame } from "@/state/game-store";
import { useChannels } from "@/net/channel-store";
import { tryAutoCompleteQuest } from "./auto-complete";
import { clearGameCore, command, useGameCore } from "./store";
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
    const timer = window.setInterval(() => {
      // Only a placed, playing avatar is a real pose: the lobby default would overwrite the re-entry spot.
      if (
        useGameCore.getState().snapshot &&
        useChannels.getState().playing &&
        !inBromo(useGame.getState().playerPos[0], useGame.getState().playerPos[2]) &&
        !siteAt(useGame.getState().playerPos[0], useGame.getState().playerPos[2]) &&
        !useGame.getState().pendingTeleport
      )
        void command("pose");
    }, 2500);
    const refresh = window.setInterval(() => void command("read"), 30000);
    return () => {
      clearInterval(timer);
      clearInterval(refresh);
    };
  }, [id]);

  useEffect(() => {
    tryAutoCompleteQuest();
  }, [snapshot, busy, overlay, secretOpen]);

  return null;
}
