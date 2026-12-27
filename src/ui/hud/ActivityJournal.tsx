import { useState } from "react";
import { QuestBoard } from "@/ui/quests/QuestBoard";
import { MissionTracker } from "./MissionTracker";
import { DungeonDetails } from "./DungeonHud";
import { useDungeon } from "@/game/dungeon/store";
import "./context-actions.css";
import "./missions-panel.css";
export function ActivityJournal() {
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const [tab, setTab] = useState(dungeon ? "Dungeon" : "Kerja Sambilan");
  return (
    <div className="activity-details">
      <nav className="missions-tabs" role="tablist" aria-label="Detail aktivitas">
        {["Kerja Sambilan", "Misi", "Dungeon"].map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      <div role="tabpanel" aria-label={tab}>
        {tab === "Kerja Sambilan" && (
          <>
            <QuestBoard compact />
          </>
        )}
        {tab === "Misi" && <MissionTracker />}
        {tab === "Dungeon" && <DungeonDetails />}
      </div>
    </div>
  );
}
