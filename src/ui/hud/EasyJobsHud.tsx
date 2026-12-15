import { useEffect, useState } from "react";
import { useFishing } from "@/game/fishing/store";
import { FRUIT_TREES, FRUIT_REGROW_MS, KULI_TIME_MS, nearTree } from "@/game/easyjobs/model";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useGameUi } from "@/state/game-ui-store";
import { TimingRing } from "./TimingRing";
import { loadJobs, tickKuli, useEasyJobs } from "@/game/easyjobs/store";
import { ActivityQuestCards } from "./ActivityQuestCards";

export function EasyJobsHud() {
  const [, bump] = useState(0),
    s = useEasyJobs(),
    fishing = useFishing((f) => f.open);
  const tree = useGame((g) => FRUIT_TREES.find((t) => nearTree(g.playerPos, t)));
  const blocked = useGameUi((ui) => ui.panels > 0 || ui.portrait || ui.traveling);
  const overlay = useGame((g) => g.overlay !== "none" || !!g.pendingTeleport);
  const sheet = useHud((h) => h.sheet);
  const { harvest } = s;
  const hidden = blocked || overlay || !!sheet || fishing;
  const regrow = tree
    ? Math.ceil(((s.pickedAt[tree.id] ?? 0) + FRUIT_REGROW_MS - Date.now()) / 1000)
    : 0;
  useEffect(() => {
    if (!harvest) return;
    if (hidden || harvest.tree !== tree) {
      useEasyJobs.setState({ harvest: null });
      return;
    }
    const timer = setTimeout(
      () => {
        useEasyJobs.setState({ harvest: null });
        useGame.getState().setToast("Waktu habis. Coba petik lagi.");
      },
      Math.max(0, harvest.expiresAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [harvest, hidden, tree]);
  useEffect(() => void loadJobs(), []);
  useEffect(() => {
    if (!s.kuli && regrow <= 0) return;
    const t = setInterval(() => (tickKuli(), bump((n) => n + 1)), 1000);
    return () => clearInterval(t);
  }, [s.kuli, regrow]);
  if (fishing) return null;
  const left = s.kuli
    ? Math.max(0, Math.ceil((s.kuli.startedAt + KULI_TIME_MS - Date.now()) / 1000))
    : 0;
  return (
    <>
      {!hidden && harvest && tree === harvest.tree && (
        <TimingRing
          target={harvest}
          start={harvest.start}
          clock={Date.now}
          title="Saat hijau"
          action="Petik"
        />
      )}
      {!hidden && tree && regrow > 0 && (
        <div className="activity-status">
          <span className="easy-jobs-chip">
            {tree.fruit} matang lagi dalam {regrow} dtk
          </span>
        </div>
      )}
      <ActivityQuestCards seconds={left} />
    </>
  );
}
