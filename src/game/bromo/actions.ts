import { DRINK_SECONDS } from "@/game/avatar/social-clips";
import type { ContextAction } from "@/game/interactions/context-action";
import { peekLocalSocialAnim, setLocalSocialAnim } from "@/game/social/social-actions";
import { playWarungSfx } from "@/game/audio/sfx";
import { useWarung } from "@/game/warung/store";
import { connectionId, useChannels } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { startRide } from "./horse";
import { elevation, inBromo } from "./model";
import { people, personHeight, positions, postZ, stalls, tents, type Stall } from "./places";
import { useBromoTrip } from "./trip";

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

export function sip() {
  if (useBromoTrip.getState().sips < 1 || peekLocalSocialAnim() === "Drink") return;
  setLocalSocialAnim("Drink", DRINK_SECONDS * 1000);
  useBromoTrip.setState((s) => ({ sips: s.sips - 1 }));
}

/** Charges the player's wallet, then the drink starts. */
export async function order(stall: Stall) {
  const room = useChannels.getState().lease?.channel;
  if (!room || useBromoTrip.getState().ordering) return;
  useBromoTrip.setState({ ordering: true, panel: null });
  try {
    const wallet = await worldRequest<Wallet>("bromo", {
      action: "order",
      room,
      connectionId,
      stall: stall.id,
      amount: stall.price,
    });
    syncWallet(wallet);
    playWarungSfx("cash");
    useGame.getState().setToast(stall.toast);
    if (stall.id === "kuda") startRide();
    else {
      useBromoTrip.setState({ sips: 5 });
      sip();
    }
  } catch (e) {
    useGame.getState().setToast(e instanceof Error ? e.message : "Pesanan belum berhasil.");
  } finally {
    useBromoTrip.setState({ ordering: false });
  }
}

export function bromoContextActions(): ContextAction[] {
  const [x, y, z] = useGame.getState().playerPos;
  if (!inBromo(x, z)) return [];
  const actions: ContextAction[] = [];
  const { ordering } = useBromoTrip.getState();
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
    if (distance > radius || Math.abs(y - 0.83 - (height ?? elevation(p.x, p.z))) > 1.5) return;
    actions.push({ id, label, title, distance, priority: 2, busy: ordering, execute, anchor });
  };
  for (const s of stalls)
    add("bromo:" + s.id, s.id === "kuda" ? "Naik kuda" : "Lihat menu", s.title, s, 2.8, () =>
      useBromoTrip.setState({ panel: "menu", stall: s }),
    );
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
