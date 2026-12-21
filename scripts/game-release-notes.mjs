import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

// A manual rebuild has no push payload. Use only the checked-out commit in that case.
const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
const commits = event.commits?.length
  ? event.commits
  : [{ message: execFileSync("git", ["log", "-1", "--format=%B"], { encoding: "utf8" }) }];

const notes = new Map();
for (const { message } of commits) {
  // Commit subjects and unmarked details are internal. Only these two fields are public.
  for (const line of message.split(/\r?\n/).slice(1)) {
    const match = /^Game-(New|Fix):\s*(.+)$/.exec(line);
    const text = match?.[2].trim();
    if (!text) continue;
    const kind = match[1] === "New" ? "new" : "fix";
    notes.set(`${kind}:${text}`, { kind, text });
  }
}
console.log(JSON.stringify([...notes.values()]));
