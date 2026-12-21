import type { GameNote } from "./game-version";

type Topic = { title: string; notes: GameNote[]; paragraphs: string[] };
export type ReleaseDay = { date: string; topics: Topic[] };

// Only dated entries are public. The inbox renders plain text, never Markdown as HTML.
export function parseReleaseHistory(source: string): ReleaseDay[] {
  const days: ReleaseDay[] = [];
  let day: ReleaseDay | undefined;
  let topic: Topic | undefined;
  for (const line of source.split(/\r?\n/)) {
    const text = line.trim();
    if (!text) continue;
    if (text.startsWith("## ")) {
      day = { date: text.slice(3), topics: [] };
      days.push(day);
      topic = undefined;
      continue;
    }
    if (!day) continue;
    const heading = text.startsWith("### ");
    if (!topic || heading) {
      topic = { title: heading ? text.slice(4) : "", notes: [], paragraphs: [] };
      day.topics.push(topic);
    }
    if (heading) continue;
    const note = /^- Game-(New|Fix):\s*(.+)$/.exec(text);
    if (note) {
      topic.notes.push({ kind: note[1] === "New" ? "new" : "fix", text: note[2]!.trim() });
    } else {
      topic.paragraphs.push(text);
    }
  }
  return days.filter((entry) => entry.topics.length);
}
