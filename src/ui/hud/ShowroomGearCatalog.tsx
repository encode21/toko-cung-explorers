import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useState, type ReactNode } from "react";
import { Check, Shirt } from "lucide-react";
import type { GarasiSnapshot } from "@/game/garasi/store";
import type { GearKind } from "@/game/garasi/racing-livery";
import { rupiah } from "@/game/warung/model";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { ShowroomGearPreview } from "./ShowroomGearPreview";
import "./showroom-gear-catalog.css";

export type ShowroomGearKind = GearKind;

function gearThumbnail(kind: GearKind, id: string) {
  return `/assets/vehicles/gear/${kind}-${id}.webp`;
}

function HelmetIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 17a11 11 0 0 1-.8-4.4C2.2 6.8 6.5 3 12 3c5.6 0 9.8 4.6 9.8 10.4L20.6 20H11Z" />
      <path d="M21 9H10l3 5 8.6 1" />
    </svg>
  );
}
const sections = [
  { kind: "helmet", label: "Helm", reset: "Helm standar", Icon: HelmetIcon },
  { kind: "jacket", label: "Jaket", reset: "Lepas jaket", Icon: Shirt },
] as const;

export function ShowroomGearCatalog({
  data,
  busy,
  onBuy,
  onEquip,
  status,
  actions,
}: {
  data: GarasiSnapshot;
  busy: boolean;
  onBuy: (kind: GearKind, id: string, name: string, price: number, image: string) => void;
  onEquip: (kind: GearKind, id: string) => void;
  status: ReactNode;
  actions: ReactNode;
}) {
  const { cash, hasWarung, owned } = data.garasi;
  const [section, setSection] = useState<(typeof sections)[number]>(sections[0]);
  const [choices, setChoices] = useState<Partial<Record<GearKind, string>>>({});
  const { kind, reset } = section;
  const items = data.catalog[kind];
  const equipped = owned.find((o) => o.kind === kind && o.equipped)?.itemId;
  const selected = items.find((item) => item.id === (choices[kind] ?? equipped)) ?? items[0];
  const mine = (id: string) => owned.some((o) => o.kind === kind && o.itemId === id);
  const shortfall = selected && !mine(selected.id) && cash != null ? selected.price - cash : 0;
  return (
    <div className="showroom-gear-catalog">
      {selected ? (
        <ShowroomGearPreview kind={kind} item={selected} />
      ) : (
        <p className="gear-empty">Belum ada {section.label.toLowerCase()}.</p>
      )}
      <div className="gear-shelf">
        <nav className="gear-tabs" aria-label="Jenis perlengkapan">
          {sections.map((tab) => (
            <button
              type="button"
              key={tab.kind}
              disabled={busy}
              aria-pressed={kind === tab.kind}
              onClick={() => setSection(tab)}
            >
              <tab.Icon aria-hidden />
              {tab.label}
            </button>
          ))}
        </nav>
        <div
          key={kind}
          className="gear-options"
          role="group"
          aria-label={"Pilihan " + section.label.toLowerCase()}
        >
          {items.map((item) => {
            const active = equipped === item.id,
              purchased = mine(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className="gear-option"
                aria-pressed={selected?.id === item.id}
                disabled={busy}
                onClick={() => setChoices((old) => ({ ...old, [kind]: item.id }))}
              >
                <img src={gearThumbnail(kind, item.id)} alt="" draggable={false} />
                <strong>{item.name}</strong>
                <span className={purchased ? "gear-owned" : undefined}>
                  {purchased ? (
                    <>
                      <Check size={16} strokeWidth={3} aria-hidden />
                      {active ? "Dipakai" : "Dimiliki"}
                    </>
                  ) : (
                    <>
                      <KasMoneyIcon />
                      {rupiah(item.price)}
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <div className="gear-checkout">
          {status}
          {actions ??
            (selected && (
              <>
                {shortfall > 0 && <p role="status">Kas usaha kurang {rupiah(shortfall)}.</p>}
                {equipped === selected.id ? (
                  <GameButton
                    className="game-button-soft"
                    disabled={busy}
                    onClick={() => onEquip(kind, "none")}
                  >
                    {reset}
                  </GameButton>
                ) : mine(selected.id) ? (
                  <GameButton
                    disabled={busy || !hasWarung}
                    onClick={() => onEquip(kind, selected.id)}
                  >
                    Pakai {section.label.toLowerCase()}
                  </GameButton>
                ) : (
                  <GameButton
                    aria-haspopup="dialog"
                    aria-label={`Beli ${selected.name} ${rupiah(selected.price)}`}
                    disabled={busy || !hasWarung || cash == null || shortfall > 0}
                    onClick={() =>
                      onBuy(
                        kind,
                        selected.id,
                        selected.name,
                        selected.price,
                        gearThumbnail(kind, selected.id),
                      )
                    }
                  >
                    <PurchaseAmount amount={selected.price} />
                  </GameButton>
                )}
              </>
            ))}
        </div>
      </div>
    </div>
  );
}
