import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useEffect, useState } from "react";
import { Check, ChevronDown, MapPin, UsersRound } from "lucide-react";
import { canLeaveHome } from "@/game/home/model";
import { travelToCourt, useHome } from "@/game/home/store";
import { useProlog } from "@/game/prolog/store";
import { SITES, siteByKey, type Site } from "@/game/venues/layout";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import "./home-game.css";

const padelSites = SITES.filter((s) => s.sport === "padel");
export function HomeGameShortcut() {
  return (
    <button
      type="button"
      data-home-games
      data-hud-control
      aria-label="Main Game"
      aria-haspopup="dialog"
      className="home-game-shortcut"
      onClick={() => useHud.getState().setSheet("home-games")}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="33" r="30" fill="#ca562d" />
        <circle cx="32" cy="30" r="29" fill="#ff9134" stroke="#fff0ba" strokeWidth="2" />
        <path
          d="M10 21Q16 8 29 7"
          fill="none"
          stroke="#ffca71"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M22 18Q15 17 12 28L9 40Q8 48 15 48Q19 48 25 40H39Q45 48 49 48Q56 48 55 40L52 28Q49 17 42 18L35 20H29Z"
          fill="#fff9ef"
          stroke="#8f4032"
          strokeWidth="2.5"
        />
        <path d="M17 30h10m-5-5v10" stroke="#534062" strokeWidth="4" strokeLinecap="round" />
        <circle cx="42" cy="26" r="2.6" fill="#f05d69" />
        <circle cx="47" cy="31" r="2.6" fill="#57c083" />
        <circle cx="37" cy="31" r="2.6" fill="#54b5e3" />
        <path
          d="M13 42Q16 43 19 40M51 42Q48 43 45 40"
          stroke="#e4c3b9"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
      <span>Main Game</span>
    </button>
  );
}

function invite(name: string, site: Site) {
  const hud = useHud.getState();
  if (hud.chatDraft.trim()) {
    useGame
      .getState()
      .setToast("Masih ada draf di chat. Kirim atau hapus dulu sebelum mengajak teman.");
  } else {
    hud.setChatChannel("world");
    hud.setChatDraft(
      `Ayo main ${name} di ${site.label}! Dari rumah, buka Main Game lalu pilih ${name}.`,
    );
  }
  hud.setSheet("chat");
}

function Preview({ site, thumbnail = false }: { site: Site; thumbnail?: boolean }) {
  return (
    <img
      src={`/assets/home/game-${site.key}.webp`}
      alt={thumbnail ? "" : site.label}
      draggable={false}
    />
  );
}

export function HomeGamePanel({ onCloseAutoFocus }: { onCloseAutoFocus: (event: Event) => void }) {
  const inside = useHome((s) => s.inside);
  const leaving = useHome((s) => s.leaving);
  const canExit = useProlog((s) => canLeaveHome(s.data));
  const [selected, select] = useState(0);
  const [padel, setPadel] = useState<Site>(() => siteByKey("kemang")!);
  const [details, setDetails] = useState(false);
  const games = [
    {
      name: "Padel",
      site: padel,
      description: "Main tunggal atau ganda. Rebut 7 poin lebih dulu untuk menang!",
    },
    {
      name: "Tenis",
      site: siteByKey("tennis")!,
      description: "Arahkan pukulan ke sudut lapangan dan raih 7 poin lebih dulu!",
    },
    {
      name: "Sepak Bola",
      site: siteByKey("gbk")!,
      description: "Main 5 lawan 5. Cetak 5 gol atau unggul saat waktu habis!",
    },
    {
      name: "Basket",
      site: siteByKey("basketball")!,
      description: "Basket 3 lawan 3. Cetak 11 poin atau unggul dalam 3 menit!",
    },
  ];

  const game = games[selected]!;
  const { site } = game;
  const blocked = !canExit || leaving;
  useEffect(() => {
    if (!inside && useHud.getState().sheet === "home-games") useHud.getState().setSheet(null);
  }, [inside]);
  if (!inside) return null;

  return (
    <GameModal
      title="Game Party Bersama"
      className="home-games"
      bodyClassName="game-scroll-flush"
      closeLabel="Tutup Main Game"
      onClose={() => useHud.getState().setSheet(null)}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <div className="home-games-card">
        <div className="home-games-scene">
          <Preview site={site} />
          {details ? (
            <div className="home-games-info" role="status">
              <strong>
                {game.name}
                {" · " + site.fee}
              </strong>
              {site.sport === "basketball"
                ? "Giring, oper, dan tembak dalam 24 detik. Rebut bola dan bawa keluar garis 3 poin sebelum menyerang."
                : "Beli tiket di gerbang, lalu pilih lapangan. Main lawan bot atau ajak teman di channel yang sama."}
            </div>
          ) : (
            <div className="home-games-place">
              <MapPin size={17} aria-hidden />
              {site.sport === "padel" ? (
                <label>
                  {site.label}
                  <ChevronDown size={18} aria-hidden />
                  <select
                    aria-label="Pilih lokasi padel"
                    value={site.key}
                    onChange={(event) => setPadel(siteByKey(event.target.value)!)}
                  >
                    {padelSites.map((venue) => (
                      <option value={venue.key} key={venue.key}>
                        {venue.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                site.label
              )}
            </div>
          )}
          <GameButton
            className="home-games-help"
            aria-label={"Cara main " + game.name}
            aria-pressed={details}
            onClick={() => setDetails(!details)}
          >
            <span>{details ? <Check aria-hidden strokeWidth={4} /> : "!"}</span>
          </GameButton>
        </div>
        <p className="home-games-caption" aria-live="polite">
          {blocked ? "Selesaikan prolog di rumah dulu sebelum berangkat." : game.description}
        </p>
        <div className="home-games-actions">
          <GameButton
            className="home-games-go"
            aria-label={site.fee}
            aria-description={`Menuju ${site.label}. Bayar tiket di gerbang.`}
            autoFocus={selected !== 0}
            disabled={blocked}
            onClick={() => travelToCourt(site)}
          >
            <span className="home-games-price">
              <PurchaseAmount amount={site.price} />
            </span>
          </GameButton>
          <GameButton
            className="home-games-side"
            aria-label="Panggil teman"
            title="Siapkan ajakan di chat Dunia"
            onClick={() => invite(game.name, site)}
          >
            <UsersRound aria-hidden fill="white" />
            Panggil
          </GameButton>
        </div>
      </div>
      <div className="home-games-choices" role="group" aria-label="Pilih permainan">
        {games.map(({ name, site: venue }, i) => (
          <GameButton
            key={name}
            aria-label={name}
            aria-pressed={i === selected}
            onClick={() => {
              select(i);
              setDetails(false);
            }}
          >
            <Preview site={venue} thumbnail />
            <span>{name}</span>
            {i === selected && <Check aria-hidden strokeWidth={5} />}
          </GameButton>
        ))}
      </div>
    </GameModal>
  );
}
