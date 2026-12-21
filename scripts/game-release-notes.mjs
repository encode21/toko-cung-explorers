import { execFileSync } from "node:child_process";

// Compare snapshots, including all changes in a multi-commit push. Never read commit messages.
const base = process.argv[2] || "HEAD^";
function changed(options, ...paths) {
  return execFileSync(
    "git",
    ["diff", "--no-color", "--no-renames", ...options, base, "HEAD", "--", ...paths],
    {
      encoding: "utf8",
    },
  );
}

const notes = new Map();
const patch = changed(["--unified=0"], "docs/catatan-rilis.md");
for (const line of patch.split(/\r?\n/)) {
  const match = /^\+- Game-(New|Fix):\s*(.+)$/.exec(line);
  const text = match?.[2].trim();
  if (!text) continue;
  const kind = match[1] === "New" ? "new" : "fix";
  notes.set(`${kind}:${text}`, { kind, text });
}

if (!notes.size) {
  // Paths identify areas only. Do not infer new features or fixes, or expose raw filenames.
  const files = changed(["--name-only", "-z"], "src", "public", "relay").split("\0");
  const topics = [
    [/camping|player-?camps?/i, "perkemahan"],
    [/bromo/i, "perjalanan di Bromo"],
    [/mountain|hiking/i, "pendakian"],
    [/home-decor|\/home\/|furniture/i, "rumah pemain"],
    [/vehicles?|\/cars\/|motorcycle|driving|garasi|showroom/i, "kendaraan"],
    [/warung|kulakan|grosir/i, "pengelolaan warung"],
    [/ojek/i, "pekerjaan ojek"],
    [/fleet|juragan/i, "pengelolaan armada"],
    [/fishing|melaut/i, "kegiatan memancing"],
    [/kebun/i, "kebun"],
    [/avatar|appearance|identity/i, "penampilan karakter"],
    [/npc|dialogue/i, "interaksi dengan warga"],
    [/mission|quest|dungeon/i, "misi pemain"],
    [/navigation|minimap|worldmap/i, "petunjuk arah"],
    [/\/traffic\//i, "lalu lintas"],
    [/\/audio\//i, "suara dalam game"],
    [/\/auth\/|\/login/i, "akses akun"],
    [/social|chat|friends/i, "fitur sosial"],
    [/^relay\/|\/net\//i, "permainan bersama"],
    [/game-version|game-?update/i, "notifikasi pembaruan"],
  ];
  const counts = new Map();
  for (const file of files) {
    const area = topics.find(([pattern]) => pattern.test(file))?.[1];
    if (area) counts.set(area, (counts.get(area) ?? 0) + 1);
  }
  const areas = [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([area]) => area);
  const text = areas.length
    ? `Pembaruan kali ini mencakup ${new Intl.ListFormat("id").format(areas)}.`
    : "Game mendapat pembaruan teknis.";
  notes.set("info", { kind: "info", text });
}
console.log(JSON.stringify([...notes.values()]));
