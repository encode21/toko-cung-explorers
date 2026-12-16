import { useEffect, useId, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useAccount } from "@/auth/useSession";
import { useEasyJobs } from "@/game/easyjobs/store";
import { useFishing } from "@/game/fishing/store";
import { gameDate, gameDateLabel, gameDateStart } from "@/game/time/calendar";
import { rupiah } from "@/game/warung/model";
import { openWarungPanel } from "@/game/warung/store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { useGameUi } from "@/state/game-ui-store";
import { useSpending } from "@/state/spending";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import "./daily-recap.css";

type Recap = {
  date: string;
  warung: { sales: number; costs: number; profit: number } | null;
};

/** Only the last completed game day is reported, even after a longer absence. */
function AccountRecap({ accountId, visible }: { accountId: string; visible: boolean }) {
  const [recap, setRecap] = useState<(Recap & { checkedOn: string }) | null>(null);
  const key = `world-recap-seen:${accountId}`;
  const titleId = useId();
  useEffect(() => {
    let active = true;
    let pending = false;
    let checkedDay: string | null = null;
    const check = async () => {
      const today = gameDate(Date.now());
      if (pending || checkedDay === today) return;
      if (checkedDay) setRecap(null);
      try {
        if (localStorage.getItem(key) === today) {
          checkedDay = today;
          return;
        }
      } catch {
        // Keep using the in-memory marker when browser storage is unavailable.
      }
      pending = true;
      try {
        const completed = await worldRequest<Recap>("daily-recap");
        if (!active || gameDate(Date.now()) !== today) return;
        checkedDay = today;
        setRecap({ ...completed, checkedOn: today });
      } catch {
        // Retry on the next check if the report is unavailable.
      } finally {
        pending = false;
      }
    };
    void check();
    const timer = window.setInterval(check, 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [key]);

  // A pending card must survive a reload while another HUD surface is covering it.
  useEffect(() => {
    if (!visible || !recap) return;
    try {
      localStorage.setItem(key, recap.checkedOn);
    } catch {
      // checkedDay still prevents repeats for this session.
    }
  }, [key, recap, visible]);

  if (!visible || !recap?.warung) return null;
  const { sales, costs, profit } = recap.warung;
  if (!sales && !costs) return null;
  const result = profit > 0 ? "Laba" : profit < 0 ? "Rugi" : "Impas";
  const close = () => setRecap(null);

  return (
    <section
      role="dialog"
      aria-labelledby={titleId}
      data-hud-control
      data-ui-panel
      className="game-panel game-light daily-recap"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          close();
        }
      }}
    >
      <header className="daily-recap-heading">
        <PhoneAppArtwork kind="warung" />
        <div>
          <h2 id={titleId}>Rekap harian</h2>
          <time dateTime={recap.date}>{gameDateLabel(gameDateStart(recap.date))}</time>
        </div>
      </header>
      <dl className="daily-recap-ledger">
        <div>
          <dt>Penjualan</dt>
          <dd>{rupiah(sales)}</dd>
        </div>
        <div>
          <dt>Biaya</dt>
          <dd>{rupiah(costs)}</dd>
        </div>
        <div className="daily-recap-result" data-result={result}>
          <dt>{result}</dt>
          <dd>{rupiah(Math.abs(profit))}</dd>
        </div>
      </dl>
      <footer className="daily-recap-actions">
        <GameButton
          onClick={() => {
            close();
            openWarungPanel("laporan");
          }}
        >
          Lihat laporan <ArrowRight size={16} aria-hidden />
        </GameButton>
        <GameButton className="game-button-soft" onClick={close}>
          Tutup
        </GameButton>
      </footer>
    </section>
  );
}

export function DailyRecapCard({ visible }: { visible: boolean }) {
  const accountId = useAccount((s) => (s.user && !s.user.guest ? s.user.id : null));
  const toast = useGame((s) => !!s.toast);
  const spending = useSpending((s) => s.pending.length > 0);
  const blocked = useGameUi(
    (s) => s.traveling || s.panels > 0 || s.portrait || s.storeIntro || s.showroomIntro,
  );
  const fishing = useFishing((s) => s.open);
  const picking = useEasyJobs((s) => !!s.harvest);
  return accountId ? (
    <AccountRecap
      key={accountId}
      accountId={accountId}
      visible={visible && !blocked && !toast && !spending && !fishing && !picking}
    />
  ) : null;
}
