import { isMeal } from "@/game/avatar/meal";
import { DRINK_SECONDS } from "@/game/avatar/social-clips";
import type { ContextAction } from "@/game/interactions/context-action";
import { peekLocalSocialAnim, setLocalSocialAnim } from "@/game/social/social-actions";
import { playWarungSfx } from "@/game/audio/sfx";
import { syncMobilityPosition } from "@/game/mobility/store";
import { useWarung } from "@/game/warung/store";
import { connectionId, useChannels } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { SPAWN } from "@/game/world/layout";
import { startRide } from "./horse";
import { atPost, elevation, inBromo } from "./model";
import {
  isBromoSeat,
  horseRoutes,
  people,
  personHeight,
  positions,
  postZ,
  stalls,
  tents,
  type Stall,
} from "./places";
import { serveMeal, useBromoTrip } from "./trip";
import { TOLL_FARE, useToll, type BoothId } from "./toll";
import { useTollRoute } from "@/game/airport/model";

type Wallet = { cash: number | null; savings: number };
/** Show the balance the server returned after a Bromo payment. */
export function syncWallet({ cash, savings }: Wallet) {
  useWarung.setState(({ data }) => ({
    data: data && {
      ...data,
      savings,
      warung: data.warung && cash !== null ? { ...data.warung, cash } : data.warung,
    },
  }));
}

let paying = false;
/** The driver pays the toll at the reader from Kas usaha, or Tabungan without a warung. */
export async function payToll(booth: BoothId) {
  if (paying || useToll.getState().paid === booth) return;
  paying = true;
  const toast = useGame.getState().setToast;
  try {
    const session = await syncMobilityPosition();
    if (!session) throw new Error("Posisi belum tersambung. Mundur sedikit lalu coba lagi.");
    const { requestId } = useToll.getState();
    const r = await worldRequest<{ kas: Wallet }>("flights", {
      ...session,
      action: "toll",
      gate: booth,
      fare: TOLL_FARE,
      requestId,
    });
    syncWallet(r.kas);
    useToll.setState({ paid: booth });
    const to =
      booth !== "cawang"
        ? "Jakarta"
        : useTollRoute.getState().airport
          ? "Bandara Soekarno-Hatta"
          : "Malang · Bromo";
    toast(
      `Tol Rp${TOLL_FARE.toLocaleString("id-ID")} dibayar dari ${r.kas.cash === null ? "Tabungan" : "Kas usaha"}. Tujuan: ${to}.`,
    );
  } catch (e) {
    toast(e instanceof Error ? e.message : "Pembayaran tol gagal. Mundur lalu coba lagi.");
  } finally {
    paying = false;
  }
}

export function consumeMeal() {
  const { portions, horse } = useBromoTrip.getState();
  const [dish, ...rest] = portions;
  const { sitting, sittingBenchId } = useGame.getState();
  const pose = peekLocalSocialAnim();
  if (
    !dish ||
    horse ||
    isMeal(pose) ||
    pose === "LieDown" ||
    (sitting && !isBromoSeat(sittingBenchId))
  )
    return;
  setLocalSocialAnim(dish.meal, DRINK_SECONDS * 1000);
  useBromoTrip.setState({
    portions: dish.left === 1 ? rest : [{ ...dish, left: dish.left - 1 }, ...rest],
  });
}

/** A player whose ride has gone can still choose to end the visit at Jemplang. */
export async function leaveBromo(room: string) {
  const synced = await syncMobilityPosition();
  const { playerPos, pendingTeleport } = useGame.getState();
  if (
    synced?.channel !== room ||
    synced.connectionId !== connectionId ||
    pendingTeleport ||
    !atPost(playerPos[0], playerPos[2])
  )
    throw new Error("Dekati Pos Jemplang dan tunggu posisi tersambung.");
  const result = await worldRequest<{ left: boolean }>("bromo", {
    action: "leave",
    room,
    connectionId,
  });
  if (useChannels.getState().lease?.channel !== room || synced.connectionId !== connectionId)
    return;
  if (!result.left) throw new Error("Belum bisa kembali ke Jakarta. Coba lagi, ya.");
  useGame.setState({ waypoint: null, pendingTeleport: [...SPAWN] });
}

/** WorldBromo::command validates 8 m from the boarding spot, including the guide and sign. */
function canBoardHorse(stall: Stall) {
  const {
    playerPos: [x, y, z],
    pendingTeleport,
  } = useGame.getState();
  return (
    !pendingTeleport &&
    Math.hypot(x - stall.x, z - stall.z) <= 8 &&
    Math.abs(y - 0.83 - elevation(x, z)) <= 1.5
  );
}

export function declineHorse() {
  const { ordering, panel } = useBromoTrip.getState();
  if (panel === "horse" && !ordering)
    useBromoTrip.setState({ panel: null, stall: null, orderError: "" });
}

/** Keep the rider at the guide until the server confirms the fare. */
export async function order(stall: Stall) {
  const room = useChannels.getState().lease?.channel;
  const { ordering, horse, panel, stall: selected } = useBromoTrip.getState();
  const ride = horseRoutes.find((route) => route.stall.id === stall.id);
  if (!room || ordering || horse || selected !== stall || panel !== (ride ? "horse" : "menu"))
    return;
  useBromoTrip.setState({ ordering: true, orderError: "" });
  try {
    // Stalls on the touring road need no Bromo visit: "jalan-<dish>-<porch>".
    const [, item, porch] = /^jalan-(\w+)-(.+)$/.exec(stall.id) ?? [];
    if (porch || stall.id.startsWith("malang-")) await syncMobilityPosition();
    if (ride) {
      const synced = await syncMobilityPosition();
      if (!synced || synced.channel !== room)
        throw new Error("Posisi belum tersambung. Saldo belum dipotong.");
      const current = useBromoTrip.getState();
      if (current.panel !== "horse" || current.stall !== ride.stall || !canBoardHorse(ride.stall))
        throw new Error("Dekati penuntun kuda di " + ride.origin + " dulu, ya.");
    }
    const wallet = await worldRequest<Wallet>(porch ? "roadside" : "bromo", {
      action: "order",
      room,
      connectionId,
      stall: porch ?? stall.id,
      ...(item && { item }),
      amount: stall.price,
    });
    if (useChannels.getState().lease?.channel !== room) return;
    syncWallet(wallet);
    useBromoTrip.setState({ panel: null, stall: null });
    if (ride) {
      startRide(ride.downhill);
    } else if ("meal" in stall && stall.meal) {
      serveMeal(stall.meal, porch || stall.id.startsWith("malang-") ? 1 : 5);
      consumeMeal();
    }
    playWarungSfx("cash");
    useGame.getState().setToast(stall.toast);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Pesanan belum berhasil.";
    useBromoTrip.setState({ orderError: message });
  } finally {
    useBromoTrip.setState({ ordering: false });
  }
}

export function bromoContextActions(): ContextAction[] {
  const [x, y, z] = useGame.getState().playerPos;
  const cafe = Math.abs(x + 6680) < 10 && Math.abs(z - 2206) < 7;
  if (!cafe && !inBromo(x, z)) return [];
  const actions: ContextAction[] = [];
  const { ordering, horse, panel } = useBromoTrip.getState();
  if (horse || panel === "horse") return [];
  const add = (
    id: string,
    label: string,
    title: string,
    p: { x: number; z: number },
    radius: number,
    execute: () => void,
    anchor?: ContextAction["anchor"],
    height?: number,
  ) => {
    const distance = Math.hypot(p.x - x, p.z - z);
    if (
      distance > radius ||
      Math.abs(y - 0.83 - (height ?? (cafe ? 370 : elevation(p.x, p.z)))) > 1.5
    )
      return;
    actions.push({ id, label, title, distance, priority: 2, busy: ordering, execute, anchor });
  };
  for (const { stall, keeper, downhill } of horseRoutes) {
    if (!canBoardHorse(stall)) continue;
    const offer = {
      title: keeper.name,
      distance: Math.hypot(x - keeper.x, z - keeper.z),
      priority: 2,
      busy: ordering,
      execute: () => useBromoTrip.setState({ panel: "horse", stall, talk: null, orderError: "" }),
    };
    // The hand stays reachable when the camera cannot see the keeper's overhead prompt.
    actions.push(
      { ...offer, id: "bromo:" + stall.id, label: downhill ? "Turun ke parkiran" : "Naik kuda" },
      {
        ...offer,
        id: "bromo:" + keeper.id,
        label: "Bicara",
        shortcut: false,
        anchor: () => [keeper.x, personHeight(keeper, keeper.x, keeper.z) + 2.25, keeper.z],
      },
    );
  }
  for (const s of stalls) {
    if (horseRoutes.some((route) => route.stall === s)) continue;
    add(
      "bromo:" + s.id,
      "Lihat menu",
      s.title,
      s,
      cafe && useGame.getState().sitting ? 4 : 2.8,
      () => useBromoTrip.setState({ panel: "menu", stall: s, talk: null, orderError: "" }),
    );
  }
  for (const [i, t] of tents.entries())
    add("bromo:tenda-" + i, "Rebahan di tenda", "Kemah Savana", t, 2, () => {
      setLocalSocialAnim("LieDown", Infinity);
      useGame.getState().setToast("Istirahat dulu. Bergerak untuk bangun.");
    });
  add("bromo:loket", "Sewa jip", "Loket Jip", { x: -8513, z: postZ + 3.5 }, 2.8, () =>
    useBromoTrip.setState({ panel: "rental" }),
  );
  add("bromo:papan", "Baca papan", "Pos Jemplang", { x: -8489.6, z: postZ + 4 }, 2.6, () =>
    useBromoTrip.setState({ panel: "board" }),
  );
  for (const p of people) {
    if (horseRoutes.some((route) => route.keeper === p)) continue;
    const at = positions.get(p.id) ?? p;
    add(
      "bromo:" + p.id,
      "Ngobrol",
      p.name,
      at,
      2.2,
      () => {
        const said = useBromoTrip.getState().talk;
        const turn = said?.id === p.id ? said.turn + 1 : 0;
        useBromoTrip.setState({
          talk: { id: p.id, name: p.name, turn, text: p.lines[turn % p.lines.length]! },
        });
      },
      () => [at.x, personHeight(p, at.x, at.z) + 2.25, at.z],
      personHeight(p, at.x, at.z),
    );
  }
  return actions;
}
