import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  Clock3,
  DoorOpen,
  Fish,
  Info,
  Mountain,
  TrendingUp,
} from "lucide-react";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { useWarung, warungCommand, openWarungPanel } from "@/game/warung/store";
import {
  renovationMinutesLeft,
  rupiah,
  type MyWarung,
  type UpgradePreview,
  type WarungRenovation,
} from "@/game/warung/model";
import { useWarungBuilding } from "@/game/warung/use-warung-building";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import type { WaypointId } from "@/game/navigation/map-destinations";
import { HudMenuArtwork } from "./HudMenuArtwork";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { WarungRenovationConfirm } from "./WarungRenovationConfirm";
import "./warung-upgrade.css";

const UpgradeBuildingPreview = lazy(() => import("@/game/warung/UpgradeBuildingPreview"));

const GROUPS = [
  { id: "laku", title: "Lebih laku", art: <HudMenuArtwork kind="warung-shop" /> },
  { id: "buka", title: "Yang baru", art: <PhoneAppArtwork kind="inventory" /> },
  { id: "tampilan", title: "Bangunan baru", art: <PhoneAppArtwork kind="warung" /> },
  { id: "biaya", title: "Biaya baru", art: <KasMoneyIcon /> },
] satisfies { id: UpgradePreview["lines"][number]["group"]; title: string; art: ReactNode }[];

function guide(id: WaypointId) {
  useGame.getState().setWaypoint(id);
  useHud.getState().setSheet(null);
}

/** Things to do while the warung is closed for works. */
export function RenovationMeanwhile({ withIcons = false }: { withIcons?: boolean }) {
  const text = useWarung((s) => s.data?.warung?.renovationText?.["meanwhile"]);
  return (
    <div className="warung-upgrade-meanwhile">
      {withIcons ? <h5>Sambil menunggu</h5> : text && <p>{text}</p>}
      <div>
        <button type="button" className="warung-secondary" onClick={() => guide("venue-fishing")}>
          {withIcons && <Fish size={16} aria-hidden />}
          Mancing
        </button>
        <button
          type="button"
          className="warung-secondary"
          onClick={() => guide("venue-helicopter")}
        >
          {withIcons && <Mountain size={16} aria-hidden />}
          Naik gunung
        </button>
        <button
          type="button"
          className="warung-secondary"
          onClick={() => useHud.getState().setSheet("ojek")}
        >
          {withIcons && <PhoneAppArtwork kind="ojek" />}
          Narik ojek
        </button>
      </div>
    </div>
  );
}

function RenovationProgress({ renovation }: { renovation: WarungRenovation }) {
  const [minutes, setMinutes] = useState(() => renovationMinutesLeft(renovation));
  useEffect(() => {
    const update = () => setMinutes(renovationMinutesLeft(renovation));
    update();
    const timer = window.setInterval(update, 1_000);
    return () => window.clearInterval(timer);
  }, [renovation]);
  const estimate = Number.isFinite(minutes) ? minutes : renovation.minutesLeft;

  return (
    <div className="warung-renovation-work">
      <div className="warung-renovation-track" data-waiting={estimate === 0 || undefined}>
        {estimate > 0 ? (
          <>
            <span className="sr-only">Estimasi selesai </span>
            {`±${estimate} menit`}
          </>
        ) : estimate === 0 ? (
          "Menunggu pembaruan"
        ) : (
          "Estimasi belum tersedia"
        )}
      </div>
      {estimate !== 0 && <p>Sedang dikerjakan…</p>}
    </div>
  );
}

function standardRenovationRules(text: string) {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .match(
      /^Selama renovasi warung tutup: (.+?)\. Kamu tetap boleh masuk, (.+?)\. Gaji karyawan dan tagihan yang jatuh tempo selama renovasi dibebaskan\.?$/i,
    );
}

function RenovationRules({ text }: { text: string }) {
  // Show the standard message as cards and preserve custom server wording as supplied.
  const rules = standardRenovationRules(text);
  const tiles = rules && [
    {
      tone: "closed",
      label: "Toko tutup",
      detail: rules[1],
      icon: <PhoneAppArtwork kind="warung" />,
    },
    { tone: "access", label: "Bisa masuk", detail: rules[2], icon: <DoorOpen aria-hidden /> },
    {
      tone: "fees",
      label: "Bebas biaya",
      detail: "Gaji dan tagihan jatuh tempo",
      icon: <KasMoneyIcon />,
    },
  ];
  return (
    <section className="warung-renovation-rules">
      <h5>Selama renovasi</h5>
      {tiles ? (
        <ul>
          {tiles.map(({ label, detail, icon, tone }) => (
            <li key={tone} data-tone={tone}>
              {icon}
              <strong>{label}</strong>
              <p>{detail}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="warung-renovation-policy">
          <Info size={16} aria-hidden />
          <p>{text}</p>
        </div>
      )}
    </section>
  );
}

function ActiveRenovation({
  warung,
  renovation,
}: {
  warung: MyWarung;
  renovation: WarungRenovation;
}) {
  const damage = warung.damage?.status === "repairing" ? warung.damage : null;
  const rules = warung.renovationText?.["rules"];

  return (
    <section className="warung-upgrade-state warung-upgrade-state--active">
      <header className="warung-renovation-banner">
        <img
          className="warung-renovation-building"
          src="/assets/hud/warung-renovation.webp"
          alt=""
        />
        <div className="warung-renovation-main">
          <div className="warung-renovation-target">
            <h4>{damage ? "Warung sedang diperbaiki" : "Warung sedang direnovasi"}</h4>
            <span className="warung-renovation-target-badge">
              {damage ? damage.name : renovation.levelName}
            </span>
          </div>
          {!damage && (
            <span
              className="warung-upgrade-levels"
              aria-label={`Level ${warung.level} ke level ${renovation.level}`}
            >
              <span>Lv. {warung.level}</span>
              <ArrowRight size={17} aria-hidden />
              <strong>Lv. {renovation.level}</strong>
            </span>
          )}
          <RenovationProgress renovation={renovation} />
        </div>
      </header>
      <div className="warung-renovation-extras">
        {rules && <RenovationRules text={rules} />}
        <RenovationMeanwhile withIcons />
      </div>
    </section>
  );
}

/** Operasional → Naik level: every effect of the next level, a before/after building preview, then renovation. */
export function UpgradeSection() {
  const w = useWarung((s) => s.data?.warung);
  const busy = useWarung((s) => s.busy);
  const building = useWarungBuilding(w);
  const [confirming, setConfirming] = useState(false);
  if (!w || !building) return null;
  const t = w.renovationText ?? {};

  if (w.damage?.status === "damaged") {
    return (
      <div className="warung-operation-detail">
        <h4>Perbaiki warung dulu</h4>
        <p>Warung terkena {w.damage.name}.</p>
        <button type="button" className="warung-cta" onClick={() => openWarungPanel("home")}>
          Lihat kerusakan
        </button>
      </div>
    );
  }
  if (w.renovation) {
    return <ActiveRenovation warung={w} renovation={w.renovation} />;
  }

  const p = w.upgradePreview;
  if (!p) {
    return (
      <div className="warung-operation-detail warung-upgrade warung-upgrade-state">
        <div className="warung-upgrade-state-icon">
          <TrendingUp size={30} aria-hidden />
        </div>
        <h4>{w.nextUpgradeCost === null ? "Level tertinggi" : "Rincian belum tersedia"}</h4>
      </div>
    );
  }

  const canUpgrade = w.cash >= p.cost;
  const needsRenovation = p.renovationMinutes > 0;
  return (
    <div className="warung-operation-detail warung-upgrade">
      <header className="warung-upgrade-heading">
        <h4>
          {w.levelName}
          <ArrowRight size={18} aria-hidden />
          {p.name}
        </h4>
        <span className="warung-upgrade-levels" aria-label={`Level ${w.level} ke level ${p.level}`}>
          <span>Lv. {w.level}</span>
          <ArrowRight size={14} aria-hidden />
          <strong>Lv. {p.level}</strong>
        </span>
      </header>

      <div className="warung-upgrade-overview">
        <figure className="warung-upgrade-building">
          <Suspense
            fallback={
              <div className="warung-upgrade-preview" aria-label="Memuat pratinjau bangunan" />
            }
          >
            <UpgradeBuildingPreview level={w.level} next={p.level} {...building} />
          </Suspense>
          <figcaption>Geser untuk memutar bangunan</figcaption>
        </figure>

        <section className="warung-upgrade-purchase" aria-label="Biaya naik level">
          <h5>{needsRenovation ? "Renovasi warung" : "Naik level warung"}</h5>
          {!canUpgrade && (
            <div className="warung-upgrade-shortfall" role="status">
              <div className="warung-life-bar" aria-hidden>
                <i style={{ width: `${Math.max(0, (w.cash / p.cost) * 100)}%` }} />
              </div>
              Kurang <strong>{rupiah(p.cost - w.cash)}</strong>
            </div>
          )}
          {needsRenovation && (
            <p className="warung-upgrade-duration">
              <Clock3 size={16} aria-hidden />
              <span>
                {p.renovationGameDays} hari game · <small>±{p.renovationMinutes} menit</small>
              </span>
            </p>
          )}
          <button
            type="button"
            className="warung-cta warung-upgrade-pay"
            aria-label={
              busy
                ? "Memproses…"
                : `${needsRenovation ? "Mulai renovasi" : "Naik level sekarang"} seharga ${rupiah(p.cost)}`
            }
            aria-haspopup={needsRenovation ? "dialog" : undefined}
            disabled={busy || !canUpgrade}
            onClick={(event) => {
              if (needsRenovation) {
                event.currentTarget.focus();
                setConfirming(true);
              } else {
                const current = useWarung.getState().data?.warung;
                if (
                  current?.id === w.id &&
                  !current.renovation &&
                  current.damage?.status !== "damaged" &&
                  current.upgradePreview?.level === p.level &&
                  !(current.upgradePreview.renovationMinutes > 0) &&
                  current.upgradePreview.cost === p.cost &&
                  current.cash >= p.cost
                ) {
                  void warungCommand("upgrade");
                }
              }
            }}
          >
            {busy ? "Memproses…" : <PurchaseAmount amount={p.cost} />}
          </button>
        </section>
      </div>

      {needsRenovation && t["rules"] && (
        <p className="warung-upgrade-rules">
          <i className="warung-art">
            <HudMenuArtwork kind="warung-closed" />
          </i>
          <span>
            {standardRenovationRules(t["rules"])
              ? "Selama renovasi, warung tutup dan bebas gaji serta tagihan baru."
              : t["rules"]}
          </span>
        </p>
      )}

      <div className="warung-upgrade-benefits">
        <h5>Setelah naik level</h5>
        <div className="warung-upgrade-groups">
          {GROUPS.map(({ id, title, art }) => {
            const lines = p.lines.filter((l) => l.group === id);
            if (!lines.length) return null;
            return (
              <section key={id} data-group={id}>
                <h6>
                  <i className="warung-art">{art}</i>
                  {title}
                </h6>
                <ul>
                  {lines.map((l, index) => (
                    <li key={`${id}-${index}`}>
                      {id === "biaya" ? (
                        <ArrowRight size={13} aria-hidden />
                      ) : (
                        <Check size={13} aria-hidden />
                      )}
                      <span>{l.text}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
      {confirming && needsRenovation && (
        <WarungRenovationConfirm warung={w} action="upgrade" onClose={() => setConfirming(false)} />
      )}
    </div>
  );
}
