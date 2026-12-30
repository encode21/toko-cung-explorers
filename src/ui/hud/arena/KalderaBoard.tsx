import { useRef, useState, type CSSProperties } from "react";
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Crown,
  History,
  LockKeyhole,
  Medal,
  RotateCcw,
  Skull,
  Swords,
  Trophy,
} from "lucide-react";
import { GameButton as Button, GameModal } from "@/ui/game-ui/GamePanel";
import { bladeNames, bladeOrigin } from "@/game/arena/blade";
import { BladeButton } from "./BladeButton";
import { DungeonIcon } from "./CombatIcons";
import type { Snapshot } from "@/game/arena/store";
import { DT, huntLevels, kalderaAwards, stages, swords } from "../../../../relay/arena-world.mjs";
import "./kaldera-board.css";

const tabs = [
  { name: "Riwayat", Icon: History },
  { name: "Medali", Icon: Award },
  { name: "Peringkat", Icon: Trophy },
];
const time = (ticks: number) => {
  const seconds = Math.ceil(ticks * DT);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
};

function FightCard({ fight }: { fight: NonNullable<Snapshot["fights"]>[number] }) {
  const { at, kit, level, stage, hp, ticks, attempt } = fight;
  const role = swords[kit]!;
  return (
    <li className="record-card" data-win={!hp} style={{ "--aura": role.color } as CSSProperties}>
      <div className="record-head">
        <strong>
          {hp ? <Skull /> : <Trophy />}
          {hp ? "Kalah" : "Menang"}
        </strong>
        <span>
          Tahap {stage + 1} · {huntLevels[level]!.name}
        </span>
      </div>
      <div className="record-art">
        <img src={"/assets/arena/hero-" + kit + ".webp"} alt="" />
        <span>
          <DungeonIcon kit={kit} /> {role.role}
        </span>
      </div>
      <div className="record-stats">
        <strong>{stages[stage]}</strong>
        <span>
          <Clock3 />
          {time(ticks)}
          {hp > 0 && " · HP bos " + hp + "%"}
        </span>
        {attempt && (
          <b>
            <RotateCcw />
            {attempt > 1 ? "Diulang " + (attempt - 1) + "×" : "Perdana"}
          </b>
        )}
        <time dateTime={new Date(at).toISOString()}>
          {new Date(at).toLocaleString("id-ID", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </time>
      </div>
    </li>
  );
}

function Achievements({ data }: { data: Snapshot }) {
  const medals = data.medals ?? [];
  const tier = medals.reduce((best, m) => Math.max(best, m.stage + 1), 0);
  const best = Math.max(...medals.filter((m) => m.stage === tier - 1).map((m) => m.level));
  return (
    <>
      <div className="record-blade">
        <Swords />
        <div>
          <strong>
            {tier ? bladeNames[tier - 1] : "Pedang Kaldera"} · {tier}/{kalderaAwards.length}
          </strong>
          <p>
            {tier
              ? "Dari " + bladeOrigin(tier) + " · " + huntLevels[best]!.name
              : "Tuntaskan tahap pertama untuk mendapat pedang di World."}
          </p>
        </div>
        {tier > 0 && <BladeButton />}
      </div>
      <table aria-label="Waktu terbaik per tahap">
        <thead>
          <tr>
            <th>Waktu terbaik</th>
            {huntLevels.map((l) => (
              <th key={l.name}>{l.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {kalderaAwards.map((title, stage) => (
            <tr key={title}>
              <th>
                {title}
                <small>{stages[stage]}</small>
              </th>
              {huntLevels.map(({ name }, level) => {
                const medal = medals.find((m) => m.level === level && m.stage === stage);
                const count = data.attempts?.find(
                  (m) => m.level === level && m.stage === stage,
                )?.total;
                return (
                  <td key={name}>
                    {medal ? (
                      <span>
                        <Medal aria-label="Tuntas" />
                        {time(medal.ticks)}
                      </span>
                    ) : (
                      <LockKeyhole aria-label="Belum tuntas" />
                    )}
                    {!!count && <small>{count} percobaan</small>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function KalderaBoard({ data, close }: { data: Snapshot; close: () => void }) {
  const [page, setPage] = useState(0);
  const strip = useRef<HTMLOListElement>(null);
  const fights = data.fights ?? [];
  const medals = data.medals?.length ?? 0;
  const scroll = (by: number) => {
    const el = strip.current!;
    el.scrollBy({ left: by * el.clientWidth * 0.8 });
  };
  return (
    <GameModal
      className="kaldera-board"
      title="Prestasi Kaldera"
      closeLabel="Tutup prestasi"
      onClose={close}
      headerAccessory={
        page === 0 &&
        fights.length > 0 && (
          <>
            <span>
              {fights.filter((v) => !v.hp).length} menang · {fights.filter((v) => v.hp).length}{" "}
              kalah
            </span>
            {fights.length > 3 && (
              <>
                <Button aria-label="Lebih baru" onClick={() => scroll(-1)}>
                  <ChevronLeft />
                </Button>
                <Button aria-label="Lebih lama" onClick={() => scroll(1)}>
                  <ChevronRight />
                </Button>
              </>
            )}
          </>
        )
      }
    >
      <nav aria-label="Prestasi">
        <div>
          <Trophy />
          <strong>
            {medals} / {kalderaAwards.length * huntLevels.length}
          </strong>
        </div>
        {tabs.map(({ name, Icon }, i) => (
          <Button key={name} aria-pressed={page === i} onClick={() => setPage(i)}>
            <Icon />
            {name}
          </Button>
        ))}
      </nav>
      {page === 0 ? (
        fights.length ? (
          <ol className="record-strip" aria-label="Riwayat terbaru" ref={strip}>
            {fights.map((fight, i) => (
              <FightCard key={i} fight={fight} />
            ))}
          </ol>
        ) : (
          <div className="record-empty">
            <History />
            <strong>Belum ada riwayat</strong>
            <p>Menang atau kalah, hasil tiap tahap Dungeon muncul di sini.</p>
          </div>
        )
      ) : page === 1 ? (
        <div className="record-list">
          <Achievements data={data} />
        </div>
      ) : (
        <div className="record-list">
          <p>
            Poin dihitung sekali per tahap dan kesulitan. Jika seri, waktu terbaik menentukan
            peringkat.
          </p>
          {data.leaders?.length ? (
            <ol className="record-ranks">
              {data.leaders.map((v, i) => (
                <li key={i} data-mine={v.mine}>
                  <b>{i === 0 ? <Crown aria-label="Juara" /> : i + 1}</b>
                  <strong>
                    {v.name}
                    {v.mine && " · Kamu"}
                  </strong>
                  <span>
                    <Medal />
                    {v.count}
                  </span>
                  <span>
                    <Clock3 />
                    {time(v.ticks)}
                  </span>
                  <b>{v.points} poin</b>
                </li>
              ))}
            </ol>
          ) : (
            <p>Belum ada tahap yang tuntas.</p>
          )}
        </div>
      )}
    </GameModal>
  );
}
