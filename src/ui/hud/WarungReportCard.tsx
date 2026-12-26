import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChartColumn, ChevronDown } from "lucide-react";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { worldRequest } from "@/services/world/client";
import { useWarung } from "@/game/warung/store";
import { rupiah } from "@/game/warung/model";
import { JOURNAL_LABEL } from "@/game/warung/journal";
import "./warung-report.css";

interface Totals {
  sales: number;
  costs: number;
  salary: number;
  guardSales: number;
  profit: number;
  profitWithoutStaff: number;
  byType: Record<string, number>;
}
interface Report {
  today: Totals;
  yesterday: Totals;
  month: Totals;
  days: { date: string; sales: number; costs: number }[];
  labels: Record<"title" | "note" | "staff_gain" | "staff_loss", string>;
}

const PERIODS = [
  ["month", "Bulan ini"],
  ["today", "Hari ini"],
  ["yesterday", "Kemarin"],
] as const;
const result = (n: number) => (n < 0 ? "Rugi" : n > 0 ? "Untung" : "Impas");
const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00+07:00`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  });

/** Laba/rugi warung from the cash journal: today, yesterday, this month and a 30-day omzet chart (WIB dates). */
export function WarungReportCard() {
  const newest = useWarung((s) => s.data?.journal[0]?.id);
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const [period, setPeriod] = useState<(typeof PERIODS)[number][0]>("month");
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    worldRequest<{ report: Report }>("warung", { action: "report" })
      .then((r) => live && (setReport(r.report), setFailed(false)))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [newest]);
  if (!report)
    return (
      <p className="warung-hint">{failed ? "Laporan belum bisa dimuat." : "Memuat laporan…"}</p>
    );
  const t = report.labels;
  const { profit, sales, costs } = report[period];
  const peak = Math.max(1, ...report.days.map((d) => Math.max(d.sales, d.costs)));
  const day = picked !== null ? report.days[picked] : null;
  const staffDelta = report.month.profit - report.month.profitWithoutStaff;
  const hasStaff = report.month.salary > 0 || report.month.guardSales > 0;
  return (
    <section className="warung-report" aria-label={t.title}>
      <div className="warung-scene">
        <img
          src={`/assets/beginner-guide/${profit < 0 ? "warung-stok" : "warung-catatan"}.webp`}
          alt=""
        />
        <div>
          <div className="warung-report-period" role="group" aria-label="Periode laporan">
            {PERIODS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={period === id}
                onClick={() => setPeriod(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="warung-report-result" aria-live="polite" aria-atomic="true">
            <KasMoneyIcon key={period} />
            <div>
              <span>{result(profit)}</span>
              <strong data-negative={profit < 0 || undefined}>{rupiah(Math.abs(profit))}</strong>
            </div>
          </div>
          <div className="warung-report-stats">
            <div>
              <ArrowDownLeft aria-hidden />
              <span>Penjualan</span>
              <strong>{rupiah(sales)}</strong>
            </div>
            <div>
              <ArrowUpRight aria-hidden />
              <span>Pengeluaran</span>
              <strong>{rupiah(costs)}</strong>
            </div>
          </div>
        </div>
      </div>
      <details
        className="warung-report-detail"
        onToggle={(e) => {
          if (e.currentTarget.open) e.currentTarget.scrollIntoView({ block: "start" });
        }}
      >
        <summary>
          <ChartColumn size={20} aria-hidden />
          Grafik & rincian
          <ChevronDown size={18} aria-hidden />
        </summary>
        <div
          className="warung-report-chart"
          role="group"
          aria-label="Penjualan dan pengeluaran 30 hari terakhir"
        >
          {report.days.map((d, i) => (
            <button
              key={d.date}
              type="button"
              aria-pressed={picked === i}
              aria-label={`${dayLabel(d.date)}: penjualan ${rupiah(d.sales)}, pengeluaran ${rupiah(d.costs)}`}
              onClick={() => setPicked(picked === i ? null : i)}
            >
              <i style={{ height: `${(d.sales / peak) * 100}%` }} />
              <i data-cost style={{ height: `${(d.costs / peak) * 100}%` }} />
            </button>
          ))}
        </div>
        <p className="warung-report-legend" aria-live="polite">
          {day ? dayLabel(day.date) : "30 hari"}
          <span data-key="sales">Penjualan {day && rupiah(day.sales)}</span>
          <span data-key="costs">Pengeluaran {day && rupiah(day.costs)}</span>
          {day && (
            <b>
              {result(day.sales - day.costs)} {rupiah(Math.abs(day.sales - day.costs))}
            </b>
          )}
        </p>
        <h4>Rincian bulan ini</h4>
        <ul className="warung-report-lines">
          <li>
            <span>Penjualan</span>
            <b>{rupiah(report.month.sales)}</b>
          </li>
          {Object.entries(report.month.byType)
            .sort((a, b) => b[1] - a[1])
            .map(([type, v]) => (
              <li key={type}>
                <span>{type === "THEFT" ? "Kemalingan" : (JOURNAL_LABEL[type] ?? type)}</span>
                <b data-negative>−{rupiah(v)}</b>
              </li>
            ))}
          <li data-total>
            <span>{result(report.month.profit)}</span>
            <b data-negative={report.month.profit < 0 || undefined}>
              {rupiah(Math.abs(report.month.profit))}
            </b>
          </li>
        </ul>
        {hasStaff && (
          <p className="warung-hint">
            {(staffDelta >= 0 ? t.staff_gain : t.staff_loss).replace(
              ":amount",
              rupiah(Math.abs(staffDelta)),
            )}{" "}
            (perkiraan)
          </p>
        )}
        <p className="warung-hint">{t.note}</p>
      </details>
    </section>
  );
}
