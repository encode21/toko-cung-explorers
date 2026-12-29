import { useProfile } from "@/identity/profile-store";
import { connectionId } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { useGameSettings } from "@/state/game-settings";
import { guardians, stages } from "../../../relay/arena-world.mjs";

/** One name for each tier of the sword worn in World, in the order of the stages that award them. */
export const bladeNames = [
  "Pedang Tembaga",
  "Pedang Perak",
  "Pedang Lava",
  "Pedang Emas",
  "Pedang Embun",
  "Pedang Gerhana",
];

/** What the sword of this tier was earned for. */
export function bladeOrigin(tier: number) {
  return tier < 3 ? "menuntaskan " + stages[tier - 1] : "mengalahkan " + guardians[tier - 2];
}

/** Whether this account shows its sword, and the switch for it. Saved on this device. */
export function useBlade() {
  const id = useProfile((s) => s.profile?.id);
  const hidden = useGameSettings((s) => s.hiddenKalderaBlades);
  const update = useGameSettings((s) => s.update);
  const worn = !id || !hidden.includes(id);
  return {
    worn,
    toggle: () => {
      if (id)
        update({ hiddenKalderaBlades: worn ? [...hidden, id] : hidden.filter((v) => v !== id) });
    },
  };
}

/** Passport stamps for the three big bosses. The relay reports its own records as the sword tier. */
export function useBossStamps() {
  const tier = useNet((s) => s.roster.find((p) => p.id === connectionId)?.kalderaTier) ?? 0;
  return [4, 5, 6].map((t) => ({
    code: "kaldera" + t,
    name: guardians[t - 2]!,
    hint: `Kalahkan ${guardians[t - 2]} di Gua Kaldera, Tk. ${t}.`,
    badge: bladeNames[t - 1]!,
    count: Number(tier >= t),
    target: 1,
  }));
}
