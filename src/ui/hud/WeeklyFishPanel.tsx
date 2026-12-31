import { useState } from "react";
import { Medal, Trophy } from "lucide-react";
import { connectionId, useChannels } from "@/net/channel-store";
import { FISH_MEDALS, type WeeklyFish } from "@/game/fishing/model";
import { worldRequest } from "@/services/world/client";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { FishIcon } from "./FishIcon";

const cm = (n: number) => n.toLocaleString("id-ID") + " cm";

/** Fish of the week: size goals for medals, angler rank and this week's longest catches. */
export function WeeklyFishPanel({ weekly }: { weekly: WeeklyFish }) {
  const [leaders, setLeaders] = useState<{ name: string; cm: number }[]>();
  const [error, setError] = useState("");
  const room = useChannels((s) => s.lease?.channel);
  async function load() {
    setError("");
    try {
      setLeaders(
        (
          await worldRequest<{ leaders: { name: string; cm: number }[] }>("fishing", {
            action: "board",
            room,
            connectionId,
          })
        ).leaders,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Peringkat belum bisa dimuat.");
    }
  }
  return (
    <section className="fish-weekly" aria-label="Ikan minggu ini">
      <header>
        <FishIcon id={weekly.fishId} />
        <div>
          <small>Ikan minggu ini</small>
          <strong>{weekly.name}</strong>
          <span>Terpanjangmu: {weekly.bestCm == null ? "belum ada" : cm(weekly.bestCm)}</span>
        </div>
      </header>
      <ul>
        {weekly.goalsCm.map((goal, i) => (
          <li key={goal} data-medal={i + 1} data-earned={weekly.medal > i}>
            <Medal size={16} aria-hidden /> {FISH_MEDALS[i]} {cm(goal)}
            {weekly.medal > i && <span className="sr-only">, sudah diraih</span>}
          </li>
        ))}
      </ul>
      <p>
        <strong>{weekly.rank}</strong> · {weekly.points} poin
        {weekly.next && `, ${weekly.next.title} di ${weekly.next.points} poin`}. Setiap jenis ikan
        baru dan setiap medali memberi 1 poin.
      </p>
      {leaders ? (
        leaders.length ? (
          <ol>
            {leaders.map((l, i) => (
              <li key={i}>
                <span>
                  {i + 1}. {l.name}
                </span>
                <b>{cm(l.cm)}</b>
              </li>
            ))}
          </ol>
        ) : (
          <p>Belum ada yang menangkap {weekly.name} minggu ini.</p>
        )
      ) : (
        <GameButton onClick={() => void load()}>
          <Trophy size={16} aria-hidden /> Lihat 10 terpanjang
        </GameButton>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
