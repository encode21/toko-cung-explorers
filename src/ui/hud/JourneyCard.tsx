import { useState } from "react";
import { ChevronDown, ChevronUp, Compass } from "lucide-react";
import { goalGuide, metricGuide, nearestStamp } from "@/game/journey/guide";
import { useDriving } from "@/game/navigation/drive-guide";
import { startGuideAction, type GuideAction } from "@/game/story/guide-action";
import { claimMission, useWorldMissions } from "@/game/world-missions/store";
import { useDungeon } from "@/game/dungeon/store";
import { useGameSettings } from "@/state/game-settings";
import { QuestTrackerButton, QuestTrackerCard } from "./QuestTrackerCard";
import "./activity-quest-cards.css";
import "./journey-card.css";

/** One goal on screen while nothing else is active; ActivityQuestCards takes this spot during a task. */
export function JourneyCard() {
  const journey = useWorldMissions((s) => s.board?.journey);
  const busy = useWorldMissions((s) => s.busy);
  const error = useWorldMissions((s) => s.error);
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const driving = useDriving();
  const shown = useGameSettings((s) => s.showQuest);
  const [open, setOpen] = useState(false);
  if (!journey || !shown || driving || dungeon) return null;
  const { main, leisure, bookAt } = journey;
  const claim = main.kind === "claim" ? main.missionKey : undefined;
  const guide = claim ? null : goalGuide(main);
  const stamp = open && main.metric !== "stamp" ? nearestStamp() : null;
  const go = (action: GuideAction) => {
    setOpen(false);
    startGuideAction(action);
  };
  const leisureGuide = metricGuide(leisure.metric);
  const count = main.target > 1 ? `${main.progress}/${main.target}` : undefined;
  return (
    <aside className="activity-quest-cards journey-card" aria-label="Tujuan">
      <button
        type="button"
        className="activity-quest-pill"
        data-hud-control
        aria-expanded={open}
        aria-label={`Tujuan: ${main.label}${count ? `, ${count}` : ""}`}
        onClick={() => setOpen(!open)}
      >
        <Compass aria-hidden />
        <span>
          <strong>Tujuan · {journey.name}</strong>
          {main.label}
        </span>
        {count && <small>{count}</small>}
        {open ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
      </button>
      {open && (
        <QuestTrackerCard
          label={main.why}
          title={main.label}
          count={count}
          expanded
          onToggle={() => setOpen(false)}
          toggleLabel="Tutup tujuan"
          progress={
            main.target > 0
              ? { value: main.progress, max: main.target, label: main.label }
              : undefined
          }
          error={error}
        >
          {guide && <p>{guide.help}</p>}
          {/* Above the ideas: short landscape phones cut the bottom of this card. */}
          {claim ? (
            <QuestTrackerButton disabled={busy} onClick={() => void claimMission(claim)}>
              Ambil hadiah
            </QuestTrackerButton>
          ) : (
            guide && (
              <QuestTrackerButton onClick={() => go(guide)}>{guide.label}</QuestTrackerButton>
            )
          )}
          {bookAt && <p>Halaman Buku Mbah berikutnya terbuka besok pukul 00.00 WIB.</p>}
          {(leisureGuide || stamp) && (
            <div className="journey-ideas">
              <strong>Bosan?</strong>
              {leisureGuide && (
                <button type="button" onClick={() => go(leisureGuide)}>
                  <small>Santai</small>
                  {leisure.label}
                </button>
              )}
              {stamp && (
                <button
                  type="button"
                  onClick={() =>
                    go({ label: "Tunjukkan jalan", help: "", waypoint: stamp.id, sheet: "map" })
                  }
                >
                  <small>Jelajah</small>
                  Datangi {stamp.name}, dapat stempel
                </button>
              )}
            </div>
          )}
        </QuestTrackerCard>
      )}
    </aside>
  );
}
