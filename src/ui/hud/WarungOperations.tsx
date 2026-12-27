import { useEffect, useRef, useState } from "react";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { HudMenuArtwork } from "./HudMenuArtwork";
import { StaffPanel } from "@/game/staff/StaffPanel";
import { openWarungPanel, useWarung, warungCommand } from "@/game/warung/store";
import { rupiah } from "@/game/warung/model";
import { HoursCard, RentCard } from "./WarungLifeCards";
import { CityLotQueue, WarungLotCard } from "./WarungLotPicker";
import { WarungReportCard } from "./WarungReportCard";
import { UpgradeSection } from "./WarungUpgradeSection";
import "./warung-operations.css";

const SECTIONS = [
  { id: "report", label: "Untung/rugi", art: "notes" },
  { id: "schedule", label: "Jam & karyawan", art: "calendar" },
  { id: "rent", label: "Tagihan", art: "cngbank" },
  { id: "upgrade", label: "Naik level", art: "warung" },
  { id: "lot", label: "Lokasi", art: "map" },
] as const;

export function WarungOperations({ openReport }: { openReport: boolean }) {
  const data = useWarung((s) => s.data);
  const busy = useWarung((s) => s.busy);
  const error = useWarung((s) => s.error);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<(typeof SECTIONS)[number]["id"]>(() =>
    !openReport && data?.rent?.owedDays ? "rent" : "report",
  );
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [section]);

  const w = data?.warung;
  if (!data || !w) return null;
  return (
    <>
      <div
        className="warung-manager-switch warung-manager-switch--operations"
        role="group"
        aria-label="Pengaturan operasional"
      >
        {SECTIONS.map(({ id, label, art }) => (
          <button
            key={id}
            type="button"
            aria-pressed={section === id}
            onClick={() => setSection(id)}
          >
            <PhoneAppArtwork kind={art} />
            {label}
          </button>
        ))}
      </div>
      <div ref={bodyRef} className="warung-manager-body warung-operations" data-task="operasional">
        {error && (
          <p className="warung-error" role="alert">
            {error}
          </p>
        )}
        {section === "report" && <WarungReportCard />}
        {section === "schedule" && (
          <>
            <div className="warung-list">
              <button
                type="button"
                className="warung-secondary"
                onClick={() => openWarungPanel("kurir")}
              >
                {w.level < 4 ? "Admin & kurir · Warung Lv. 4" : "Admin & kurir · Pesan antar"}
              </button>
              <HoursCard />
              <label className="warung-toggle">
                <i className="warung-art">
                  <HudMenuArtwork kind="warung-work" />
                </i>
                <span>
                  <strong>Lowongan part-time</strong>
                  <small>Upah pemain 20% dari penjualan.</small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={w.hiring}
                  disabled={busy}
                  onChange={(e) => void warungCommand("hire", { hiring: e.target.checked })}
                />
              </label>
            </div>
            <StaffPanel business="warung" />
          </>
        )}
        {section === "rent" &&
          (data.rent?.kind === "gang" || data.rent?.owedDays ? (
            <RentCard />
          ) : (
            <section className="warung-scene">
              <img src="/assets/beginner-guide/warung-buka.webp" alt="" />
              <div>
                <h4>{data.rent ? "Sewa sudah lunas" : "Belum ada tagihan"}</h4>
                {data.rent && (
                  <p>
                    {rupiah(data.rent.daily)}/hari · {String(data.rent.dueHour).padStart(2, "0")}.00
                    WIB
                  </p>
                )}
              </div>
            </section>
          ))}
        {section === "upgrade" && <UpgradeSection />}
        {section === "lot" && data.cityLots?.enabled && (
          <CityLotQueue
            city={data.cityLots}
            busy={busy}
            onJoin={(tier) => void warungCommand("city_queue_join", { tier })}
            onLeave={() => void warungCommand("city_queue_leave")}
            onAccept={() => void warungCommand("city_offer_accept")}
          />
        )}
        {section === "lot" &&
          (data.lotMarket ? (
            <WarungLotCard
              lots={data.lotMarket}
              cash={w.cash}
              busy={busy}
              onMove={(lot) => void warungCommand("move_lot", { lot })}
            />
          ) : (
            <div className="warung-operation-detail">
              <i className="warung-art">
                <PhoneAppArtwork kind="map" />
              </i>
              <p>Daftar kavling belum tersedia.</p>
            </div>
          ))}
      </div>
    </>
  );
}
