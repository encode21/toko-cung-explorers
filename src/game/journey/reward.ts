import { storyPageState } from "@/game/story/page-state";
import { storyCommand, useStory } from "@/game/story/store";
import type { StorySnapshot } from "@/game/story/types";
import { useWarung, warungCommand } from "@/game/warung/store";
import type { WarungStory } from "@/game/warung/model";
import {
  claimMission,
  loadMissions,
  useWorldMissions,
  type MissionBoard,
} from "@/game/world-missions/store";

export interface GoalReward {
  /** Stays the same until it is claimed, so a dismissed popup does not come back. */
  key: string;
  label: string;
  /** "+Rp3.000", or XP or points when it pays no Kas. */
  amount: string;
  claim: () => Promise<unknown>;
}

const readyPage = (story: StorySnapshot | null) => {
  if (!story?.enabled) return null;
  const section = story.sections.find((s) => s.id === story.activeSection);
  return section?.current && storyPageState(story, section.current) === "ready" ? section : null;
};

/** Closes the Buku Mbah page behind a chapter that was just paid out. Guests need an account for that. */
async function closePage() {
  // The chapter claim starts its own book refresh; a second command would be dropped while it runs.
  for (let i = 0; i < 25; i++) {
    const { data, busy, error } = useStory.getState();
    if (error || (data?.enabled && data.guest)) return;
    const section = busy ? null : readyPage(data);
    if (section) return storyCommand("claim-page", { section: section.id, page: section.page });
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

const plus = ({ kas = 0, xp = 0, points = 0 }) => {
  const n = (kas || xp || points).toLocaleString("id-ID");
  return kas ? `+Rp${n}` : xp ? `+${n} XP` : `+${n} poin`;
};

/** Every finished goal that can be collected right here. One tap covers the warung and the book. */
export function readyRewards(
  board: MissionBoard | null,
  story: StorySnapshot | null,
  chapter: WarungStory | null | undefined,
): GoalReward[] {
  const rewards: GoalReward[] = [];
  const section = readyPage(story);
  if (chapter && !chapter.finished && chapter.done && !chapter.locked)
    rewards.push({
      key: `chapter:${chapter.step}`,
      label: chapter.label,
      amount: plus({ kas: chapter.reward }),
      claim: async () => {
        if (await warungCommand("story_claim")) await closePage();
      },
    });
  else if (section && story?.enabled)
    rewards.push({
      key: `page:${section.id}:${section.page}`,
      label: section.current!.goal,
      amount: plus({ xp: story.pageXp }),
      claim: () => storyCommand("claim-page", { section: section.id, page: section.page }),
    });
  if (board)
    for (const m of [
      ...board.daily,
      board.dailyBonus,
      ...board.weekly,
      ...board.lines.flatMap((l) => l.steps),
      ...board.regulars.flatMap((r) => r.steps),
    ])
      if (m.ready)
        rewards.push({
          key: `mission:${m.key}`,
          label: m.title,
          amount: plus(m),
          claim: () => claimMission(m.key),
        });
  return rewards;
}

/** Resolves to what is still ready afterwards; the same key in there means the claim failed. */
export async function collect(reward: GoalReward) {
  await reward.claim();
  await loadMissions();
  return readyRewards(
    useWorldMissions.getState().board,
    useStory.getState().data,
    useWarung.getState().data?.story,
  );
}
