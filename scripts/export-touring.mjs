// node --import tsx scripts/export-touring.mjs /path/to/backend/config/world-touring.json
import { writeFileSync } from "node:fs";
import { paths, routes, restAreas } from "../src/game/touring/model.ts";
const stops = Object.fromEntries(
  restAreas.map(({ id, spawn }) => [id, spawn.map((v) => Number(v.toFixed(2)))]),
);
const roads = Object.fromEntries(routes.map((k) => [k, paths[k]]));
writeFileSync(process.argv[2], JSON.stringify({ stops, roads }) + "\n");
