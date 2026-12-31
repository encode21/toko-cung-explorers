import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const compile = (path) =>
  ts.transpileModule(
    readFileSync(new URL(path, import.meta.url), "utf8").replace(
      /^import [\s\S]*?from "[^"]+";$/gm,
      "",
    ),
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
  ).outputText;

function setup({ warung = null, story = null, places = {} } = {}) {
  const exports = {};
  vm.runInNewContext(compile("../src/game/journey/guide.ts"), {
    exports,
    app: (sheet) => ({ sheet }),
    destination: (waypoint, sheet) => ({ waypoint, sheet }),
    ojekGuide: () => ({ sheet: "ojek" }),
    resolveGuideAction: (s) => (s.current ? { sheet: `story-${s.id}` } : null),
    useStory: { getState: () => ({ data: story }) },
    useWarung: { getState: () => ({ data: { warung } }) },
    mapDestination: (id) => places[id] && { id, position: [1, 0, 1] },
    PLACE_STAMPS: places,
    usePlaceStamps: { getState: () => ({ earned: [], offered: Object.keys(places) }) },
    useGame: { getState: () => ({ playerPos: [0, 0, 0] }) },
  });
  return exports;
}

test("every metric the server can send opens a place or an app", () => {
  const { metricGuide } = setup();
  // config/world-missions.php and config/world-journey.php in the backend.
  for (const metric of [
    "serve",
    "serve_perfect",
    "kulakan",
    "ojek_trip",
    "ojek_own",
    "town_event",
    "kuli_shift",
    "debt_paid",
    "npc_chat",
    "npc_chat:dek-rara",
    "visit:dek-rara",
    "affinity:dek-rara",
    "bond",
    "fish_sold",
    "fish",
    "talk",
    "review_5",
    "login_day",
    "warung_level",
    "helpers",
    "sources",
    "harvest",
    "melaut",
    "endgame",
    "motor",
    "stamp",
    "lap",
    "summit",
    "pet_walk",
    "touring",
  ])
    assert.ok(metricGuide(metric)?.sheet, metric);
  assert.equal(metricGuide(null), null);
  assert.equal(metricGuide("from-a-newer-server"), null);
});

test("serving leads to buying a warung first, then to its door", () => {
  assert.equal(setup().metricGuide("serve").waypoint, undefined);
  assert.equal(setup({ warung: { id: 1 } }).metricGuide("serve").waypoint, "gang-gate");
});

test("a story goal uses its own page and a finished one opens the book", () => {
  const story = { enabled: true, sections: [{ id: "jalanan", current: {} }] };
  const goal = { kind: "story", section: "jalanan", metric: "ojek_trips", progress: 1, target: 3 };
  const { goalGuide } = setup({ story });
  assert.equal(goalGuide(goal).sheet, "story-jalanan");
  assert.equal(goalGuide({ ...goal, progress: 3 }).sheet, "kulakan-book");
  assert.equal(setup().goalGuide(goal).sheet, "kulakan-book");
});

test("the stamp idea never sends a player on the long touring road", () => {
  const touring = { "venue-touring": { name: "Gunung Mas", destination: "venue-touring" } };
  const gbk = { "venue-gbk": { name: "GBK", destination: "venue-gbk" } };
  assert.equal(setup({ places: touring }).nearestStamp(), null);
  assert.equal(setup({ places: { ...touring, ...gbk } }).nearestStamp().name, "GBK");
});
