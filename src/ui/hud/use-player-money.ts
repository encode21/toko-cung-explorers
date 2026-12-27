import { useOjek } from "@/game/ojek/store";
import { useWarung } from "@/game/warung/store";

/** Use the ojek snapshot only while the player's business data is loading. */
export function usePlayerMoney() {
  const cash = useWarung((s) => (s.data ? (s.data.warung?.cash ?? null) : undefined));
  const savings = useWarung((s) => s.data?.savings);
  const ojek = useOjek((s) => s.data?.ojek);
  const kas = cash === undefined ? ojek?.cash : cash;
  return kas != null
    ? { kind: "kas" as const, value: kas, label: "Kas usaha" }
    : { kind: "savings" as const, value: savings ?? ojek?.savings, label: "Tabungan modal" };
}
