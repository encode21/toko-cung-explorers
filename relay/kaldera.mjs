import { DatabaseSync } from "node:sqlite";

// One record per account, difficulty and cleared stage, across all World channels.
export function createKalderaBook(path = ":memory:") {
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS kaldera (
    player TEXT NOT NULL, name TEXT NOT NULL,
    level INTEGER NOT NULL, stage INTEGER NOT NULL, ticks INTEGER NOT NULL,
    PRIMARY KEY(player, level, stage)
  )`);
  const clear = db.prepare(`INSERT INTO kaldera VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(player, level, stage) DO UPDATE SET
      ticks = min(ticks, excluded.ticks), name = excluded.name`);
  const medals = db.prepare(
    "SELECT level, stage, ticks FROM kaldera WHERE player = ? ORDER BY level, stage",
  );
  const blade = db.prepare("SELECT max(stage) + 1 AS tier FROM kaldera WHERE player = ?");
  const leaders = db.prepare(`SELECT player, sum((level + 1) * (stage + 1) * 100) AS points,
    sum(ticks) AS ticks, count(*) AS count
    FROM kaldera GROUP BY player ORDER BY points DESC, ticks, player LIMIT 10`);
  const names = db.prepare("SELECT name FROM kaldera WHERE player = ? ORDER BY rowid DESC LIMIT 1");
  let board;
  return {
    clear(player, level, stage, ticks) {
      clear.run(player.id, player.name, level, stage, ticks);
      board = undefined;
    },
    records: (id) => medals.all(id),
    tier: (id) => blade.get(id)?.tier ?? 0,
    leaders(id) {
      board ??= leaders.all().map((row) => ({ ...row, name: names.get(row.player).name }));
      return board.map(({ player, ...row }) => ({ ...row, mine: player === id }));
    },
    close: () => db.close(),
  };
}
