import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import "./hud-balance.css";

const compactNumber = new Intl.NumberFormat("id-ID", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** The same read-only resource capsule in the world and behind the counter. */
export function HudBalance({
  kind,
  value,
  precise = false,
}: {
  kind: "kas" | "savings";
  value: number | null | undefined;
  precise?: boolean;
}) {
  const wallet = kind === "savings" ? "Tabungan modal" : "Kas usaha";
  const label =
    value == null ? `${wallet} belum tersedia` : `${wallet} Rp${value.toLocaleString("id-ID")}`;
  return (
    <div
      className="mmo-resource"
      data-hud-resource={kind}
      role="img"
      aria-label={label}
      title={`${label} (simulasi)`}
    >
      <KasMoneyIcon className="mmo-resource-art" />
      <span className="mmo-resource-value" aria-hidden="true">
        {value == null
          ? "—"
          : `Rp${precise && value < 1_000_000 ? value.toLocaleString("id-ID") : compactNumber.format(value)}`}
      </span>
    </div>
  );
}
