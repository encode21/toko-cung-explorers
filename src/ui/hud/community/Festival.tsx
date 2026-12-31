import { useEffect, useState } from "react";
import { Bird, Check, CircleHelp, MapPin, Sailboat, Trophy } from "lucide-react";
import { community, openCommunity } from "@/game/social/community";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { inMandalika } from "@/game/mandalika/model";
import { MINI_NAMES, BADGE_NAMES, type MiniGame } from "@/game/minigames/model";
import { useTownEvents } from "@/game/town-events/store";
import { trackActivity } from "@/game/town-events/focus";
import { useGang } from "@/game/gang/store";
import { pollWarung } from "@/game/warung/store";
import { rupiah } from "@/game/warung/model";
import { guide } from "./activities";
import type { Run } from "./CommunityPanel";

type Reward = { kas: number; claimed: boolean; done: boolean };
type Activity = MiniGame | "fish" | "duel" | "lap" | "kades" | "walikota" | "melaut";
export type Calendar = {
  week: Activity[];
  index: number;
  date: string;
  reward: Reward;
  schedule: { game: MiniGame } | null;
};
export type Board = {
  match: null | {
    id: string;
    name: string;
    room: string;
    until: number;
    mine: number | null;
    other: number | null;
    result: string | null;
  };
  leaders: { name: string; wins: number }[];
  week: string;
  now: number;
  count: number;
  reward: Reward;
};
const days = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const titles = {
  ...MINI_NAMES,
  fish: "Festival Joran",
  duel: "Duel Dermaga",
  lap: "Piala Mandalika",
  kades: "Pesta Kampung",
  walikota: "Hari Warga",
  melaut: "Hari Berlayar",
};
const art = {
  fish: "beginner-guide/mancing",
  duel: "beginner-guide/mancing",
  lap: "travel/mandalika",
  kades: "travel/gang",
  walikota: "travel/kota",
  melaut: Sailboat,
  SACK: Trophy,
  CHICKEN: Bird,
  QUIZ: CircleHelp,
};
function FestivalArt({ activity }: { activity: Activity }) {
  const Icon = art[activity];
  return typeof Icon === "string" ? (
    <img src={`/assets/${Icon}.webp`} alt="" />
  ) : (
    <Icon className="bareng-mini" aria-hidden />
  );
}
const pier =
  "Ikuti panah ke dermaga. Saat pelampung tenggelam, ketuk Tarik berulang kali sampai bar penuh.";
const date = (s: string) =>
  new Date(s + "T00:00:00+07:00").toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  });

function Prize({ reward, run, weekly = false }: { reward: Reward; run: Run; weekly?: boolean }) {
  const amount = rupiah(reward.kas);
  if (!reward.done)
    return (
      <span className="adventure-tag bareng-prize">
        <KasMoneyIcon /> <span className="sr-only">Hadiah</span>
        {amount}
      </span>
    );
  if (reward.claimed)
    return (
      <span className="adventure-tag">
        <Check size={14} className="inline" /> Sudah diambil
      </span>
    );
  return (
    <GameButton
      className="adventure-action"
      onClick={() =>
        run(
          async () => {
            await community(weekly ? "claimWeek" : "claimDay");
            void pollWarung(false);
          },
          weekly
            ? `${amount} masuk ke Kas atau tabunganmu. Cek stempel Duel Dermaga di Paspor.`
            : `${amount} masuk ke Kas atau tabunganmu.`,
        )
      }
    >
      <KasMoneyIcon /> Ambil {amount}
    </GameButton>
  );
}

export function Festival({ data, run }: { data: Calendar; run: Run }) {
  const { week, index, reward, schedule } = data;
  const today = week[index]!;
  const town = useTownEvents((s) => s.events.find((e) => e.host === today));
  const here = useGame((s) => inMandalika(s.playerPos[0], s.playerPos[2]));
  const gang = useGang((s) => s.inside);
  const city = today === "walikota";
  const mini = today in MINI_NAMES;
  const location = mini
    ? "Alun-alun"
    : city
      ? "Balai Kota"
      : today === "kades"
        ? "Kampung"
        : today === "lap"
          ? "Sirkuit Mandalika"
          : today === "melaut"
            ? "Dermaga Nelayan"
            : "Dermaga Cung";
  const hint = mini
    ? schedule
      ? "Datang ke panggung, sendiri atau bareng teman. Menang untuk dapat lencana."
      : "Ronde sedang dijeda. Cek lagi nanti."
    : today === "lap"
      ? "Naik yacht, buka Balap, lalu finis satu putaran Time Trial."
      : today === "duel"
        ? "Duel lawan teman atau Pak Darto. Tangkap satu ikan untuk menyelesaikannya."
        : today === "fish"
          ? "Tangkap satu ikan. Tarik saat tanda seru muncul."
          : today === "melaut"
            ? "Naik kapal di Dermaga Nelayan, sendiri atau bareng awak. Selesai saat hasil laut dibayar."
            : town?.status === "resting"
              ? "Kamu sedang istirahat. Datang lagi besok menurut jam game."
              : `Selesaikan ${town?.event.title ?? "acara warga"} dan lapor ke ${city ? "Pak Wali Kota" : "Pak Kades"}.`;
  function begin() {
    if (today === "duel") return openCommunity("board");
    if (today === "lap" && here) return useHud.getState().setSheet("racing");
    if (town?.status === "active") {
      trackActivity("town:" + today);
      useHud.getState().setSheet(null);
      return;
    }
    guide(
      mini
        ? "venue-square"
        : today === "lap"
          ? "venue-yacht"
          : today === "fish"
            ? "venue-fishing"
            : today === "melaut"
              ? "venue-nelayan"
              : city
                ? "venue-city-hall"
                : gang
                  ? "festival-kades"
                  : "gang-gate",
      today === "kades" && !gang ? "Naik bus ke kampung. Temui Pak Kades di samping halte." : hint,
    );
  }
  return (
    <div className="bareng-grid">
      <section className="bareng-feature">
        <div className="bareng-event">
          <FestivalArt activity={today} />
          <div>
            <span>
              {days[index]}, {date(data.date)} · WIB
            </span>
            <h3>{titles[today]}</h3>
            <strong>
              <MapPin size={15} aria-hidden /> {location}
            </strong>
          </div>
        </div>
        <p>{hint}</p>
        {mini && schedule && (
          <p>
            {reward.done ? "Sudah punya" : "Lencana"} ·{" "}
            {BADGE_NAMES["alun-" + today.toLowerCase() + "-winner"]}
          </p>
        )}
        <div className="bareng-actions">
          <GameButton disabled={mini && !schedule} onClick={() => run(begin)}>
            {today === "duel"
              ? "Buka duel"
              : today === "lap" && here
                ? "Buka Balap"
                : "Petunjuk jalan"}
          </GameButton>
          {!mini && <Prize reward={reward} run={run} />}
        </div>
      </section>
      <section className="bareng-week">
        <h4>
          Agenda <small>Ganti jam 00.00 WIB</small>
        </h4>
        {week.map((item, i) => (
          <div key={i} aria-current={i === index ? "date" : undefined}>
            <FestivalArt activity={item} />
            <span>{days[i]}</span>
            <strong>{titles[item]}</strong>
          </div>
        ))}
      </section>
    </div>
  );
}

const length = (mm: number | null) =>
  mm == null ? "Belum ada" : (mm / 10).toLocaleString("id-ID") + " cm";
export function Duel({ data, run }: { data: Board; run: Run }) {
  const { match, leaders, week, now, reward, count } = data;
  const [seconds, tick] = useState(0);
  useEffect(() => {
    const end = performance.now() + (match?.until ?? 0) - now;
    const update = () =>
      tick(Math.min(300, Math.max(0, Math.ceil((end - performance.now()) / 1000))));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [match, now]);
  return (
    <div className="bareng-grid">
      <section className="bareng-feature">
        <div className="bareng-event">
          <img src="/assets/beginner-guide/mancing.webp" alt="" />
          <div>
            <span>Duel 1 lawan 1</span>
            <h3>{match ? `Lawan ${match.name}` : "Adu panjang ikan"}</h3>
            {!match && <strong>5 menit · Satu channel</strong>}
          </div>
        </div>
        {match && (
          <>
            <strong>
              {match.result ||
                `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} tersisa · ${match.room}`}
            </strong>
            <div className="bareng-score">
              <span>
                Kamu<b>{length(match.mine)}</b>
              </span>
              <span>
                Lawan<b>{length(match.other)}</b>
              </span>
            </div>
          </>
        )}
        <p>Ikan pertama yang dihitung. Yang terpanjang menang!</p>
        <div className="bareng-actions">
          {(!match || match.result) && (
            <>
              <GameButton onClick={() => openCommunity("people")}>Tantang teman</GameButton>
              <GameButton
                onClick={() =>
                  run(async () => {
                    await community("duelNpc");
                    guide("venue-fishing", pier);
                  })
                }
              >
                Lawan Pak Darto
              </GameButton>
            </>
          )}
          <GameButton
            className={match && !match.result ? undefined : "game-button-soft"}
            onClick={() => run(() => guide("venue-fishing", pier))}
          >
            Ke dermaga
          </GameButton>
        </div>
      </section>
      <section className="bareng-board">
        <h4>
          <Trophy size={17} aria-hidden />
          Peringkat mingguan
        </h4>
        <p>Sejak {date(week)} · Reset Senin 00.00 WIB</p>
        <div className="bareng-wins">
          <strong>{count} menang</strong>
          <Prize reward={reward} run={run} weekly />
        </div>
        {!reward.done && <p>Menang lawan siapa pun untuk klaim hadiah sekali sepekan.</p>}
        {!leaders.length && <p>Belum ada yang menang lawan pemain lain minggu ini.</p>}
        {leaders.map((p, i) => (
          <div key={i} className="adventure-row adventure-rank" data-rank={i + 1}>
            <span className="adventure-number">{i + 1}</span>
            <strong>{p.name}</strong>
            <b>{p.wins}×</b>
          </div>
        ))}
      </section>
    </div>
  );
}
