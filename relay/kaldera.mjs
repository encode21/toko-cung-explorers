import { DatabaseSync } from "node:sqlite";

// Arena records across all World channels: one row per account, difficulty and cleared stage in the
// dungeon, one row of career totals per account for the gun modes.
export function createKalderaBook(path = ":memory:") {
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS kaldera (
    player TEXT NOT NULL, name TEXT NOT NULL,
    level INTEGER NOT NULL, stage INTEGER NOT NULL, ticks INTEGER NOT NULL,
    PRIMARY KEY(player, level, stage)
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS gun (
    player TEXT PRIMARY KEY, matches INTEGER NOT NULL, wins INTEGER NOT NULL,
    kills INTEGER NOT NULL, deaths INTEGER NOT NULL, assists INTEGER NOT NULL,
    heads INTEGER NOT NULL, best INTEGER NOT NULL, badges TEXT NOT NULL
  )`);
  // Stage results. hp is 0 for victory, positive for remaining boss HP, -1 for other losses.
  db.exec(`CREATE TABLE IF NOT EXISTS fights (
    player TEXT NOT NULL, at INTEGER NOT NULL, level INTEGER NOT NULL, stage INTEGER NOT NULL,
    kit INTEGER NOT NULL, ticks INTEGER NOT NULL, hp INTEGER NOT NULL
  )`);
  db.exec("CREATE INDEX IF NOT EXISTS fights_player ON fights(player, at)");
  // Seed existing players from the history still on disk. Trimming cards never resets a counter.
  db.exec(`CREATE TABLE IF NOT EXISTS kaldera_attempts (
    player TEXT NOT NULL, level INTEGER NOT NULL, stage INTEGER NOT NULL, total INTEGER NOT NULL,
    PRIMARY KEY(player, level, stage)
  );
  INSERT OR IGNORE INTO kaldera_attempts
    SELECT player, level, stage, count(*) FROM fights GROUP BY player, level, stage;
  CREATE TRIGGER IF NOT EXISTS kaldera_attempt AFTER INSERT ON fights BEGIN
    INSERT INTO kaldera_attempts VALUES (new.player, new.level, new.stage, 1)
      ON CONFLICT(player, level, stage) DO UPDATE SET total = total + 1;
  END;`);
  const log = db.prepare("INSERT INTO fights VALUES (?, ?, ?, ?, ?, ?, ?)");
  const trim = db.prepare(`DELETE FROM fights WHERE player = ?1 AND rowid NOT IN
    (SELECT rowid FROM fights WHERE player = ?1 ORDER BY rowid DESC LIMIT 20)`);
  const fights = db.prepare(`SELECT at, level, stage, kit, ticks, hp,
    total + 1 - row_number() OVER (PARTITION BY level, stage ORDER BY f.rowid DESC) AS attempt
    FROM fights f JOIN kaldera_attempts USING (player, level, stage)
    WHERE player = ? ORDER BY f.rowid DESC`);
  const attempts = db.prepare("SELECT level, stage, total FROM kaldera_attempts WHERE player = ?");
  const career = db.prepare("SELECT * FROM gun WHERE player = ?");
  const save = db.prepare("INSERT OR REPLACE INTO gun VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
  const gunner = (id) => {
    const row = career.get(id);
    return row
      ? { ...row, badges: JSON.parse(row.badges) }
      : { matches: 0, wins: 0, kills: 0, deaths: 0, assists: 0, heads: 0, best: 0, badges: {} };
  };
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
    gunner(id) {
      const { player: _, ...row } = gunner(id);
      return row;
    },
    /** Adds one finished gun match to the totals. */
    fought(p, won) {
      const r = gunner(p.id);
      for (const [k, n] of Object.entries(p.badges)) r.badges[k] = (r.badges[k] ?? 0) + n;
      save.run(
        p.id,
        r.matches + 1,
        r.wins + Number(won),
        r.kills + p.kills,
        r.deaths + p.deaths,
        r.assists + p.assists,
        r.heads + p.heads,
        Math.max(r.best, p.best),
        JSON.stringify(r.badges),
      );
    },
    /** Notes one stage result and keeps the latest twenty. */
    log(p, level, stage, ticks, hp, at = Date.now()) {
      log.run(p.id, at, level, stage, p.kit, ticks, hp);
      trim.run(p.id);
    },
    fights: (id) => fights.all(id),
    attempts: (id) => attempts.all(id),
    records: (id) => medals.all(id),
    tier: (id) => blade.get(id)?.tier ?? 0,
    leaders(id) {
      board ??= leaders.all().map((row) => ({ ...row, name: names.get(row.player).name }));
      return board.map(({ player, ...row }) => ({ ...row, mine: player === id }));
    },
    close: () => db.close(),
  };
}
