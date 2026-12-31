import { storyPageState } from "@/game/story/page-state";
import { storyCommand, useStory } from "@/game/story/store";
import type { StorySnapshot } from "@/game/story/types";
import { warungCommand } from "@/game/warung/store";
import type { WarungStory } from "@/game/warung/model";
import { claimMission, loadMissions, type MissionBoard } from "@/game/world-missions/store";

export interface GoalReward {
  /** Stays the same until it is claimed, so a dismissed popup does not come back. */
  key: string;
  label: string;
  kas: number;
  xp: number;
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

/** The finished goal a newcomer can collect right here, or null. One tap covers the warung and the book. */
export function goalReward(
  board: MissionBoard | null,
  story: StorySnapshot | null,
  chapter: WarungStory | null | undefined,
): GoalReward | null {
  if (chapter && !chapter.finished && chapter.done && !chapter.locked)
    return {
      key: `chapter:${chapter.step}`,
      label: chapter.label,
      kas: chapter.reward,
      xp: 0,
      claim: async () => {
        if (await warungCommand("story_claim")) await closePage();
      },
    };
  const section = readyPage(story);
  if (section && story?.enabled)
    return {
      key: `page:${section.id}:${section.page}`,
      label: section.current!.goal,
      kas: 0,
      xp: story.pageXp,
      claim: () => storyCommand("claim-page", { section: section.id, page: section.page }),
    };
  const main = board?.journey?.main;
  if (!board || main?.kind !== "claim" || !main.missionKey) return null;
  const item = [
    ...board.daily,
    board.dailyBonus,
    ...board.weekly,
    ...board.lines.flatMap((l) => l.steps),
    ...board.regulars.flatMap((r) => r.steps),
  ].find((m) => m.key === main.missionKey);
  return {
    key: `mission:${main.missionKey}`,
    label: main.label,
    kas: item?.kas ?? 0,
    xp: item?.xp ?? 0,
    claim: () => claimMission(main.missionKey!),
  };
}

export async function collect(reward: GoalReward) {
  await reward.claim();
  await loadMissions();
}
