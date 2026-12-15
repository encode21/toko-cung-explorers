import { useEffect, useState } from "react";
import { useAccount } from "@/auth/useSession";
import { gameDate, gameDateLabel, gameDateStart } from "@/game/time/calendar";
import { openWarungPanel } from "@/game/warung/store";
import { rupiah } from "@/game/warung/model";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { useSpending } from "@/state/spending";
import { useHud } from "@/state/hud-store";
import { useGameUi } from "@/state/game-ui-store";
import { useFishing } from "@/game/fishing/store";
import { useEasyJobs } from "@/game/easyjobs/store";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { GameButton } from "@/ui/game-ui/GamePanel";
import "./daily-recap.css";

type Recap = {
  date: string;
  warung: { sales: number; costs: number; profit: number } | null;
};
const CHECK_MS = 30_000; // 15 game minutes

/**
 * Rekap harian in-game (FEAT-166): once the game day rolls over (48 real minutes) show the day that
 * just ended. In-game only, never a push. Offline for several game days → only the last one.
 */
export function DailyRecapCard() {
  const uid = useAccount((s) => (s.user && !s.user.guest ? s.user.id : null));
  const [recap, setRecap] = useState<Recap | null>(null);
  const toast = useGame((s) => !!s.toast);
  const spending = useSpending((s) => s.pending.length > 0);
  const blocked = useGameUi((s) => s.traveling || s.panels > 0 || s.portrait);
  const sheet = useHud((s) => s.sheet);
  const fishing = useFishing((s) => s.open);
  const picking = useEasyJobs((s) => !!s.harvest);
  useEffect(() => {
    setRecap(null);
    if (!uid) return;
    const key = `world-recap-seen:${uid}`;
    let stop = false;
    const check = async () => {
      const today = gameDate(Date.now());
      let seen: string | null = null;
      try {
        seen = localStorage.getItem(key);
      } catch {
        // Private mode: fall through and show it once per page load.
      }
      if (seen === today) return;
      try {
        localStorage.setItem(key, today);
      } catch {
        // see above
      }
      const r = await worldRequest<Recap>("daily-recap").catch(() => null);
      if (!stop && r?.warung && (r.warung.sales || r.warung.costs)) setRecap(r);
    };
    void check();
    const timer = window.setInterval(() => void check(), CHECK_MS);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [uid]);
  if (!recap?.warung || blocked || toast || spending || sheet || fishing || picking) return null;
  const { sales, costs, profit } = recap.warung;
  const close = () => setRecap(null);
  return (
    <div className="daily-recap" role="dialog" aria-label="Rekap harian">
      <header>
        <PhoneAppArtwork kind="warung" />
        <div>
          <strong>Rekap harian</strong>
          {gameDateLabel(gameDateStart(recap.date))}
        </div>
      </header>
      <dl>
        <dt>Penjualan</dt>
        <dd>{rupiah(sales)}</dd>
        <dt>Biaya</dt>
        <dd>{rupiah(costs)}</dd>
        <dt>{profit === 0 ? "Impas" : profit > 0 ? "Laba" : "Rugi"}</dt>
        <dd className={profit === 0 ? "" : profit > 0 ? "daily-recap-up" : "daily-recap-down"}>
          {rupiah(Math.abs(profit))}
        </dd>
      </dl>
      <div className="daily-recap-actions">
        <GameButton
          type="button"
          className="daily-recap-primary"
          onClick={() => {
            close();
            openWarungPanel("laporan");
          }}
        >
          Lihat laporan
        </GameButton>
        <GameButton type="button" onClick={close}>
          Tutup
        </GameButton>
      </div>
    </div>
  );
}
