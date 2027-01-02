import { isLaunchSeat } from "@/game/touring/launch";
import { mallActions } from "@/game/mall/actions";
import { ARCADE, BOWLING, CABINETS, LANES, hallAt } from "@/game/entertainment/layout";
import { rack } from "@/game/entertainment/bowling";
import { useJetSki, nearbyJetSki, boardJetSki, requestSkiExit } from "@/game/seribu/jet-ski-ride";
import { christmasSeason } from "@/game/share/christmas-card";
import { snowmanAt } from "@/game/world/snowmen";
import { SNOW_ENABLED } from "@/game/world/snow";
import { usePhoto } from "@/game/photo/photo-store";
import { charterContextActions } from "@/game/airport/charter";
import { campActions } from "@/game/bromo/camp-actions";
import { bromoContextActions } from "@/game/bromo/actions";
import { roadsideContextActions } from "@/game/touring/roadside/actions";
import { GBK_ARENAS } from "@/game/world/gbk-layout";
import { monasStop, MONAS_LEVELS, useLift, visitMonas } from "@/game/venues/monas-lift";
import { SITES, siteAt, HABITATS, boardX } from "@/game/venues/layout";
import { gates } from "@/game/arena/gates";
import { useVisit, walkToVenue, gateReady, visitCommand } from "@/game/venues/store";
import { useSports, ownMatch } from "@/game/venues/sports";
import { prologContextActions } from "@/game/prolog/guidance";
import { useProlog } from "@/game/prolog/store";
import {
  prologHomeActions,
  endHomeSleep,
  startBedSleep,
  usePulang,
} from "@/game/prolog/pulang/steps";
import { nearbyLounger, isLounger } from "@/game/seribu/sunbeds";
import { nearbyResortBed } from "@/game/seribu/beds";
import { remoteStates } from "@/net/net-store";
import { homeContextActions } from "@/game/home/context-action";
import { HOME_COMPUTER_SEAT } from "@/game/home/seats";
import { useHomeDesign } from "@/game/home/design-store";
import { homeInteractions } from "@/game/home/interaction-layout";
import { useGang } from "@/game/gang/store";
import { gangContextActions } from "@/game/gang/context-action";
import { usePetRide, leaveSaddle, isGorillaCarry } from "@/game/pets/ride";
import { petContextActions } from "@/game/pets/actions";
import { barnContextActions } from "@/game/barn/actions";
import { easyJobsContextActions } from "@/game/easyjobs/actions";
import { townEventContextActions } from "@/game/town-events/actions";
import { halteContextActions } from "@/game/world/halte-actions";
import { lrtContextActions } from "@/game/world/lrt-ride";
import { niagaContextActions } from "@/game/delivery/niaga";
import { deliveryAdminActions, deliveryPileActions } from "@/game/delivery/fleet-actions";
import { boardWithParcels, stowedCargo } from "@/game/delivery/cargo";
import { trackedSelfOrder } from "@/game/delivery/store";
import { showroomSalesContextActions, useShowroomSales } from "@/game/showroom/sales";
import { showroomVehicleContextActions } from "@/game/showroom/shop";
import { useNpcScript } from "@/game/npc/scripts";
import { vehicleInvitationFor, vehicleTransitioning } from "@/game/vehicles/model";
import { bikeFalls } from "@/game/vehicles/bike-fall";
import { rollovers } from "@/game/vehicles/airtime";
import { openKiosk, openShelf, punchThief, thiefInReach, useWarung } from "@/game/warung/store";
import {
  boardHelicopter,
  boardYacht,
  boardSpeedboat,
  nearSpeedboat,
  nearYacht,
  nearHelicopter,
  helicopterBlockReason,
  useMountain,
} from "@/game/mountain/store";
import { inMiniArena } from "@/game/minigames/model";
import { miniParticipant, miniCommand, nearestChicken, useMinigames } from "@/game/minigames/store";
import { ownVehicle, nearestParkedVehicle, leaveVehicle } from "@/game/vehicles/runtime";
import { MOTORCYCLES, isMotorcycle } from "@/game/vehicles/motorcycles";
import { confirmLeaveOjek } from "@/game/ojek/store";
import { mobilityCommand, mobilityAvailable } from "@/game/mobility/store";
import { TRUCK_PARCELS } from "@/game/missions/truck-model";
import { useTruckRoom } from "@/game/missions/truck-state";
import { useMobility } from "@/game/mobility/store";
import { playerId } from "@/net/useWorldChannel";
import { startDailyTalk } from "@/game/daily/talk";
import { useMissionFocus } from "@/state/mission-focus";
import { create } from "zustand";
import { useChannels } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { gameUiBlocked } from "@/state/game-ui-store";
import { useControls } from "@/game/player/control-state";
import { useWorldEditor } from "@/game/editor/store";
import { useGameCore } from "@/game/core/store";
import { nearbyQuestAction, interactWithQuest } from "@/game/core/quest-interaction";
import {
  useDaily,
  dailyCommand,
  dailyTargets,
  nearDailyObjective,
  resolveDailyObjective,
  interactDaily,
  trackDaily,
} from "@/game/daily/store";
import { dailyStep, dailyActionLabel } from "@/game/daily/types";
import { openNpcGiverDialogue, useQuestGiverDialogue } from "@/game/daily/quest-giver-dialogue";
import { NPC_CONFIG } from "@/game/npc/population";
import { useDungeon, dungeonCommand } from "@/game/dungeon/store";
import { DUNGEON_ENABLED } from "@/game/dungeon/availability";
import { useDungeonDialogue } from "@/game/dungeon/dialogue-store";
import { resolveDungeonDialogue } from "@/game/dungeon/dialogue";
import { DUNGEON_STAFF } from "@/game/dungeon/staff";
import { resolveObjective } from "@/game/editor/resolve";
import { worldLandmarkFor } from "@/game/world/landmarks";
import { useSecretQuest } from "@/game/secret/store";
import { useClub } from "@/game/club/store";
import { BOAT_STOPS } from "@/game/fishing/pier-layout";
import { openFishing, useFishing } from "@/game/fishing/store";
import { coastalSpot } from "@/game/fishing/coast";
import { fishingExtraSpot } from "@/game/fishing/model";
import { useMissions } from "@/game/missions/store";
import { missionInteraction, requestMission } from "@/game/missions/runtime";
import { DEFINITIONS } from "@/game/missions/model";
import { nearbyActionAvailable, nearbyActionPosition } from "./action-position";
import { entryActions } from "./entry-action";
import type { ActionPosition } from "./action-projection";

export type ContextAction = {
  id: string;
  label: string;
  title: string;
  priority: number;
  distance: number;
  busy: boolean;
  vehicleIcon?: "car" | "motorcycle";
  homeDoor?: "enter" | "exit" | undefined;
  /** Set to false for tap-only actions that should not take over the F shortcut. */
  shortcut?: boolean | undefined;
  error?: string | undefined;
  execute: () => unknown;
  /** Conversation prompts follow their actor; other actions retain the control slot. */
  anchor?: (() => ActionPosition | null) | undefined;
};
export const useContextActionState = create(() => ({ busy: false }));
const distance = (p: readonly number[]) =>
  Math.hypot(useGame.getState().playerPos[0] - p[0]!, useGame.getState().playerPos[2] - p[2]!);
const near = (p: readonly number[], radius = 2.5) =>
  distance(p) <= radius && Math.abs(useGame.getState().playerPos[1] - 0.83 - p[1]!) < 1.8;

/** All input routes re-evaluate this resolver; rendered prompts never authorize stale actions. */
export function contextActions(): ContextAction[] {
  const g = useGame.getState(),
    h = useHud.getState(),
    d = useDungeon.getState(),
    daily = useDaily.getState();
  if (
    !useControls.getState().playerReady ||
    !useChannels.getState().playing ||
    g.overlay !== "none" ||
    g.pendingTeleport ||
    useHomeDesign.getState().editing ||
    !!useMountain.getState().flight ||
    gameUiBlocked() ||
    h.sheet ||
    h.principalPanel ||
    useWorldEditor.getState().mode !== "PLAYER" ||
    d.transition ||
    useDungeonDialogue.getState().script ||
    useQuestGiverDialogue.getState().open ||
    useNpcScript.getState().id !== null ||
    useShowroomSales.getState().open ||
    useSecretQuest.getState().open ||
    useFishing.getState().open
  )
    return [];
  const petRide = usePetRide.getState();
  if (petRide.look) {
    const actions: ContextAction[] = [
      {
        id: "pet:dismount",
        label: petRide.target === null ? "Turun" : "Mendarat",
        title: isGorillaCarry(petRide.look) ? "Gorila" : "Tunggangan",
        priority: 0,
        distance: 0,
        busy: petRide.landing,
        execute: leaveSaddle,
      },
    ];
    return actions;
  }
  const skiRide = useJetSki.getState().ride;
  if (skiRide)
    return [
      {
        id: "jet-ski:exit",
        label: "Turun",
        title: "Jet ski",
        priority: 0,
        distance: 0,
        busy: skiRide.exiting,
        execute: requestSkiExit,
      },
    ];
  const sleep = usePulang.getState();
  if (sleep.sleepMode === "resort") {
    return [
      {
        id: "seribu:wake",
        label: "Bangun",
        title: sleep.sleepBed?.label ?? "Vila",
        priority: 0,
        distance: 0,
        busy: false,
        execute: endHomeSleep,
      },
    ];
  }
  if (miniParticipant()) {
    const r = useMinigames.getState().round;
    const chicken = nearestChicken();
    if (r?.phase === "running" && (r.game === "SACK" || chicken))
      return [
        {
          id: "minigame:action",
          label: r.game === "SACK" ? "Lompat" : "Tangkap",
          title: "Permainan alun-alun",
          priority: 1,
          distance: 0,
          busy: useMinigames.getState().busy,
          execute: () =>
            miniCommand(
              r.game === "SACK" ? "jump" : "catch",
              chicken ? { chicken: chicken.id } : {},
            ),
        },
      ];
    return [];
  }
  if (g.sitting) {
    const seat = g.nearby;
    if (seat?.kind !== "bench" || seat.id !== g.sittingBenchId) return [];
    const actions: ContextAction[] = [
      {
        id: `world:stand:${seat.id}`,
        label: isLaunchSeat(seat.id) ? "Ke dermaga" : "Berdiri",
        title: seat.label,
        priority: 4,
        distance: 0,
        busy: false,
        execute: () => useGame.getState().interact(),
      },
    ];
    if (seat.id.startsWith("bromo-bench-malang-")) actions.push(...bromoContextActions());
    if (seat.id.startsWith("bench-jalan-")) actions.push(...roadsideContextActions());
    if (seat.id === HOME_COMPUTER_SEAT.id) {
      actions.push({
        id: "home:computer",
        label: "Pakai PC",
        title: seat.label,
        priority: 4,
        distance: 0,
        shortcut: false,
        busy: false,
        anchor: () => homeInteractions(useHomeDesign.getState()).monitor,
        execute: () => useHud.getState().setSheet("home-computer"),
      });
    }
    return actions;
  }
  const ride = ownVehicle();
  if (ride && (bikeFalls.has(ride.id) || rollovers.has(ride.id) || vehicleTransitioning(ride)))
    return [];
  if (ride)
    return [
      {
        id: "vehicle:exit",
        label: "Turun",
        title: isMotorcycle(ride.model) ? "Motor" : "Kendaraan",
        priority: 0,
        distance: 0,
        busy: useMobility.getState().busy,
        execute: () => (confirmLeaveOjek() ? leaveVehicle() : undefined),
      },
    ];
  const driving = useMissions.getState().session.active?.truck?.driver === playerId;
  if (driving)
    return [
      {
        id: "mission:truck:exit",
        label: "Turun",
        title: "Rem dahulu · Truk pengiriman",
        priority: 0,
        distance: 0,
        busy: useMissions.getState().pending,
        error: useMissions.getState().error,
        execute: () => requestMission("exit"),
      },
    ];
  const actions: ContextAction[] = [
    ...entryActions(g.playerPos),
    ...bromoContextActions(),
    ...roadsideContextActions(),
    ...campActions(),
    ...charterContextActions(),
    ...prologContextActions(),
    ...prologHomeActions(),
    ...homeContextActions(),
    ...gangContextActions(),
    ...petContextActions(),
    ...barnContextActions(),
    ...easyJobsContextActions(),
    ...townEventContextActions(),
    ...halteContextActions(),
    ...lrtContextActions(),
    ...niagaContextActions(),
    ...deliveryPileActions(),
    ...deliveryAdminActions(),
    ...showroomSalesContextActions(),
    ...showroomVehicleContextActions(),
  ];
  // Chasing a thief beats everything nearby: two punches catch them.
  const thief = thiefInReach();
  if (thief)
    actions.push({
      id: "warung:thief-punch",
      label: `Pukul maling (${thief.hits ?? 0}/2)`,
      title: thief.name,
      priority: -1,
      distance: 0,
      busy: false,
      execute: punchThief,
    });
  const round = useMinigames.getState().round;
  if (
    round &&
    ["lobby", "countdown"].includes(round.phase) &&
    mobilityAvailable() &&
    inMiniArena(g.playerPos)
  )
    actions.push({
      id: "minigame:join",
      label: "Gabung",
      title: "Permainan alun-alun",
      priority: 1,
      distance: 0,
      busy: useMinigames.getState().busy,
      execute: () => miniCommand("join"),
    });
  const parked = nearestParkedVehicle();
  if (parked)
    actions.push({
      id: "vehicle:mount",
      label:
        trackedSelfOrder()?.status === "IN_TRANSIT" && !stowedCargo()
          ? "Muat paket & naik"
          : "Naik",
      vehicleIcon: isMotorcycle(parked.model) ? "motorcycle" : "car",
      title: isMotorcycle(parked.model)
        ? parked.mine
          ? "Motormu"
          : `Motor juragan · ${MOTORCYCLES[parked.model].name}`
        : parked.mine && parked.model !== "bromo-jeep"
          ? "Mobilmu"
          : parked.model === "bromo-jeep"
            ? "Jip rombongan"
            : "Kendaraan parkir",
      priority: 1,
      distance: Math.hypot(parked.pose.x - g.playerPos[0], parked.pose.z - g.playerPos[2]),
      busy: useMobility.getState().busy,
      execute: boardWithParcels,
    });
  const prolog = useProlog.getState().data;
  const inProlog = !!prolog && !prolog.completedAt;
  const add = (
    id: string,
    label: string,
    title: string,
    p: readonly number[],
    priority: number,
    busy: boolean,
    execute: () => unknown,
    error?: string,
    anchor?: () => ActionPosition | null,
  ) => {
    // Prolog conversations use the control slot, leaving the overhead question prompt hidden.
    if (inProlog && anchor && label === "Bicara") return;
    actions.push({
      id,
      label,
      title,
      distance: distance(p),
      priority,
      busy,
      execute,
      error,
      anchor,
    });
  };
  const site = siteAt(g.playerPos[0], g.playerPos[2]);
  if (site) {
    if (ownMatch(useSports.getState())) return [];
    const seat = g.nearby;
    if (seat?.kind === "bench" && nearbyActionAvailable(seat)) {
      const position = nearbyActionPosition(seat);
      if (position)
        add(`world:bench:${seat.id}`, "Duduk", seat.label, position, 1, false, g.interact);
    }
    const exit = [site.x, 0, site.z + site.depth / 2 - 2];
    if (near(exit))
      add("visit:exit", "Keluar", site.label, exit, 1, useVisit.getState().busy, () =>
        site.sport === "explore" ? g.requestTeleport(site.returnPoint) : visitCommand("exit"),
      );
    if (site.sport === "zoo")
      HABITATS.forEach((b, index) => {
        const p = [site.x + boardX(b.x), 0, site.z + b.z];
        if (near(p, 3.4))
          add("visit:board:" + index, "Baca", b.name, p, 1, false, () =>
            useVisit.setState({ board: index }),
          );
      });
    return actions;
  }
  if (SNOW_ENABLED && christmasSeason() && !g.inside) {
    const gang = useGang.getState();
    const snowman = snowmanAt(gang.inside === null ? null : gang.data?.layout.origin);
    if (near(snowman, 4.5))
      add("natal:card", "Buat kartu Natal", "Boneka salju", snowman, 3, false, () => {
        usePhoto.setState({ card: true });
        useHud.getState().setSheet("camera");
      });
  }
  actions.push(...mallActions());
  const hall = hallAt(...g.playerPos);
  if (hall === ARCADE) {
    const machine = CABINETS.find(({ play }) => near(play, 1.8));
    if (machine)
      add(ARCADE.id, "Main", "Bintang Kilat", machine.play, 1, false, () => h.setSheet("arcade"));
  }
  if (hall === BOWLING) {
    LANES.forEach(({ play }, i) => {
      if (near(play, 2.1))
        add(BOWLING.id + i, "Main", "Bowling · Lintasan " + (i + 1), play, 1, false, () => {
          rack(i);
          h.setSheet("bowling");
        });
    });
  }
  const floor = monasStop(g.playerPos);
  if (floor >= 0 && !g.inside && !useMobility.getState().flying) {
    add(
      "monas:lift",
      floor ? "Lift" : "Masuk",
      floor ? MONAS_LEVELS[floor]!.name : "Monumen Nasional",
      g.playerPos,
      1,
      false,
      () => (floor ? useLift.setState({ level: floor }) : visitMonas(1)),
    );
  }
  for (const gate of gates)
    if (gateReady(gate))
      add(
        "battle:" + gate.key,
        "Masuk",
        gate.label,
        gate.position,
        2,
        useVisit.getState().busy,
        () => walkToVenue(gate),
      );
  for (const v of GBK_ARENAS)
    if (gateReady(v)) add(v.id, "Masuk", v.label, v.position, 2, false, () => walkToVenue(v));
  for (const v of SITES)
    if (gateReady(v))
      add(v.id, "Beli tiket", v.label, v.position, 2, useVisit.getState().busy, () =>
        walkToVenue(v),
      );
  const c = d.data?.config,
    i = d.data?.instance;
  if (c && i?.status === "ACTIVE") {
    const index = c.objectives.findIndex((o, n) => (i.progress[n] ?? 0) < o.required);
    const raw = c.objectives[index];
    const o = raw ? { ...raw, ...resolveObjective(raw) } : undefined;
    const realm = i.realm ?? "DUNGEON";
    const travel = o && (o.realm ?? "DUNGEON") !== realm;
    const travelAt = realm === "WORLD" ? c.entrance : (c.worldExit ?? c.spawn);
    if (travel && near(travelAt, 4))
      add(
        `dungeon:${i.id}:travel:${realm}`,
        "Lanjut",
        realm === "WORLD" ? "Kembali ke Principal" : "Lanjut ke World",
        travelAt,
        0,
        d.busy,
        () => dungeonCommand("travel"),
        d.error,
      );
    const interact = (target: string, staff?: string) => {
      const script = resolveDungeonDialogue(target, staff);
      if (script) useDungeonDialogue.getState().open(script);
      else if (target) return dungeonCommand("interact", target);
      return undefined;
    };
    if (o && !travel) {
      const points = o.positions
        ? o.positions
            .map((p, n) => ({ p, target: `clue-${n}` }))
            .filter((v) => !i.found.includes(v.target))
        : [
            {
              p: o.targetId ? o.position : worldLandmarkFor(o.target, o.position),
              target: o.target,
            },
          ];
      for (const { p, target } of points)
        if (near(p, o.radius))
          add(
            `dungeon:${i.id}:${index}:${target}`,
            o.type === "TALK"
              ? "Bicara"
              : o.type === "COLLECT"
                ? "Ambil"
                : o.type === "DELIVER"
                  ? "Serahkan"
                  : "Selidiki",
            o.label,
            p,
            0,
            d.busy,
            () => interact(target),
            d.error,
          );
    }
    if (realm === "DUNGEON") {
      const egg = c.easterEggs[0];
      if (egg && !i.easterEgg && near(egg.position, 2))
        add(
          `dungeon:${i.id}:egg`,
          "Selidiki",
          "Benda berkilau",
          egg.position,
          2,
          d.busy,
          () => interact(egg.id),
          d.error,
        );
      for (const [n, staff] of DUNGEON_STAFF.entries()) {
        const p = (c.version ?? 1) < 2 ? (n === 0 ? [0, 0, 7] : [999, 0, 999]) : staff.position;
        if (near(p))
          add(
            `staff:${staff.id}`,
            "Bicara",
            staff.name,
            p,
            4,
            d.busy,
            () => interact("", staff.id),
            d.error,
            () => [p[0]!, p[1]! + 2.25, p[2]!],
          );
      }
    }
  }
  if (!i) {
    if (!(useClub.getState().inside && !useClub.getState().outdoor)) {
      for (const q of daily.data?.quests ?? []) {
        if (q.status !== "ACTIVE") continue;
        const next = dailyStep(q).index;
        q.definition.objectives.forEach((raw, index) => {
          if (
            (q.progress[index] ?? 0) >= raw.required ||
            (q.definition.ordered && index !== next) ||
            ["VISIT", "DISTANCE", "DUNGEON_ENTERED", "DUNGEON_OBJECTIVE"].includes(raw.type)
          )
            return;
          const o = resolveDailyObjective(raw),
            label = dailyActionLabel(o);
          if (label && o.position && nearDailyObjective(o))
            add(
              `daily:${q.id}:${index}`,
              label,
              dailyTargets().find((t) => t.id === raw.targetId)?.name ?? raw.label,
              o.position,
              daily.tracked === q.id ? 1 : 2,
              daily.busy,
              () => {
                trackDaily(q.id);
                return raw.type === "TALK" ? startDailyTalk(q, index) : interactDaily(q, index);
              },
              daily.error,
            );
        });
      }
      const q = nearbyQuestAction();
      if (q)
        add(
          `quest:${q.run.id}:${q.index}`,
          q.objective.secret
            ? "Selidiki"
            : q.objective.type === "TALK"
              ? "Bicara"
              : q.objective.type === "COLLECT"
                ? "Ambil"
                : q.objective.type === "DELIVER"
                  ? "Serahkan"
                  : "Selidiki",
          q.title,
          q.objective.position,
          useMissionFocus.getState().source === "quest" ||
            (!daily.tracked && useMissionFocus.getState().source !== "mission")
            ? 1
            : 2,
          useGameCore.getState().busy,
          () => {
            trackDaily(null);
            useMissionFocus.setState({ source: "quest" });
            return interactWithQuest();
          },
          useGameCore.getState().error ?? undefined,
        );
      const mayor = NPC_CONFIG.find((n) => n.id === "npc-wali-kota");
      if (mayor && near(mayor.points[0]!, 3))
        add(
          "npc:quest-giver:wali-kota",
          "Bicara",
          "Pak Wali Kota",
          mayor.points[0]!,
          0,
          false,
          () => openNpcGiverDialogue("npc-wali-kota"),
        );
      if (daily.data?.quests.some((q) => q.status === "AVAILABLE"))
        for (const giver of dailyTargets().filter(
          (t) => t.active && t.archetype === "QUEST_GIVER",
        )) {
          const p = [giver.position.x, giver.position.y, giver.position.z];
          if (near(p, giver.radius))
            add(
              `daily:accept:${giver.id}`,
              "Terima Daily",
              giver.name,
              p,
              3,
              daily.busy,
              async () => {
                useDaily.setState({ npcId: giver.id });
                if (await dailyCommand("open", { npcId: giver.id }))
                  await dailyCommand("accept", { npcId: giver.id });
              },
              daily.error,
            );
        }
      const m = useMissions.getState(),
        a = missionInteraction();
      if (
        a &&
        near(a.position, a.radius) &&
        !(
          a.action === "board" &&
          (useMobility.getState().flying ||
            useMobility
              .getState()
              .carries.some((p) => p.carrier === playerId || p.passenger === playerId))
        )
      )
        add(
          `mission:${m.session.active?.id}:${a.action}`,
          a.action === "load"
            ? "Muat"
            : a.action === "board"
              ? "Kemudikan"
              : a.action === "unload" || a.action === "take"
                ? "Ambil"
                : a.action === "place"
                  ? "Serahkan"
                  : "Selidiki",
          a.label,
          a.position,
          // Standing on the step must beat a vehicle parked beside it, unless other work is tracked.
          !m.session.active?.carrying &&
            ["daily", "quest"].includes(useMissionFocus.getState().source ?? "")
            ? 2
            : 0,
          m.pending,
          () => {
            useMissionFocus.setState({ source: "mission" });
            trackDaily(null);
            return requestMission(a.action);
          },
          m.error,
        );
      if (!m.session.active)
        for (const offer of m.available) {
          if (useTruckRoom.getState().mission) continue;
          const at = { position: TRUCK_PARCELS };
          if (near(at.position, 2.5))
            add(
              `mission:accept:${offer.sourceEventId}`,
              "Terima Misi",
              DEFINITIONS[offer.type].title,
              at.position,
              3,
              m.pending || !m.ready,
              () => {
                useMissionFocus.setState({ source: "mission" });
                trackDaily(null);
                useGame.setState({ waypoint: null, guidanceMuted: false });
                return requestMission("accept", offer.sourceEventId);
              },
              m.error,
            );
        }
      if (DUNGEON_ENABLED && c && near(c.entrance, 4))
        add(
          "dungeon:entrance",
          "Lihat Misi",
          "Principal",
          c.entrance,
          3,
          d.busy,
          () => {
            if ((c.version ?? 1) < 2) return dungeonCommand("enter");
            useHud.setState({ principalPanel: "missions" });
            return dungeonCommand("read");
          },
          d.error,
        );
    }
    const target = g.nearby;
    // A nearby driver's greeting and carry buttons can otherwise intercept the invitation.
    const invitingDriver =
      target?.kind === "player" &&
      vehicleInvitationFor(useMobility.getState().vehicles ?? [], playerId)?.occupants.some(
        (s) => s.seat === 0 && s.connectionId === target.id,
      );
    if (target && target.kind !== "mission" && !invitingDriver && nearbyActionAvailable(target)) {
      const p = nearbyActionPosition(target);
      const labels: Record<string, string> = {
        npc: target.id.startsWith("working-") ? "Sapa" : "Bicara",
        player: "Sapa",
        shelf: "Lihat rak",
        cashier: "Kasir",
        bench:
          target.id === HOME_COMPUTER_SEAT.id
            ? "Pakai PC"
            : isLaunchSeat(target.id)
              ? "Naik perahu"
              : "Duduk",
        kiosk: "Lihat Kerja Sambilan",
        world: "Lihat info",
      };
      // Warung owners kulakan in the store itself: pick at a shelf, pay at the cashier.
      const w = useWarung.getState();
      const kulakShelf = target.kind === "shelf" && !!w.data?.warung;
      const kulakPay = target.kind === "cashier" && w.basket.length > 0;
      const kulakKiosk = target.kind === "kiosk" && !!w.data?.warung;
      if (p)
        add(
          `world:${target.kind}:${target.id}`,
          kulakShelf
            ? "Ambil barang"
            : kulakPay
              ? "Bayar"
              : kulakKiosk
                ? "Kiosk Grosir"
                : (labels[target.kind] ?? "Interaksi"),
          kulakKiosk ? "Belanja sekaligus" : target.label,
          p,
          target.kind === "bench" && target.id.startsWith("home-") ? 0 : 4,
          w.busy && (kulakShelf || kulakPay),
          () =>
            kulakShelf
              ? openShelf(target.id)
              : kulakKiosk
                ? openKiosk()
                : kulakPay
                  ? useHud.getState().openCngBankPay()
                  : target.kind === "player"
                    ? useGame.getState().socialAct("wave")
                    : useGame.getState().interact(),
          undefined,
          target.kind === "npc" || target.kind === "player"
            ? () => nearbyActionPosition(target)
            : undefined,
        );
    }
  }
  if (!d.data?.instance && !useClub.getState().inside) {
    if (!g.inside) {
      const bed =
        nearbyLounger(g.playerPos, remoteStates.values()) ??
        nearbyResortBed(g.playerPos, remoteStates.values());
      if (
        bed &&
        !useMobility.getState().flying &&
        !useMobility
          .getState()
          .carries.some(
            (p) => p.status === "active" && (p.carrier === playerId || p.passenger === playerId),
          )
      ) {
        add(
          isLounger(bed) ? "seribu:lounge" : "seribu:bed",
          isLounger(bed) ? "Bersantai" : "Tidur",
          bed.label,
          bed.position,
          0,
          false,
          () => startBedSleep("resort", bed),
        );
      }
      const dive = useControls.getState().dive;
      if (dive) {
        const down = dive === "diving";
        add(
          down ? "swim:rise" : "swim:dive",
          down ? "Ke permukaan" : "Menyelam",
          "",
          g.playerPos,
          down ? -1 : 1,
          false,
          () => useControls.setState({ dive: down ? "ready" : "diving" }),
        );
      }
      const ski = nearbyJetSki(g.playerPos);
      if (ski && !helicopterBlockReason()) {
        add(
          "jet-ski:" + ski.index,
          "Naik Jet Ski",
          ski.index === 0 ? "Kuning" : "Ungu",
          g.playerPos,
          0,
          false,
          () => boardJetSki(ski.index, useGame.getState().playerPos),
        );
      }
      // Independent of g.nearby so another player cannot displace the hook.
      const coast =
        !useMobility.getState().flying && !fishingExtraSpot() && coastalSpot(g.playerPos);
      if (coast) add("world:fishing:coast", "Memancing", coast, g.playerPos, 3, false, openFishing);
      const stop = BOAT_STOPS.find((point) => near(point, 2.35));
      if (stop)
        add("boat:board", "Pilih kapal", "Nelayan", stop, 2, false, () => h.setSheet("melaut"));
    }
    for (const from of ["city", "seribu"] as const) {
      if (!nearSpeedboat(from)) continue;
      actions.push({
        id: "speedboat:" + from,
        label: "Naik Speedboat",
        title: from === "city" ? "Kepulauan Seribu · Gratis" : "Dermaga Cung · Gratis",
        priority: 1,
        distance: 0,
        busy: false,
        error: helicopterBlockReason() ?? undefined,
        execute: () => boardSpeedboat(from),
      });
    }
    for (const from of ["city", "mountain", "mandalika", "seribu"] as const) {
      if (nearYacht(from)) {
        const reason = helicopterBlockReason();
        actions.push({
          id: "yacht:" + from,
          label: "Naik Yacht",
          title: from === "city" ? "Pilih tujuan · Gratis" : "Dermaga Cung · Gratis",
          priority: 1,
          distance: 0,
          busy: false,
          ...(reason ? { error: reason } : {}),
          execute: () => boardYacht(from),
        });
      }
      if (from === "mandalika" || from === "seribu" || !nearHelicopter(from)) continue;
      const reason = helicopterBlockReason();
      actions.push({
        id: `helicopter:${from}`,
        label: "Naik Helikopter",
        title: "Cung Air · Naik atau sewa",
        priority: 1,
        distance: 0,
        busy: false,
        ...(reason ? { error: reason } : {}),
        execute: () => boardHelicopter(from),
      });
    }
  }
  return actions.sort(
    (a, b) => a.priority - b.priority || a.distance - b.distance || a.id.localeCompare(b.id),
  );
}
export function currentContextAction(actions = contextActions()) {
  return actions.find((action) => action.shortcut !== false) ?? null;
}
export async function performContextAction(expectedId?: string) {
  if (useContextActionState.getState().busy) return;
  // A visible NPC greeting can coexist with the primary quest control. Revalidate both
  // against the live candidates; keyboard F still executes the highest-priority action.
  const actions = contextActions();
  const action = expectedId
    ? actions.find((candidate) => candidate.id === expectedId)
    : currentContextAction(actions);
  if (!action || action.busy) return;
  useContextActionState.setState({ busy: true });
  try {
    await action.execute();
    if (!action.id.startsWith("daily:") && !useDungeon.getState().data?.instance)
      void dailyCommand("read");
  } catch (e) {
    useGame.getState().setToast(e instanceof Error ? e.message : "Aksi belum berhasil. Coba lagi.");
  } finally {
    useContextActionState.setState({ busy: false });
  }
}
