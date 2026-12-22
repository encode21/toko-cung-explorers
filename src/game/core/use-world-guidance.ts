import { SHOWROOM_WAYPOINT } from "@/game/showroom/layout";
import { isMountainPosition, MOUNTAIN_HELIPAD } from "@/game/mountain/model";
import { truckRouteTarget } from "@/game/missions/truck-model";
import { useMissionFocus } from "@/state/mission-focus";
import { useMissions } from "@/game/missions/store";
import { missionInteraction } from "@/game/missions/runtime";
import { mapDestination } from "@/game/navigation/map-destinations";
import { useClub } from "@/game/club/store";
import { useDailyTarget } from "@/game/daily/use-daily-target";
import { useDungeon } from "@/game/dungeon/store";
import { useGame } from "@/state/game-store";
import { useGameCore } from "./store";
import { questGuidanceTarget, type GuidanceTarget } from "./quest-guidance";
import { useTownEvents, useTownEventTarget } from "@/game/town-events/store";
import { focusedActivity } from "@/game/town-events/model";
import { useActivityFocus } from "@/game/town-events/focus";
import { DUNGEON_ENABLED } from "@/game/dungeon/availability";
import { useOjek } from "@/game/ojek/store";
import { useGang } from "@/game/gang/store";
import { useHome } from "@/game/home/store";
import { useHomeDesign } from "@/game/home/design-store";
import { useMobility } from "@/game/mobility/store";
import { trackedSelfOrder, useDelivery } from "@/game/delivery/store";
import { useWarung } from "@/game/warung/store";
import { gangExitGuide } from "@/game/gang/model";
import type { Objective } from "./types";
import { useEasyJobs } from "@/game/easyjobs/store";
import { kuliGuidancePosition } from "@/game/easyjobs/model";

/** Jelajah / SHOW_WAYPOINT destination → same ground-arrow target shape as quests. */
export function exploreWaypointTarget(waypoint: string | null | undefined): GuidanceTarget | null {
  if (!waypoint) return null;
  const zone = mapDestination(waypoint);
  if (!zone) return null;
  const [x, y, z] = zone.position;
  if (![x, y, z].every(Number.isFinite)) return null;
  return { objective: null, position: [x, y, z], realm: "WORLD" };
}

/**
 * Ground guidance target.
 * Active dungeon instance keeps quest/dungeon steps; otherwise an explicit Jelajah
 * waypoint wins so explore arrows match the copy in the Jelajah panel.
 */
export function useWorldGuidanceTarget(questOnly = false): GuidanceTarget | null {
  const underground = useClub((s) => s.inside && !s.outdoor);
  const snapshot = useGameCore((s) => s.snapshot);
  const dungeon = useDungeon((s) => s.data);
  const trackDungeonEntrance = useDungeon((s) => s.tracked);
  const daily = useDailyTarget();
  const focus = useMissionFocus((s) => s.source);
  useMissions((s) => s.session.active);
  const mission = missionInteraction();
  useOjek((s) => s.data?.ojek.job);
  useOjek((s) => s.data?.ojek.order);
  useOjek((s) => s.picked);
  const waypoint = useGame((s) => s.waypoint);
  useMobility((s) => (waypoint === "prolog-motor" ? s.vehicles : null));
  useWarung((s) => (waypoint === "prolog-serve" ? s.lots : null));
  useWarung((s) =>
    waypoint === "prolog-serve" ? s.data?.lotMarket?.find((offer) => offer.mine)?.lot : null,
  );
  // The delivery arrow moves from the parcel to the customer without a new waypoint ID.
  useWarung((s) => (waypoint === "delivery-target" ? s.data?.delivery?.orders : null));
  const deliveryPiles = useDelivery((s) => (waypoint === "delivery-target" ? s.piles : null));
  useDelivery((s) => (waypoint === "delivery-target" ? s.activeSelfOrderId : null));
  const townEvent = useTownEventTarget();
  const kuli = useEasyJobs((s) => s.kuli);
  const events = useTownEvents((s) => s.events);
  const selected = useActivityFocus((s) => s.selected);
  const activity = focusedActivity(events, !!kuli, selected);
  const inGang = useGang((s) => s.inside !== null);
  const gangLayout = useGang((s) => s.data?.layout);
  const inHome = useHome((s) => s.inside);
  // The active waypoint ID survives loading or rearranging the house.
  useHomeDesign((s) => (inHome && waypoint?.startsWith("prolog-home-") ? s.level : null));
  useHomeDesign((s) => (inHome && waypoint === "prolog-home-bed" ? s.placements : null));
  const showroomFromMountain = useGame(
    (s) => s.waypoint === SHOWROOM_WAYPOINT && isMountainPosition(s.playerPos[0], s.playerPos[2]),
  );
  const objective = daily?.objective;
  const dailyTarget =
    objective?.position &&
    (objective.targetId || objective.navigationTargetId) &&
    (DUNGEON_ENABLED ||
      (objective.realm !== "DUNGEON" &&
        objective.type !== "DUNGEON_ENTERED" &&
        objective.type !== "DUNGEON_OBJECTIVE"))
      ? {
          objective: {
            ...objective,
            targetId: objective.targetId ?? objective.navigationTargetId,
          } as Objective,
          position: objective.position,
          realm: "WORLD" as const,
        }
      : null;
  const optionalTarget = mission
    ? {
        objective: null,
        position: useMissions.getState().session.active?.truck?.driver
          ? truckRouteTarget(useMissions.getState().session.active!.truck!)
          : mission.position,
        realm: "WORLD" as const,
      }
    : null;
  const questTarget = dungeon?.instance
    ? questGuidanceTarget(snapshot, dungeon)
    : focus === "mission" && optionalTarget
      ? optionalTarget
      : questGuidanceTarget(
          snapshot,
          dungeon,
          focus === "quest" ? null : dailyTarget,
          trackDungeonEntrance,
        );
  if (underground) return null;
  if (dungeon?.instance) return questTarget;
  if (!questOnly && showroomFromMountain)
    return { objective: null, position: [...MOUNTAIN_HELIPAD.boarding], realm: "WORLD" };
  if (inHome)
    return !questOnly && waypoint?.startsWith("prolog-home-")
      ? exploreWaypointTarget(waypoint)
      : null;
  if (!questOnly && waypoint?.startsWith("prolog-")) {
    const target = exploreWaypointTarget(waypoint);
    const localToGang = waypoint.startsWith("prolog-home-") || waypoint === "prolog-ojek";
    return inGang && !localToGang ? gangExitGuide(!!target, gangLayout) : target;
  }
  if (selected === "mission" && focus === "mission" && optionalTarget && !waypoint && !inGang)
    return optionalTarget;
  if (kuli && activity === "kuli") {
    if (inGang) return gangExitGuide(true, gangLayout);
    return {
      objective: null,
      position: kuliGuidancePosition(kuli),
      realm: "WORLD",
      activityId: "kuli",
    };
  }
  if (activity?.startsWith("town:") && !townEvent && !waypoint) return null;
  if (questOnly) return townEvent ?? questTarget;
  // In the kampung city quest targets are a world away: an explicit city waypoint (Cari/Tagih debtor)
  // points at the halte back to town; otherwise only event points are guided.
  if (
    inGang &&
    (waypoint === "festival-kades" ||
      waypoint === "ojek-pickup" ||
      waypoint === "ojek-dropoff" ||
      waypoint === "gang-kebun" ||
      (waypoint === "delivery-target" &&
        trackedSelfOrder()?.status === "DISPATCHED" &&
        !!deliveryPiles?.gang?.length))
  )
    return exploreWaypointTarget(waypoint);
  if (inGang) return gangExitGuide(!!exploreWaypointTarget(waypoint), gangLayout) ?? townEvent;
  return exploreWaypointTarget(waypoint) ?? townEvent ?? questTarget;
}

/** Stable id so muting one step does not stick after the objective advances. */
export function guidanceIdentity(
  target: GuidanceTarget | null,
  waypoint: string | null,
): string | null {
  if (waypoint) return `wp:${waypoint}`;
  if (!target) return null;
  const [x, , z] = target.position;
  return `${target.realm}:${Math.round(x * 10)}:${Math.round(z * 10)}:${target.objective?.target ?? ""}`;
}

/** True when ground arrows or a Jelajah waypoint destination is active. */
export function useGuidanceActive() {
  const waypoint = useGame((s) => s.waypoint);
  const muted = useGame((s) => s.guidanceMuted);
  const target = useWorldGuidanceTarget();
  const identity = guidanceIdentity(target, waypoint);
  return { active: !!identity && !muted, identity, target, waypoint, muted };
}
