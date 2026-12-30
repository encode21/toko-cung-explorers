import {
  ChevronRight,
  Crown,
  HeartPulse,
  House,
  RotateCcw,
  Skull,
  Swords,
  Trophy,
} from "lucide-react";
import { GameButton as Button } from "@/ui/game-ui/GamePanel";
import { bladeNames } from "@/game/arena/blade";
import { heroX } from "@/game/arena/hero-preview";
import {
  dungeonResults,
  useArena,
  type Command,
  type Match,
  type Snapshot,
} from "@/game/arena/store";
import {
  guardians,
  huntLevels,
  kalderaAwards,
  stages,
  swords,
} from "../../../../relay/arena-world.mjs";
import { DungeonIcon } from "./CombatIcons";
import { BladeButton } from "./BladeButton";
import "./dungeon-results.css";

type Props = { room: Match; data: Snapshot; id: string; send: Command; showBoard: () => void };

export function DungeonResults({ room, data, id, send, showBoard }: Props) {
  const selected = useArena((s) => s.resultHero);
  const { team, hero } = dungeonResults(room, selected, id);
  const { stage, level = 1 } = room;
  const win = room.winner === 0;
  const host = room.host === id;
  const boss = win && stage < 5 ? guardians[stage] : null;
  const mvp = room.podium?.[0]?.id;
  const blade = room.players.find((p) => p.id === id)?.blade;
  const earned = data.medals?.some((v) => v.stage === stage && v.level === level);
  const show = (resultHero: string) => useArena.setState({ resultHero });
  const outcome = win ? "Menang" : "Tumbang";
  return (
    <section
      className="cave-results"
      data-win={win}
      data-single={!!hero}
      data-ui-panel
      aria-label={hero ? "Hasil pribadi" : "Hasil tim"}
    >
      <header>
        <span>
          <Swords /> {stages[stage]} · {huntLevels[level]!.name}
        </span>
        <Button onClick={showBoard} aria-label="Prestasi">
          <Trophy /> Prestasi
        </Button>
      </header>
      {hero ? (
        <div className="result-solo" key={hero.id}>
          <div className="result-glory">
            <div className="result-emblem" aria-hidden>
              <svg viewBox="0 0 240 130" fill="none">
                {[0, 1].map((side) => (
                  <g key={side} transform={side ? "translate(240) scale(-1 1)" : undefined}>
                    <path
                      fill="#96542b"
                      d="M86 44 1 17 40 62 25 56 51 83 47 82 90 99 120 128 120 4Z"
                    />
                    <path
                      fill="#ffea9e"
                      d="M86 41 1 17 24 39 83 65 25 53 45 69 88 83 47 79 93 95Z"
                    />
                    <path fill="#e5a245" d="M12 25 35 44 90 58 86 47ZM44 63 87 73 89 82Z" />
                    <path fill="#fff4bd" d="M120 1 66 41 82 91 120 126Z" />
                    <path fill="#d58530" d="M120 8 66 41 89 48 96 89 120 126Z" />
                    <path fill="#ffe385" d="M69 42 86 87 109 109 89 53Z" />
                  </g>
                ))}
                <path
                  fill="#422339"
                  stroke="#fff1ba"
                  strokeWidth="3"
                  d="M120 14 163 45 151 85 120 111 89 85 77 45Z"
                />
                <path fill="currentColor" d="M120 19 159 47 146 81 120 105 94 81 81 47Z" />
                <path fill="#fff2" d="M81 47 120 19 159 47 120 61Z" />
                <path fill="#fffce0" d="M120 0 123 10 136 13 123 16 120 27 117 16 104 13 117 10Z" />
              </svg>
              {win ? <Trophy /> : <Skull />}
            </div>
            <h1>{outcome}</h1>
            <strong>{win ? kalderaAwards[stage] : room.reason || "Kelompok tumbang"}</strong>
            <dl>
              <div>
                <dt>
                  <Skull /> Eliminasi
                </dt>
                <dd>{hero.kills}</dd>
              </div>
              <div>
                <dt>
                  <Swords /> Damage
                </dt>
                <dd>{hero.dealt}</dd>
              </div>
              <div>
                <dt>
                  <HeartPulse /> Heal tim
                </dt>
                <dd>{hero.healed ?? 0}</dd>
              </div>
            </dl>
          </div>
          <div className="result-name">
            <span>
              <DungeonIcon kit={hero.kit} />
              {swords[hero.kit]!.role}
              {hero.id === id && " · Kamu"}
            </span>
            <strong>{hero.name}</strong>
            {hero.id === mvp && (
              <b>
                <Crown /> MVP
              </b>
            )}
          </div>
        </div>
      ) : (
        <>
          <h1>{outcome}</h1>
          {team.map((player, rank) => (
            <Button
              key={player.id}
              className="result-player"
              data-best={player.id === mvp}
              style={{
                left: (0.5 + heroX(rank, team.length)) * 100 + "%",
                width: team.length >= 4 ? "18%" : "22%",
              }}
              aria-label={"Detail " + player.name}
              onClick={() => show(player.id)}
            >
              <span>
                <DungeonIcon kit={player.kit} />
                {swords[player.kit]!.role}
                {player.id === id && " · Kamu"}
              </span>
              <strong>{player.name}</strong>
              <small>
                <Skull aria-label="Eliminasi" />
                {player.kills} <Swords aria-label="Damage" />
                {player.dealt}
              </small>
              {player.id === mvp && (
                <b>
                  <Crown /> MVP
                </b>
              )}
            </Button>
          ))}
        </>
      )}
      {data.error && <p role="alert">{data.error}</p>}
      <footer>
        {hero ? (
          <>
            {hero.id === id && !!blade && (
              <span>
                <Swords />
                {bladeNames[blade - 1]} terbuka <BladeButton />
              </span>
            )}
            {hero.id === id && win && !blade && earned === false && (
              <span>Kalahkan bos sebelumnya untuk meraih medali.</span>
            )}
            <Button className="result-next" onClick={() => show("")}>
              {selected ? "Hasil tim" : "Lanjut"} <ChevronRight />
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => send("leave")}>
              <House /> Menu utama
            </Button>
            {host && (boss || !win) && (
              <Button onClick={() => send("rematch")}>
                <RotateCcw /> Main lagi
              </Button>
            )}
            {host && (
              <Button
                className="result-next"
                onClick={() => send(!win ? "retry" : boss ? "challenge" : "rematch")}
                title={boss || undefined}
              >
                {!win ? "Ulang tahap" : boss ? "Tantang bos" : "Main lagi"} <ChevronRight />
              </Button>
            )}
          </>
        )}
      </footer>
    </section>
  );
}
