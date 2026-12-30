import { restAreas } from "../touring/model";
import { petLanding } from "@/game/pets/layout";
import { inSeribu } from "@/game/seribu/model";
import { seribuResume } from "@/game/seribu/resume";
import { inBromo, post, walkingCheckpoint } from "@/game/bromo/model";
import { besideRoad } from "@/game/bromo/offroad";
import { SPAWN } from "@/game/world/layout";
import { arrive, resetVisit } from "@/game/venues/store";
import { siteAt } from "@/game/venues/layout";
import type { ChannelLease } from "@/services/world/contracts";
import { useGame } from "@/state/game-store";
import { enterGang, isGangPosition } from "@/game/gang/store";
import { enterHome } from "@/game/home/store";
import { isMountainPosition } from "@/game/mountain/model";
import { useDungeon } from "@/game/dungeon/store";
import { useProlog } from "@/game/prolog/store";
import { IN_ROOM_STEPS } from "@/game/prolog/pulang/steps";

let resumedFor: string | null = null;
if (typeof window !== "undefined")
  window.addEventListener("world-account-cleared", () => {
    resumedFor = null;
    // A different account on this tab may have no saved pose to supersede the old landing.
    useGame.setState({ pendingTeleport: null, playerPos: [...SPAWN], waypoint: null });
  });

/**
 * Masuk lagi: restore the scene authorized by the server. Regular channel switches keep the
 * live position. Bromo revalidates the visit on every explicit join, even after a long absence.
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
  if (r.scene === "touring") {
    const stop = restAreas.find(({spawn}) => pos && spawn.every((v,i)=>Math.abs(v-pos[i]!)<.1)) ?? restAreas[0]!;
    useGame.setState({waypoint:null,pendingTeleport:[...stop.spawn]});
  } else if (r.scene === "bromo" && r.checkpoint) {
    useGame.setState({
      waypoint: null,
      pendingTeleport: besideRoad(walkingCheckpoint(pos) ?? post),
    });
  } else if (r.scene === "pets") {
    useGame.setState({ waypoint: null, pendingTeleport: petLanding(pos) });
  } else if (r.scene === "seribu") {
    useGame.setState({ waypoint: null, pendingTeleport: seribuResume(pos) });
  } else if (r.scene === "home") {
    enterHome(pos);
  } else if (r.scene === "gang") {
    // shortcut: a player who left while visiting another gang resumes in their own gang.
    if ((await enterGang()) && pos && isGangPosition(pos[0], pos[2]))
      useGame.setState({ pendingTeleport: pos });
  } else if (
    (r.scene === "city" || r.scene === "bromo") &&
    pos &&
    !inSeribu(pos[0], pos[2]) &&
    !isMountainPosition(pos[0], pos[2]) &&
    inBromo(pos[0], pos[2]) === (r.scene === "bromo")
  ) {
    useGame.setState({ waypoint: null, pendingTeleport: [pos[0], pos[1], pos[2]] });
  }
}
