import { Navigation, Plane } from "lucide-react";
import { useTollRoute } from "@/game/airport/model";
import { useDungeon } from "@/game/dungeon/store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import "./mandalika-map.css";

export function AirportMap({ current }: { current: string }) {
  const dungeon = useDungeon((s) => !!s.data?.instance);
  return (
    <div className="mandalika-map">
      <aside className="region-info">
        <div className="region-title">
          <span>
            <Plane size={16} /> Tangerang
          </span>
          <h3>Bandara Soekarno-Hatta</h3>
          <p>Jet pribadi ke Bromo · Rp500.000</p>
        </div>
        <p>
          Masuk lewat Gerbang Tol Cawang dengan mobil pribadi, pilih Bandara sebelum gardu, atau
          ikut teman sebagai penumpang. Pemilik jet membayar dari kas dan mengajak teman di tangga
          pesawat.
        </p>
        {current === "bandara" && (
          <p>Untuk pulang, keluar lewat gerbang di sisi barat bandara dengan mobil pribadi.</p>
        )}
        {current === "city" && (
          <GameButton
            disabled={dungeon}
            onClick={() => {
              if (dungeon) return;
              useGame.getState().setGuidanceMuted(false);
              useGame.getState().setWaypoint("venue-airport");
              useTollRoute.setState({ airport: true });
              useHud.getState().setSheet(null);
            }}
          >
            <Navigation size={16} /> Arah ke bandara
          </GameButton>
        )}
      </aside>
    </div>
  );
}
