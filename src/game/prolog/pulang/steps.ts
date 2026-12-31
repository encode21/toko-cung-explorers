import { clearSkyAfterSleep } from "@/game/weather/store";
import { showLoader } from "@/ui/hud/travel-loader";
import { create } from "zustand";
import type { ContextAction } from "@/game/interactions/context-action";
import type { MapDestination } from "@/game/navigation/map-destinations";
import { useGame } from "@/state/game-store";
import {
  homeDoorLayout,
  houseFront,
  housePose,
  ownPorchWarung,
  usesPrologHomeFacade,
  type GangData,
} from "@/game/gang/model";
import { useGang, leaveGang } from "@/game/gang/store";
import { useEnergy, energyCommand } from "@/game/energy/store";
import { useWarung, warungCommand } from "@/game/warung/store";
import { useUsaha } from "@/game/usaha/store";
import { canLeaveHome, HOME_SPOTS, homeRoom, homeWorld, nearHomeSpot } from "@/game/home/model";
import { useHomeDesign } from "@/game/home/design-store";
import { homeInteractions, nearbyBed, type BedPose } from "@/game/home/interaction-layout";
import { leaveHome, useHome } from "@/game/home/store";
import { prologCommand, useProlog } from "../store";
import type { PrologData, PrologStep } from "../types";

/** Steps drawn by the F5 UI; reveal/map/path/goal keep the F2b components. */
const HOME_STEPS = new Set<PrologStep>([
  "wake",
  "window",
  "box",
  "phone",
  "gang",
  "koko",
  "usaha",
  "juragan",
]);
export const isHomeStep = (d: PrologData) => d.version === 2 && HOME_STEPS.has(d.step);
/** Before leaving the Rumah, a resumed session respawns inside it. */
export const IN_ROOM_STEPS = new Set<PrologStep>(["wake", "window", "box", "path", "phone"]);
/** Jendela and kardus exist only in the Rumah: outside it (door, city gate fallback) the step leads home first. */
const ROOM_TASKS = new Set<PrologStep>(["window", "box"]);
export const needsHome = (step: PrologStep) => ROOM_TASKS.has(step) && !useHome.getState().inside;

export type Neighbor = "romlah" | "kosim";
export const NEIGHBOR_AVATAR: Record<Neighbor, string> = {
  romlah: "npc-shopper-1",
  kosim: "npc-owner",
};
type SleepMode = "regular" | "resort";
export const usePulang = create<{
  talk: Neighbor | null;
  talked: Neighbor[];
  box: boolean;
  benni: boolean;
  koko: boolean;
  /** Perjalanan Juragan has been opened and closed: show the closing summary. */
  toured: boolean;
  sleepBed: BedPose | null;
  sleepMode: SleepMode | null;
  sleepMotion: "climbing" | "lying" | null;
  sleeping: boolean;
  fading: boolean;
}>(() => ({
  talk: null,
  talked: [],
  box: false,
  benni: false,
  koko: false,
  toured: false,
  sleepBed: null,
  sleepMode: null,
  sleepMotion: null,
  sleeping: false,
  fading: false,
}));

export function v2() {
  const d = useProlog.getState().data;
  return d && d.version === 2 && !d.completedAt ? d : null;
}
/** World position of a neighbor NPC, relative to the player's own house. */
export function neighborSpot(who: Neighbor): [number, number, number] | null {
  const d = v2(),
    g = useGang.getState().data;
  if (!d?.home || !g || g.gang !== g.home.gang) return null;
  return beforeHouse(g, d.home[who]);
}
function beforeHouse(g: GangData, [across, forward]: [number, number]): [number, number, number] {
  const p = housePose(g.home.number, g.layout);
  return [
    g.layout.origin[0] + p.x + Math.sin(p.yaw) * forward,
    0,
    g.layout.origin[2] + p.z - Math.sin(p.yaw) * across,
  ];
}
/** Benni waits in front of the teras until he has asked for the starting path. Null anywhere else: then he asks right away. */
export function benniSpot(): [number, number, number] | null {
  const { data: g, inside } = useGang.getState();
  if (v2()?.step !== "path" || useHome.getState().inside) return null;
  return g && inside === g.gang && g.gang === g.home.gang ? beforeHouse(g, [0.8, 10.6]) : null;
}
/** Own house's front door in the current gang (null when visiting another gang). */
export function porch(): [number, number, number] | null {
  const g = useGang.getState().data;
  if (!g || g.gang !== g.home.gang) return null;
  if (ownPorchWarung(g) || usesPrologHomeFacade(g, v2()))
    return houseFront(g.home.number, g.layout);
  return homeDoorLayout(g.home.number, g.layout).ring;
}
export function advance(step: PrologStep) {
  return prologCommand("advance", { step });
}
/** Gang mouth → Gerbang Kampung: the server records the teleport, then the reveal starts at the gate. */
export async function leaveThroughMouth() {
  if (usePulang.getState().fading) return;
  usePulang.setState({ fading: true });
  await advance("gang");
  if (useProlog.getState().data?.step === "reveal" && useGang.getState().inside !== null)
    leaveGang();
  window.setTimeout(() => usePulang.setState({ fading: false }), 600);
}

const hh = (h: number) => `${String(h).padStart(2, "0")}.00`;

export function startBedSleep(mode: SleepMode, sleepBed: BedPose) {
  const sleep = usePulang.getState();
  if (sleep.sleepMotion || sleep.fading || useHome.getState().leaving) return;
  usePulang.setState({ sleepBed, sleepMode: mode, sleepMotion: "climbing", sleeping: false });
}

export function endHomeSleep() {
  const { sleepMode, sleepMotion, sleeping } = usePulang.getState();
  if (sleepMotion || sleeping)
    usePulang.setState({ sleepBed: null, sleepMode: null, sleepMotion: null, sleeping: false });
  if (sleepMode === "regular" && useEnergy.getState().sleepChoice)
    useEnergy.setState({ sleepChoice: false });
}

/** The resort is a rest pose only. Only regular home sleep can change energy or advance the day. */
export function completeHomeSleepMotion() {
  const { sleepMode, sleepMotion, sleeping } = usePulang.getState();
  if (!sleepMotion || sleeping) return;
  usePulang.setState({ sleeping: true });
  if (sleepMode !== "regular") return;
  const warung = useWarung.getState().data?.warung;
  const energy = useEnergy.getState();
  if (warung?.isOpen) void startBedNap();
  else if (warung || energy.enabled) useEnergy.setState({ sleepChoice: true });
  else void sleepNoWarung();
}

export async function startBedNap() {
  useEnergy.setState({ sleepChoice: false });
  await energyCommand("nap_start");
  if (!useEnergy.getState().nap && usePulang.getState().sleepMode === "regular") endHomeSleep();
}

export async function wakeBedNap() {
  await energyCommand("nap_end");
  if (!useEnergy.getState().nap && usePulang.getState().sleepMode === "regular") endHomeSleep();
}

export async function sleepNoWarung() {
  if (usePulang.getState().fading) return;
  useEnergy.setState({ sleepChoice: false });
  usePulang.setState({ fading: true });
  try {
    if (await energyCommand("sleep")) {
      clearSkyAfterSleep();
      showLoader("😴 Zzz… tidur nyenyak", "Besok pagi buka warung di teras ya.", "rumah", 2600);
      const { enabled, value, max } = useEnergy.getState();
      useGame
        .getState()
        .setToast(
          enabled
            ? `😴 Tidur nyenyak, energi ${value}/${max}. Besok buka warung di teras ya.`
            : "😴 Selamat tidur. Besok buka warung di teras ya.",
        );
    }
  } finally {
    endHomeSleep();
    window.setTimeout(() => usePulang.setState({ fading: false }), 900);
  }
}
export async function sleepWithWarung(alarm: boolean) {
  if (usePulang.getState().fading) return;
  useEnergy.setState({ sleepChoice: false });
  const toast = useGame.getState().setToast;
  usePulang.setState({ fading: true });
  try {
    const s = await warungCommand("sleep", { alarm });
    const n = s?.news.find((x) => x.kind === "slept");
    // Server refusals (warung still open, request busy) used to vanish silently.
    if (!n)
      toast(`😶 ${useWarung.getState().error ?? "Belum bisa tidur sekarang, coba lagi sebentar."}`);
    // warungCommand already stored the response's energy bar.
    const { enabled, value, max, tired } = useEnergy.getState();
    if (n) {
      clearSkyAfterSleep();
      // Wake-up screen: oversleeping should make the player hurry to restock and serve.
      if (n.lateHours)
        showLoader(
          "😱 Aduh, kesiangan!",
          `Udah jam ${hh(n.wakeHour ?? 0)}, pembeli udah ngantre di depan warung! Buruan order barang di Toko Grosir terus layani mereka sebelum pada pindah ke warung sebelah.`,
          "rumah",
          4200,
        );
      else if (n.alarm)
        showLoader(
          "⏰ Kriiing! Bangun tepat waktu",
          "Cuci muka, cek rak, warung siap buka. Pembeli pagi biasanya paling rame!",
          "rumah",
          3000,
        );
      else
        showLoader(
          "😴 Tidur nyenyak",
          `Bangun jam ${hh(n.wakeHour ?? 0)}, segar dan siap jualan.`,
          "rumah",
          2600,
        );
      const e = enabled ? ` energi ${value}/${max}${tired ? " — masih capek" : ""}.` : "";
      toast(
        n.alarm
          ? `⏰ Bangun jam ${hh(n.wakeHour ?? 0)} tepat waktu,${e || " warung buka tepat waktu."}`
          : n.lateHours
            ? `😴 Kesiangan! Bangun jam ${hh(n.wakeHour ?? 0)}, warung telat buka ${n.lateHours} jam dan pembeli jam sibuk pagi terlewat.${e && ` Energi ${value}/${max}.`}`
            : `😴 Tidur nyenyak. Bangun jam ${hh(n.wakeHour ?? 0)}, warung buka tepat waktu.${e && ` Energi ${value}/${max}.`}`,
      );
    }
  } finally {
    endHomeSleep();
    window.setTimeout(() => usePulang.setState({ fading: false }), 900);
  }
}

export function prologHomeActions(): ContextAction[] {
  const s = useProlog.getState(),
    d = s.data;
  const home = useHome.getState();
  const inHome = home.inside;
  // A stale warung/usaha "inside" flag must never hide Tidur/Keluar while standing in the house.
  if (!inHome && (useWarung.getState().inside || useUsaha.getState().inside)) return [];
  const pos = useGame.getState().playerPos,
    t = d?.text ?? {},
    step = d?.version === 2 && !d.completedAt ? d.step : null,
    busy = s.busy || !!s.retry;
  const actions: ContextAction[] = [];
  const add = (id: string, label: string, title: string, execute: () => unknown, priority = 0) =>
    actions.push({
      id: `pulang:${id}`,
      label,
      title,
      priority,
      distance: 0,
      busy,
      error: s.error,
      execute,
    });
  if (inHome) {
    const design = useHomeDesign.getState();
    if (design.editing || usePulang.getState().sleepMotion) return actions;
    const room = homeRoom(design.level);
    if (!home.leaving && nearHomeSpot(pos, room.window)) {
      const opening = !home.windowOpen;
      const [wx, , wz] = homeWorld(room.window);
      actions.push({
        id: "pulang:window",
        label: opening ? "Buka" : "Tutup",
        title: "Jendela kamar",
        priority: 0,
        distance: step === "window" ? 0 : Math.hypot(pos[0] - wx, pos[2] - wz),
        busy: false,
        error: step === "window" ? s.error : undefined,
        execute: () => {
          useHome.setState({ windowOpen: opening });
          if (opening && step === "window" && !busy) return advance("window");
          return undefined;
        },
      });
    }
    if (step === "box" && nearHomeSpot(pos, HOME_SPOTS.box))
      add("box", "Buka", t["box_title"] || "Barang Mbah", () => usePulang.setState({ box: true }));
    const target = nearbyBed(design, pos);
    if (!home.guest && !home.leaving && target) {
      const { enabled, nap } = useEnergy.getState();
      const shopOpen = useWarung.getState().data?.warung?.isOpen;
      if (!nap && !usePulang.getState().fading && (enabled || !shopOpen)) {
        actions.push({
          id: "pulang:bed",
          label: "Tidur",
          title: target.bed.label,
          priority: 0,
          distance: target.distance,
          busy: false,
          execute: () => startBedSleep("regular", target.bed),
        });
      }
    }
    if (canLeaveHome(d) && !home.leaving && nearHomeSpot(pos, room.door))
      actions.push({
        id: "pulang:door",
        homeDoor: "exit",
        label: t["leave_home"] ?? "Keluar",
        title: t["place"] ?? "Rumah",
        priority: 0,
        distance: 0,
        busy: false,
        execute: () => leaveHome(),
      });
    return actions;
  }
  if (useGang.getState().inside === null) return actions;
  const benni = benniSpot();
  if (benni && Math.hypot(pos[0] - benni[0], pos[2] - benni[2]) < 3)
    // Stepping out lands on the door ring: talking comes before going back in.
    add("benni", t["talk"]!, t["path_by"]!, () => usePulang.setState({ benni: true }), -1);
  // Rumah shares the warung's front ring when both entrances lead through the same door.
  if (step === "gang")
    for (const who of ["romlah", "kosim"] as const) {
      const at = neighborSpot(who);
      if (at && Math.hypot(pos[0] - at[0], pos[2] - at[2]) < 3)
        add(who, t["talk"]!, t[who]!, () => usePulang.setState({ talk: who }));
    }
  return actions;
}

export function prologHomeDestination(id: string): MapDestination | undefined {
  const d = useProlog.getState().data;
  if (!d || d.completedAt) return;
  if (id === "prolog-home-window" || id === "prolog-home-box" || id === "prolog-home-exit") {
    if (!useHome.getState().inside) return;
    const design = useHomeDesign.getState();
    const room = homeRoom(design.level);
    const ground = (spot: [number, number]) => {
      const [x, , z] = homeWorld(spot);
      return [x, 0, z] as [number, number, number];
    };
    const markers = {
      "prolog-home-window": [ground(room.window), "window", "window_hint", "Jendela"],
      "prolog-home-box": [ground(HOME_SPOTS.box), "box", "box_title", "Kardus"],
      "prolog-home-exit": [ground(room.door), "leave_home", "gang", "Keluar rumah"],
    } as const;
    const [position, label, hint, fallback] = markers[id];
    return {
      id,
      label: d.text[label] ?? fallback,
      detail: d.text[hint] ?? "",
      icon: "quest",
      position,
    };
  }
  const { data, inside } = useGang.getState();
  if (!data || inside !== data.gang || data.gang !== data.home.gang) return;
  if (id === "prolog-home-door") {
    const door = porch();
    if (door)
      return {
        id,
        label: d.text["enter_home"]!,
        detail: d.text["return"]!,
        icon: "quest",
        position: [door[0], 0, door[2]],
      };
  }
  if (id === "prolog-home-shop") {
    const house = data.houses.find((house) => house.mine);
    if (house?.warung?.lot === null) {
      const [x, , z] = houseFront(house.number, data.layout);
      return {
        id,
        label: house.warung.name,
        detail: d.text["serve_help"]!,
        icon: "store",
        position: [x, 0, z],
      };
    }
  }
  if (id === "prolog-home-benni") {
    const position = benniSpot();
    if (position)
      return {
        id,
        label: d.text["path_by"]!,
        detail: d.text["path_role"]!,
        icon: "quest",
        position,
      };
  }
  if (id === "prolog-home-romlah" || id === "prolog-home-kosim") {
    const who = id === "prolog-home-romlah" ? "romlah" : "kosim";
    const spot = neighborSpot(who);
    if (spot)
      return { id, label: d.text[who]!, detail: d.text["etalase"]!, icon: "quest", position: spot };
  }
  if (id === "prolog-home-mouth")
    return {
      id,
      label: d.text["mouth"]!,
      detail: d.text["mouth_hint"]!,
      icon: "quest",
      position: [data.layout.origin[0], 0, data.layout.origin[2] - (d.home?.mouth ?? 6) - 2],
    };
  return undefined;
}
