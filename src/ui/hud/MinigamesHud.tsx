import { useEffect, useState } from "react";
import { Flag, Trophy, X } from "lucide-react";
import { useMinigames, miniCommand, miniNow } from "@/game/minigames/store";
import { BADGE_NAMES, MINI_NAMES, inMiniArena } from "@/game/minigames/model";
import { connectionId } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { useMobility, mobilityAvailable } from "@/game/mobility/store";
import { useGame } from "@/state/game-store";
import { isMountainPosition } from "@/game/mountain/model";
import { MatchResult } from "./MatchResult";
import { GameButton } from "@/ui/game-ui/GamePanel";
import "./minigames-hud.css";
/** What to do, then how to win: alone against the server's target (WorldMinigames::SOLO), or against others. */
const HINTS = {
  QUIZ: ["Lari ke sisi B atau S.", "Jawab benar 5 soal untuk lencana.", "Yang bertahan menang."],
  SACK: ["Lompat 12 kali sampai finis", "untuk lencana.", "lebih dulu dari lawan."],
  CHICKEN: ["Dekati ayam, lalu Tangkap.", "Target 5 untuk lencana.", "Terbanyak menang."],
} as const;
export function MinigamesHud() {
  const s = useMinigames(),
    roster = useNet((v) => v.roster),
    near = useGame((v) => inMiniArena(v.playerPos));
  const mobility = useMobility();
  const mountain = useGame((v) => isMountainPosition(v.playerPos[0], v.playerPos[2]));
  const [, refresh] = useState(0),
    [dismissed, dismiss] = useState("");
  useEffect(() => {
    const t = setInterval(() => refresh((v) => v + 1), 500);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!near && dismissed.startsWith("festival-")) dismiss("");
  }, [near, dismissed]);
  const r = s.round,
    schedule = s.schedule;
  if (
    mountain ||
    !schedule ||
    mobility.flying ||
    mobility.carries.length ||
    mobility.vehicles?.some((v) => v.occupants.some((p) => p.connectionId === connectionId))
  )
    return null;
  const own = r?.players.find((p) => p.connectionId === connectionId && !p.left);
  const festival = schedule.id.startsWith("festival-");
  if (festival && !own && !near) return null;
  if (!own && (dismissed === schedule.id || !mobilityAvailable())) return null;
  const name = (id: string) =>
    id === connectionId ? "Kamu" : (roster.find((p) => p.id === id)?.name ?? "Pemain");
  const done = r?.phase === "finished" || r?.phase === "cancelled";
  if (done && dismissed === schedule.id) return null;
  const winners = r?.winners.length
    ? r.winners.map(name).join(", ") + " menang!"
    : "Belum ada pemenang.";
  const close = () => {
    dismiss(schedule.id);
    useMinigames.setState({ resultAt: undefined });
    void miniCommand("leave");
  };
  const scores = r && own && (
    <ol className="minigames-scores">
      {[...r.players]
        .sort((a, b) => b.score - a.score)
        .map((p) => (
          <li key={p.connectionId}>
            <span>
              {name(p.connectionId)}
              {p.left ? " · keluar" : p.eliminated ? " · gugur" : ""}
            </span>
            <b>
              {p.score}
              {r.game === "SACK" ? "/12" : ""}
            </b>
          </li>
        ))}
    </ol>
  );
  if (r?.phase === "finished" && own && s.resultAt !== undefined) {
    const won = r.winners.includes(connectionId);
    return (
      <MatchResult
        key={r.id}
        started={s.resultAt}
        won={won}
        title={won ? "Kamu menang!" : "Ronde selesai"}
        subtitle={MINI_NAMES[r.game]}
        close={close}
        footer={<GameButton onClick={close}>Selesai</GameButton>}
      >
        <div className="visit-content">
          {(!won || r.winners.length > 1) && <p>{winners}</p>}
          {scores}
          {won && (
            <strong>Badge tersimpan · {BADGE_NAMES[`alun-${r.game.toLowerCase()}-winner`]}</strong>
          )}
        </div>
      </MatchResult>
    );
  }
  const seconds = r ? Math.max(0, Math.ceil((r.deadline - miniNow()) / 1000)) : 0;
  const count = r?.players.filter((p) => !p.left).length ?? 0;
  const playing = !!own && !done;
  const rivals = r?.players.filter((p) => !p.left && p !== own) ?? [];
  const hint = r && HINTS[r.game];
  return (
    <section className="minigames-hud" data-hud-control aria-label="Permainan alun-alun">
      <header>
        <Flag size={16} aria-hidden />
        <strong>{MINI_NAMES[schedule.game]}</strong>
        {playing && (
          <b aria-label={`Skormu ${own.score}`}>
            {own.score}
            {r?.game === "SACK" ? "/12" : ""}
          </b>
        )}
        <span role="timer">
          {r?.phase === "countdown"
            ? `Mulai ${seconds}s`
            : r?.phase === "running"
              ? `${seconds}s`
              : done
                ? "Hasil"
                : `${count}/8 pemain`}
        </span>
        <button
          type="button"
          aria-label={playing ? "Keluar ronde" : "Tutup info alun-alun"}
          disabled={playing && s.busy}
          onClick={() =>
            playing ? void miniCommand("leave") : done && own ? close() : dismiss(schedule.id)
          }
        >
          <X size={16} aria-hidden />
        </button>
      </header>
      <p>
        {!r ? (
          <>
            Mulai{" "}
            {new Date(schedule.startsAt).toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Jakarta",
            })}{" "}
            WIB · panggung alun-alun.
          </>
        ) : r.phase === "cancelled" ? (
          "Ronde dibatalkan karena semua pemain keluar."
        ) : done ? (
          <>
            <Trophy size={15} aria-hidden /> {winners}
          </>
        ) : !own ? (
          near ? (
            "Main sendiri atau ajak teman."
          ) : (
            "Datang ke panggung alun-alun di distrik Pasar."
          )
        ) : own.eliminated ? (
          "Kamu tersingkir. Tonton sampai ronde selesai."
        ) : r.game === "QUIZ" && r.phase === "running" ? (
          `${r.question + 1}/5 · ${r.prompt}`
        ) : (
          hint && `${hint[0]} ${rivals.length ? hint[2] : hint[1]}`
        )}
      </p>
      {r?.game === "QUIZ" && r.phase === "running" && own && (
        <div className="minigames-zones">
          <span>B · Benar (barat)</span>
          <span>S · Salah (timur)</span>
        </div>
      )}
      {playing && rivals.length > 0 && (
        <p className="minigames-rivals">
          {[...rivals]
            .sort((a, b) => b.score - a.score)
            .map((p) => `${name(p.connectionId)} ${p.eliminated ? "gugur" : p.score}`)
            .join(" · ")}
        </p>
      )}
      {!own && near && r && ["lobby", "countdown"].includes(r.phase) && (
        <GameButton disabled={s.busy} onClick={() => void miniCommand("join")}>
          Gabung ronde
        </GameButton>
      )}
    </section>
  );
}
