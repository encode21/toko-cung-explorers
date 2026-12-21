import { useEffect } from "react";
import { ArrowRight, Flag, Heart, ShoppingBasket, Star, Store } from "lucide-react";
import { openWarungPanel } from "@/game/warung/store";
import { rupiah } from "@/game/warung/model";
import { formatTime } from "@/game/mandalika/racing";
import { useProfile } from "@/identity/profile-store";
import type { ReturnVisit } from "./use-welcome";
import { useHud } from "@/state/hud-store";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { PhoneAppArtwork } from "../PhoneAppArtwork";
import "./adventure.css";

export function Welcome({ data }: { data: ReturnVisit }) {
  const profile = useProfile((s) => s.profile);
  const setSheet = useHud((s) => s.setSheet);
  useEffect(() => {
    try {
      localStorage.setItem("ad-visit-" + profile?.id, String(data.visit));
    } catch {
      /* DailyRuntime also remembers prompts for this page. */
    }
  }, [profile?.id, data.visit]);
  const { claim, sales, market, missions, record, votes } = data;
  const date = new Date(data.since).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <GameModal
      title="Selamat datang kembali"
      className="game-light adventure adventure-welcome"
      onClose={() => setSheet(null)}
      bodyClassName="adventure-body"
    >
      <div className="adventure-greeting">
        <PhoneAppArtwork kind="passport" />
        <div>
          <h3>Halo, {profile?.displayName}!</h3>
          <p>Terakhir bermain {date} WIB</p>
        </div>
      </div>
      {sales > 0 && (
        <button className="adventure-row" onClick={() => openWarungPanel("laporan")}>
          <Store /> Penjualan sejak kamu pergi <strong>+{rupiah(sales)}</strong>
        </button>
      )}
      {market && (
        <div className="adventure-row">
          <ShoppingBasket /> {market.name} / kg{" "}
          <strong>
            {rupiah(market.before)} → {rupiah(market.price)}
          </strong>
        </div>
      )}
      {votes > 0 && (
        <div className="adventure-row">
          <Heart /> Suara baru di Car Meet <strong>+{votes}</strong>
        </div>
      )}
      {missions > 0 && (
        <div className="adventure-row">
          <Star fill="currentColor" /> Klaim misi sesi lalu <strong>{missions} misi</strong>
        </div>
      )}
      {record && (
        <div className="adventure-row">
          <Flag /> Rekor sesi lalu · {record.class} <strong>{formatTime(record.elapsed)}</strong>
        </div>
      )}
      {!sales && !market && !votes && !missions && !record && (
        <p className="adventure-caption">Belum ada perubahan sejak sesi terakhir.</p>
      )}
      <GameButton
        className="adventure-action"
        onClick={() => setSheet(claim ? "levels" : record || votes ? "racing" : "passport")}
      >
        {claim
          ? `Klaim hadiah level ${claim}`
          : record
            ? "Pecahkan rekor di Mandalika"
            : votes
              ? "Buka Mandalika Racing"
              : "Lanjutkan koleksi stempel"}{" "}
        <ArrowRight size={17} />
      </GameButton>
    </GameModal>
  );
}
