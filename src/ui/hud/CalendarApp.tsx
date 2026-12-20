import { openCommunity } from "@/game/social/community";
import { CalendarDays } from "lucide-react";
import { useEffect } from "react";
import { useWarung, warungCommand } from "@/game/warung/store";
import { RainCalendar } from "./GameCalendar";
import "./warung-panel.css";

/** Phone Kalender: the game calendar (game dates, rain, debts due), separate from Notes. */
export function CalendarApp() {
  const debts = useWarung((s) => s.data?.debts);
  useEffect(() => {
    if (!useWarung.getState().data) void warungCommand("read");
  }, []);
  return (
    <div className="warung-panel">
      <div className="warung-panel-body">
        <button type="button" className="bareng-link" onClick={() => openCommunity("calendar")}>
          <CalendarDays size={18} /> Festival mingguan · WIB
        </button>
        <RainCalendar debts={debts ?? []} />
      </div>
    </div>
  );
}
