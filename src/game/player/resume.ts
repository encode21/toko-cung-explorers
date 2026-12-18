import { inBromo } from "@/game/bromo/model";
import { SPAWN } from "@/game/world/layout";
import { arrive, resetVisit } from "@/game/venues/store";
import { siteAt } from "@/game/venues/layout";
import type { ChannelLease } from "@/services/world/contracts";
import { useGame } from "@/state/game-store";
import { enterGang, isGangPosition } from "@/game/gang/store";
import { enterHome } from "@/game/home/store";
import { isHomeRoom } from "@/game/home/model";
import { isMountainPosition } from "@/game/mountain/model";
import { useDungeon } from "@/game/dungeon/store";
import { useProlog } from "@/game/prolog/store";
import { IN_ROOM_STEPS } from "@/game/prolog/pulang/steps";

let resumedFor: string | null = null;

/**
 * Masuk lagi: put the player back in the last scene/spot the server remembers (it already turned a long
 * absence or an unrebuildable scene into "home"). Once per account per page load; channel switches keep the
 * live position. City spots go through pendingTeleport, which snaps to the nearest walkable point.
 */
export async function applyResume(lease: ChannelLease) {
  const game = useGame.getState(),
    current = game.pendingTeleport ?? game.playerPos;
  const previous = siteAt(current[0], current[2]);
  resetVisit();
  if (lease.visit) {
    resumedFor = lease.playerId;
    arrive(lease.visit);
    return;
  }
  if (previous) game.requestTeleport(previous.returnPoint);
  const r = lease.resume;
  // A Bromo rental and its vehicles belong to one channel only.
  if (inBromo(current[0], current[2]) && r?.scene !== "bromo") game.requestTeleport([...SPAWN]);
  if (!r || (resumedFor === lease.playerId && r.scene !== "bromo")) return;
  resumedFor = lease.playerId;
  if (useDungeon.getState().spawn) return;
  // The prolog places room and gang steps itself.
  const p = useProlog.getState().data;
  if (p?.version === 2 && !p.completedAt && (IN_ROOM_STEPS.has(p.step) || p.step === "gang"))
    return;
  const pos = r.position;
  if (r.scene === "home") {
    enterHome();
    if (pos && isHomeRoom(pos[0], pos[2])) useGame.setState({ pendingTeleport: pos });
  } else if (r.scene === "gang") {
    // shortcut: a player who left while visiting another gang resumes in their own gang.
    if ((await enterGang()) && pos && isGangPosition(pos[0], pos[2]))
      useGame.setState({ pendingTeleport: pos });
  } else if (
    pos &&
    !isMountainPosition(pos[0], pos[2]) &&
    inBromo(pos[0], pos[2]) === (r.scene === "bromo")
  ) {
    useGame.setState({ waypoint: null, pendingTeleport: [pos[0], pos[1], pos[2]] });
  }
}
