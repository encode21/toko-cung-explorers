// node --import tsx scripts/export-touring.mjs /path/to/backend/config/world-touring.json
import { writeFileSync } from "node:fs";
import { paths, routes, restAreas } from "../src/game/touring/model.ts";
import { sites } from "../src/game/touring/roadside/events.ts";
import { stalls, workshops } from "../src/game/touring/roadside/places.ts";
const stops = Object.fromEntries(
  restAreas.map(({ id, spawn }) => [id, spawn.map((v) => Number(v.toFixed(2)))]),
);
const fixed = (p) => p.map((v) => Number(v.toFixed(2)));
const porches = Object.fromEntries(
  stalls.map((s) => [s.id, [...fixed(s.p), s.dishes.join(","), s.route, s.at]]),
);
const repairs = Object.fromEntries(workshops.map((w) => [w.id, fixed(w.p)]));
const events = sites.map((s) => [...fixed(s.p), s.slide]);
const roads = Object.fromEntries(routes.map((k) => [k, paths[k]]));
writeFileSync(
  process.argv[2],
  JSON.stringify({ stops, roads, stalls: porches, workshops: repairs, events }) + "\n",
);
