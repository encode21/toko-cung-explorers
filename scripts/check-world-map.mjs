/** Data, projection, realm filtering and real map callbacks; no browser/server required. */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const store = (get) =>
  Object.assign((select) => (select ? select(get()) : get()), {
    getState: get,
    subscribe: () => () => {},
  });
let club, game, dungeon, questTarget, values, updates, hookIndex, calls;
let gang = { data: null, inside: null };
const remoteStates = new Map();
const roster = [
  { id: "self", name: "Aku" },
  { id: "bob", name: "Budi" },
  { id: "club", name: "DJ" },
];
const GameModal = () => null;
const GameButton = () => null;
let parcel, parkedCargo, guided;
const customerShops = [];
const mocks = {
  "./MapSpawnButton": { MapSpawnButton: () => null },
  "@/game/world/customer-shops": { useCustomerShops: store(() => ({ shops: customerShops })) },
  "@/game/delivery/store": {
    useDelivery: store(() => ({ piles: { city: [{ orderId: 1, x: 2, z: 12 }] } })),
    trackedSelfOrder: () => parcel,
  },
  "./cargo": { stowedCargo: () => parkedCargo },
  "@/game/fishing/store": { useFishing: store(() => ({})) },
  "@/auth/useSession": { useAccount: store(() => ({ user: null })) },
  "@/net/channel-store": { connectionId: "self", useChannels: store(() => ({ lease: null })) },
  "@/services/world/client": { worldRequest: async () => ({}) },
  "react/jsx-runtime": jsx,
  "@/game/social/community": { useCommunity: store(() => ({ ride: null, inbox: {} })) },
  "@/game/mobility/store": { useMobility: store(() => ({ vehicles: [] })) },
  "@/game/missions/runtime": { missionInteraction: () => null },
  "@/game/missions/store": { useMissions: store(() => ({ session: { active: null } })) },
  "@/state/mission-focus": { useMissionFocus: store(() => ({ source: null })) },
  "@/game/daily/use-daily-target": { useDailyTarget: () => null },
  "@/game/prolog/guidance": { prologDestination: () => undefined },
  "@/game/prolog/pulang/steps": { porch: () => null },
  react: {
    useEffect: () => {},
    useCallback: (fn) => fn,
    useRef: (current) => ({ current }),
    useState: (initial) => {
      const i = hookIndex++;
      return [i in values ? values[i] : initial, (v) => updates.push([i, v])];
    },
  },
  "@/game/engine/quality": { LOW_QUALITY: false },
  "@/game/npc/population": { populationForQuality: () => [] },
  "@/ui/dialogue/npc-appearance": { npcAppearance: () => ({}) },
  "@/ui/profile/AvatarPortrait": { AvatarPortrait: () => null },
  "@/identity/profile-store": { useProfile: store(() => ({ profile: null })) },
  "@/ui/game-ui/GamePanel": { GameModal, GameButton, GameIconButton: () => null },
  "@/state/hud-store": { useHud: store(() => ({ setSheet: (v) => calls.push(["sheet", v]) })) },
  "@/state/game-store": { useGame: store(() => game) },
  "@/game/club/store": { useClub: store(() => club) },
  "@/game/dungeon/store": { useDungeon: store(() => dungeon) },
  "@/game/gang/store": {
    useGang: store(() => gang),
    useGangMap: () => gang.inside !== null,
    gangCommand: () => Promise.resolve(null),
  },
  "@/game/home/design-store": { useHomeDesign: store(() => ({})) },
  "@/game/kebun/store": { guideToShop: () => {} },
  "@/game/adventure/place-stamps": {
    loadPlaceStamps: () => {},
    unstampedDestinations: () => new Set(),
    usePlaceStamps: store(() => ({ earned: null })),
  },
  "@/ui/hud/announcements": { markMapAnnouncementSeen: () => {} },
  "./BromoMap": { BromoMap: () => null },
  "@/game/home/store": { useHome: store(() => ({ inside: false })) },
  "@/game/gang/GangMap": { GangMap: () => null },
  "@/game/ojek/store": {
    useOjek: store(() => ({ data: null, picked: false })),
    ojekTarget: () => null,
  },
  "@/game/town-events/store": {
    useTownEvents: store(() => ({ events: [] })),
    useTownEventTarget: () => null,
  },
  "@/game/town-events/focus": { useActivityFocus: store(() => ({ selected: null })) },
  "@/game/easyjobs/store": { useEasyJobs: store(() => ({ kuli: null })) },
  "@/game/warung/store": {
    useWarung: store(() => ({ data: null, lots: [], busy: false })),
    openWarungPanel: () => {},
    warungCommand: () => Promise.resolve(null),
  },
  "@/net/net-store": { useNet: store(() => ({ roster })) },
  "@/net/useWorldChannel": { playerId: "self", remoteStates },
  "@/game/core/use-world-guidance": {
    useWorldGuidanceTarget: () => questTarget,
    useGuidanceActive: () => ({ active: !!guided, target: guided }),
  },
  "@/game/navigation/drive-guide": { useDriveGuide: store(() => ({ points: [] })) },
  "@/game/editor/resolve": { resolveObjective: (v) => v },
  "@/game/core/store": { useGameCore: store(() => ({ snapshot: null })) },
  "@/game/daily/store": { useDaily: store(() => ({ data: null, tracked: null })) },
  "./store": { useGameCore: store(() => ({ snapshot: null })) },
  "./Minimap": { Minimap: () => null },
  "@/game/mountain/store": { useMountain: store(() => ({ checkpoint: 0, completed: false })) },
};
const cache = new Map();
function load(file) {
  file = resolve(root, file);
  if (file.endsWith(".json")) return { default: require(file) };
  if (cache.has(file)) return cache.get(file).exports;
  const mod = { exports: {} };
  cache.set(file, mod);
  const output = ts
    .transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
      },
    })
    .outputText.replaceAll("import.meta.env.DEV", "false");
  new Function("require", "module", "exports", output)(
    (name) => {
      if (name.endsWith(".css")) return {};
      if (name in mocks) return mocks[name];
      if (name.startsWith("@/") || name.startsWith(".")) {
        const path = name.startsWith("@/")
          ? resolve(root, "src", name.slice(2))
          : resolve(dirname(file), name);
        return load([path, `${path}.ts`, `${path}.tsx`].find(existsSync));
      }
      return require(name);
    },
    mod,
    mod.exports,
  );
  return mod.exports;
}
const { MAP_DESTINATIONS, mapDestination, cityMapSpawn } = load(
  "src/game/navigation/map-destinations.ts",
);
const { MOUNTAIN_HELIPAD } = load("src/game/mountain/model.ts");
const { groupMapPins, projectMapPoint } = load("src/ui/minimap/map-layout.ts");
const guidance = load("src/game/core/use-world-guidance.ts");
const { CityMap: WorldMap } = load("src/ui/minimap/CityMap.tsx");
assert.equal(new Set(MAP_DESTINATIONS.map((p) => p.id)).size, MAP_DESTINATIONS.length);
assert.equal(MAP_DESTINATIONS.filter((p) => p.label === "Pasar Cung").length, 1);
assert.deepEqual(
  Object.fromEntries(
    MAP_DESTINATIONS.filter((p) =>
      [
        "venue-helicopter",
        "venue-market",
        "venue-square",
        "venue-park",
        "garasi-parkir",
        "venue-fishing",
        "venue-beach",
      ].includes(p.id),
    ).map((p) => [p.id, p.icon]),
  ),
  {
    "venue-helicopter": "helipad",
    "venue-market": "market",
    "venue-square": "plaza",
    "venue-park": "park",
    "garasi-parkir": "parking",
    "venue-fishing": "fishing",
    "venue-beach": "beach",
  },
);
for (const spot of MAP_DESTINATIONS) {
  assert(spot.position.every(Number.isFinite));
  assert.deepEqual(guidance.exploreWaypointTarget(spot.id).position, spot.position);
  assert.equal(mapDestination(spot.id), spot);
}
assert.equal(guidance.exploreWaypointTarget("missing-poi"), null);
assert.equal(guidance.exploreWaypointTarget(null), null);
for (const width of [568, 844, 1280]) {
  const view = { width, height: 360, x: 0, z: 8, range: 120 };
  assert.deepEqual(projectMapPoint(0, 8, view), { x: width / 2, y: 180 });
}
const reset = (selected = null) => {
  club = { inside: false, outdoor: false };
  dungeon = { data: null, tracked: false };
  gang = { data: null, inside: null };
  game = {
    playerPos: [0, 0, 12],
    waypoint: null,
    setWaypoint: (v) => calls.push(["waypoint", v]),
    setGuidanceMuted: (v) => calls.push(["muted", v]),
    setToast: (v) => calls.push(["toast", v]),
  };
  questTarget = null;
  calls = [];
  updates = [];
  hookIndex = 0;
  values = [false, selected, { width: 844, height: 390 }, null, false];
  remoteStates.clear();
  remoteStates.set("bob", { x: 4, y: 0, z: 12 });
  remoteStates.set("club", { x: 4, y: -14, z: 12 });
};
function nodes(tree) {
  if (!tree || typeof tree !== "object") return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  const rendered = typeof tree.type === "function" ? tree.type(tree.props ?? {}) : null;
  return [tree, ...nodes(rendered), ...nodes(tree.props?.children), ...nodes(tree.props?.footer)];
}
function render() {
  hookIndex = 0;
  return nodes(WorldMap());
}
reset();
let tree = render();
assert(tree.some((n) => n.props?.["aria-label"] === "Pemain: Budi"));
assert(!tree.some((n) => n.props?.["aria-label"] === "Pemain: DJ"));
assert(tree.some((n) => n.props?.className === "world-map-tools"));
assert(!tree.some((n) => n.props?.className === "world-map-leaders"));
// Moving the map must translate every marker by the same amount as the terrain,
// even when destinations are near one another or beyond the viewport edge.
for (const center of [
  { x: 0, z: 8 },
  { x: 40, z: -20 },
  { x: -75, z: 75 },
  { x: 104, z: 88 },
  { x: -160, z: -480 },
]) {
  values[3] = center;
  const moved = render();
  const view = { ...center, width: 844, height: 390, range: 240 };
  const spots = MAP_DESTINATIONS.filter((p) => !p.interior)
    .sort((a, b) => Number(b.id === "map-store") - Number(a.id === "map-store"))
    .map((p) => ({
      id: p.id,
      ...projectMapPoint(p.marker?.[0] ?? p.position[0], p.marker?.[1] ?? p.position[2], view),
    }));
  const groups = groupMapPins(spots);
  assert.deepEqual(
    groups.flatMap((g) => g.members.map((p) => p.id)).sort(),
    spots.map((p) => p.id).sort(),
  );
  for (const { anchor } of groups) {
    const pin = moved.find(
      (n) => n.props?.className?.includes("world-map-pin") && n.key === anchor.id,
    );
    assert(pin, `Map pin exists: ${anchor.id}`);
    assert.deepEqual(pin.props.style, { left: anchor.x, top: anchor.y });
    for (const { anchor: other } of groups) {
      if (anchor !== other)
        assert(Math.abs(anchor.x - other.x) >= 44 || Math.abs(anchor.y - other.y) >= 44);
    }
  }
}
values[3] = null;
values[2] = { width: 844, height: 337 };
tree = render();
const storePin = tree.find((n) => n.props?.["aria-label"]?.endsWith("lokasi di sekitar Toko Cung"));
storePin.props.onClick();
const [groupIndex, groupId] = updates.at(-1);
assert.equal(groupId, "map-store");
values[groupIndex] = groupId;
const chooser = render().find((n) => n.type === GameModal && n.props.title === "Pilih lokasi");
assert.equal(chooser.props.className, "game-map-poi-sheet");
const choices = nodes(chooser);
for (const id of ["map-store", "map-warehouse"]) {
  choices.find((n) => n.type === "button" && n.key === id).props.onClick();
  assert.deepEqual(updates.at(-1), [1, id]);
}
assert.deepEqual(calls, [], "Opening a POI does not teleport, accept a quest or activate guidance");
reset("map-store");
tree = render();
const detail = tree.find((n) => n.type === GameModal && n.props.title === "Toko Cung");
assert.equal(
  detail.props.className,
  chooser.props.className,
  "Map cards share the same appearance",
);
const spawn = tree.find((n) => n.type === mocks["./MapSpawnButton"].MapSpawnButton);
assert.deepEqual(spawn.props.position, [0, 0.83, 4]);
for (const entry of MAP_DESTINATIONS) {
  const point = cityMapSpawn(entry);
  assert.equal(point.length, 3, entry.id);
  assert.ok(point.every(Number.isFinite), entry.id);
  if (entry.id.startsWith("shelf-"))
    assert.ok(Math.abs(point[0] - entry.position[0]) > 1, entry.id);
}
const { mapPalette, MAP_PALETTE, DRIVE_PALETTE } = load("src/ui/minimap/map-palette.ts");
const maps = tree.filter((n) => n.type === mocks["./Minimap"].Minimap);
assert.equal(maps.length, 2, "Both the city and its POI preview are mounted");
for (const { props } of maps) {
  assert(props.detailed && props.terrainOnly);
  assert.equal(mapPalette(!!props.navigation), MAP_PALETTE, "Use the walking minimap palette");
}
assert.equal(mapPalette(true), DRIVE_PALETTE);
tree.find((n) => n.props?.className === "world-map-navigate").props.onClick();
assert.deepEqual(
  calls.filter(([k]) => k !== "toast"),
  [
    ["waypoint", "map-store"],
    ["muted", false],
    ["sheet", null],
  ],
);
reset("map-store");
dungeon.data = { instance: { status: "ACTIVE" } };
tree = render();
const blocked = tree.find((n) => n.props?.className === "world-map-navigate");
assert.equal(blocked.props.disabled, true);
blocked.props.onClick();
assert.deepEqual(calls, []);
reset("gang-gate");
gang.data = {
  layout: { gate: { x: -12, z: 100 } },
  home: { gang: 1, number: 1 },
  text: { gate: "Gerbang Kampung", address: "Gang :gang, rumah :house" },
};
const gate = mapDestination("gang-gate");
assert.deepEqual([...gate.marker], [-12, 100]);
assert.deepEqual([...gate.position], [-18.2, 0, 98.2], "the waypoint ends at the directory");
const { gateApproach } = load("src/game/gang/model.ts");
assert.deepEqual([...gateApproach([0, 0.83, 12], gate.position)], [-34, 0, 11]);
assert.deepEqual([...gateApproach([-34, 0.83, 11], gate.position)], [-34, 0, 92]);
assert.deepEqual([...gateApproach([-34, 0.83, 92], gate.position)], [...gate.position]);
// Both edges of Jakarta must be reachable without changing the projection of the pin.
reset("venue-semanggi");
tree = render();
const stage = tree.find((n) => n.props?.className === "game-map-stage world-map-stage");
const land = load("src/game/world/expansion-plan.ts").PLAY_AREAS;
for (const sign of [-1, 1]) {
  stage.props.onPointerDown({
    button: 0,
    pointerId: 1,
    clientX: 0,
    clientY: 0,
    target: { closest: () => null },
    currentTarget: { setPointerCapture() {} },
  });
  stage.props.onPointerMove({ pointerId: 1, clientX: sign * 5000, clientY: sign * 5000 });
  const [, center] = updates.at(-1);
  assert.equal(
    center.x,
    sign > 0 ? Math.min(...land.map((l) => l.minX)) : Math.max(...land.map((l) => l.maxX)),
  );
  assert.equal(
    center.z,
    sign > 0 ? Math.min(...land.map((l) => l.minZ)) : Math.max(...land.map((l) => l.maxZ)),
  );
}
const preview = tree.find((n) => n.type === mocks["./Minimap"].Minimap && n.props.size === 600);
const semanggi = mapDestination("venue-semanggi");
assert.equal(preview.props.centerX, semanggi.position[0]);
assert.equal(preview.props.centerZ, semanggi.position[2]);
assert.ok(
  preview.props.range / 2 >= Math.abs(semanggi.position[2] + 480) + 100,
  "Semanggi preview includes the loops",
);
tree.find((n) => n.props?.className === "world-map-navigate").props.onClick();
assert.deepEqual(calls[0], ["waypoint", "venue-semanggi"]);
const shop = {
  id: "customer-shop-mampang-5",
  label: "Toko Melati",
  position: [95, 0, -190],
  icon: "store",
};
customerShops.push(shop);
reset(shop.id);
tree = render();
assert.equal(mapDestination(shop.id), shop);
assert(tree.some((n) => n.type === GameModal && n.props.title === shop.label));
tree.find((n) => n.props?.className === "world-map-navigate").props.onClick();
assert.deepEqual(calls[0], ["waypoint", shop.id]);
customerShops.pop();
assert.equal(mapDestination(shop.id), undefined);
reset("active-quest");
questTarget = {
  realm: "WORLD",
  position: [5, 0, 12],
  objective: { label: "Temui warga", target: "npc", position: [5, 0, 12] },
};
tree = render();
assert(tree.some((n) => n.props?.["aria-label"]?.endsWith("Temui warga")));
tree.find((n) => n.props?.className === "world-map-navigate").props.onClick();
assert.deepEqual(
  calls.filter(([k]) => k !== "toast"),
  [
    ["waypoint", null],
    ["muted", false],
    ["sheet", null],
  ],
);
for (const field of ["hidden", "secret"]) {
  questTarget.objective[field] = true;
  tree = render();
  assert(!tree.some((n) => n.props?.["aria-label"]?.endsWith("Temui warga")));
  delete questTarget.objective[field];
}
reset();
game.waypoint = "delivery-target";
parcel = { id: 1, npcName: "Teh Euis", status: "DISPATCHED", pos: [-61, 0, -18] };
assert.deepEqual(guidance.useWorldGuidanceTarget().position, [2, 0, 12]);
parcel.status = "IN_TRANSIT";
parkedCargo = {
  ride: { model: "viar", pose: { x: -61, z: 15.2, yaw: 0 } },
  name: "Viar",
  riding: false,
};
const unload = guidance.useWorldGuidanceTarget();
assert.deepEqual(unload.position, [-61, 0, 13.45]);
assert.equal(unload.delivery.take, "bak");
assert(!unload.delivery.handover, "Paket masih di kendaraan");
parkedCargo = null;
for (const [name, pos] of [
  ["Teh Euis", [-61, 0, -18]],
  ["Mbak Sari", [104, 0, 0.6]],
]) {
  parcel = { ...parcel, npcName: name, pos };
  assert.deepEqual(guidance.useWorldGuidanceTarget().position, pos);
  assert.deepEqual(cityMapSpawn(mapDestination("delivery-target")), [pos[0], 0.83, pos[2]]);
  guided = guidance.useWorldGuidanceTarget();
  const drawn = render();
  const pin = drawn.find((n) => n.props?.["data-active"] && n.props["aria-label"]?.includes(name));
  assert(pin, "The tracked delivery stays pinned when the customer changes");
  const point = projectMapPoint(pos[0], pos[2], {
    width: 844,
    height: 390,
    x: 0,
    z: 8,
    range: 240,
  });
  assert.deepEqual(pin.props.style, { left: point.x, top: point.y });
  const line = drawn.find((n) => n.type === "line");
  assert.deepEqual([line.props.x2, line.props.y2], [point.x, point.y], "The way ends at the pin");
}
guided = null;
assert(!render().some((n) => n.type === "line"), "No way is drawn once guidance stops");
parcel = null;
reset();
club.inside = true;
tree = render();
assert(!tree.some((n) => n.props?.["aria-label"] === "Lihat Toko Cung"));
assert(!tree.some((n) => n.props?.["aria-label"] === "Pemain: Budi"));
assert(tree.some((n) => n.props?.["aria-label"] === "Pemain: DJ"));
assert.equal(guidance.useWorldGuidanceTarget(), null, "City guidance stays out of Underground");
console.log(
  "PASS: map registry, entrance guidance, projection, fixed pins, POI modal/actions, Principal priority, secret quests and player-area filtering",
);

// Choosing a region or a pin leaves travel to the explicit Spawn action.
const { WorldMap: WorldLocations } = load("src/ui/minimap/WorldMap.tsx");
function renderLocations(view = null) {
  hookIndex = 0;
  values = [view];
  return nodes(WorldLocations());
}
reset();
tree = renderLocations();
const destinations = tree.filter((n) => n.props?.["data-world-location"]);
assert.deepEqual(
  destinations.map((n) => n.props["data-world-location"]),
  ["city", "kampung", "mountain", "touring", "bromo", "seribu", "mandalika", "bandara"],
);
assert(
  tree.some((n) => n.type === WorldMap),
  "City opens directly on the local road map",
);
assert.equal(destinations[0].props["aria-pressed"], true);
for (const button of destinations) button.props.onClick();
assert.deepEqual(updates, [
  [0, "city"],
  [0, "kampung"],
  [0, "mountain"],
  [0, "touring"],
  [0, "bromo"],
  [0, "seribu"],
  [0, "mandalika"],
  [0, "bandara"],
]);
assert.deepEqual(calls, [], "Selecting a world region only opens detail; no teleport or guidance");
const guideButton = tree.find((n) => n.props?.className === "location-map-helipad");
assert(guideButton);
guideButton.props.onClick();
assert.deepEqual(
  calls.filter(([k]) => k !== "toast"),
  [
    ["muted", false],
    ["waypoint", "venue-helicopter"],
    ["sheet", null],
  ],
);
reset();
dungeon.data = { instance: { status: "ACTIVE" } };
tree = renderLocations();
const unavailable = tree.find((n) => n.props?.className === "location-map-helipad");
assert.equal(unavailable.props.disabled, true);
unavailable.props.onClick();
assert.deepEqual(calls, [], "World guidance respects an active Principal run");
reset();
const touring = renderLocations("touring");
const startTour = touring.find((n) => n.props?.className === "touring-start").props.children;
assert(startTour);
startTour.props.onClick();
assert.deepEqual(calls, [
  ["waypoint", "venue-touring"],
  ["sheet", null],
]);
reset();
const dock = load("src/game/mandalika/model.ts").MANDALIKA_DOCK;
const circuitPreview = renderLocations("mandalika");
const toggle = circuitPreview.find((n) => n.props?.className === "game-map-legend-toggle");
assert.equal(toggle.props["aria-expanded"], false);
toggle.props.onClick();
const [openIndex, openValue] = updates.at(-1);
values[openIndex] = openValue;
hookIndex = 0;
const toPier = nodes(WorldLocations()).find((n) => n.type === GameButton);
toPier.props.onClick();
assert.deepEqual(calls, [
  ["muted", false],
  ["waypoint", "venue-yacht"],
  ["sheet", null],
]);
reset();
game.playerPos = [...dock.spawn];
tree = renderLocations();
assert(tree.some((n) => n.props?.["data-map-view"] === "mandalika"));
assert(!tree.some((n) => n.props?.className === "location-map-helipad"));
assert.deepEqual(calls, []);
reset();
game.playerPos = [...MOUNTAIN_HELIPAD.spawn];
tree = renderLocations();
assert(tree.some((n) => n.props?.["data-map-view"] === "mountain"));
assert(!tree.some((n) => n.props?.className === "location-map-helipad"));
assert.deepEqual(
  calls,
  [],
  "Mountain players see the local route, never walking directions across the sea",
);
assert(
  renderLocations("city").some((n) => n.type === WorldMap),
  "City detail preserves its POIs",
);
assert(
  renderLocations("kampung").some((n) => n.props?.["data-kampung-map-detail"]),
  "Kampung has a dedicated regional detail",
);
reset();
gang = {
  inside: 1,
  data: {
    gang: 1,
    houses: [],
    layout: { origin: [0, 0, 0], house_spacing: 24 },
    text: { gang: "Kampung :gang" },
  },
};
tree = renderLocations();
const kampungCurrent = tree.find((n) => n.props?.["data-world-location"] === "kampung");
const cityCurrent = tree.find((n) => n.props?.["data-world-location"] === "city");
assert(kampungCurrent.props["aria-current"] === "location", "Kampung is marked as current");
assert(!cityCurrent.props["aria-current"], "City is not marked inside Kampung");
console.log(
  "PASS: eight world regions, local details, guidance, explicit spawn locations and no automatic teleport",
);

reset("map-store");
game.playerPos = [...MOUNTAIN_HELIPAD.spawn];
tree = render();
const cityFromMountain = tree.find((n) => n.props?.className === "world-map-navigate");
assert.equal(cityFromMountain.props.disabled, true);
cityFromMountain.props.onClick();
assert.deepEqual(
  calls,
  [],
  "City POIs cannot set a walking route across the sea from the mountain",
);

// Live map markers share the same projection and never cross rooms, realms or gang instances.
const { regionAt, inMapArea } = load("src/ui/minimap/map-region.ts");
const { MapPlayers, MapPlayerList } = load("src/ui/minimap/MapPlayers.tsx");
const { gangPlan } = load("src/ui/minimap/gang-plan.ts");
const street = gangPlan({
  houses: Array(10),
  layout: { origin: [6000, 0, 3000], house_spacing: 24, house_offset: 18 },
});
assert.deepEqual(street.project(6000, 3010), [50, street.py(10)]);
assert.deepEqual(street.project(6018, 3034), [street.px(18), street.py(34)]);
const areas = [
  ["city", 100, 80],
  ["mountain", 1040, 157],
  ["touring", -2020, 8354],
  ["bromo", -6600, -1755],
  ["mandalika", -4610, 5673],
  [1, 6000, 3051],
];
for (const [area, x, z] of areas) {
  reset();
  game.playerPos = [x, 1, z];
  const pose = { x: x + 4, y: 1, z: z + 3, gangId: typeof area === "number" ? area : null };
  if (typeof area === "string") assert.equal(regionAt(x, z), area);
  for (const [other] of areas) assert.equal(inMapArea(other, pose), other === area);
  assert(!inMapArea(area, { ...pose, x: NaN }));
  assert(!inMapArea(area, { ...pose, gangId: 2 }));
  remoteStates.set("self", pose);
  remoteStates.set("unknown", pose);
  remoteStates.set("bob", pose);
  remoteStates.set("club", { ...pose, gangId: 2 });
  const markers = () =>
    nodes(MapPlayers({ area, project: (x, z) => ({ x, y: z }) })).filter(
      (n) => n.props?.role === "img",
    );
  const pins = markers();
  assert.deepEqual(
    pins.map((n) => n.props["aria-label"]),
    ["Pemain: Budi", "Lokasimu"],
  );
  assert.deepEqual(
    pins.map((n) => n.props.style),
    [
      { left: x + 4, top: z + 3 },
      { left: x, top: z },
    ],
  );
  assert.equal(nodes(MapPlayerList({ area })).filter((n) => n.type === "li").length, 1);
  pose.x += 8;
  assert.equal(markers()[0].props.style.left, x + 12);
  remoteStates.delete("bob");
  assert.equal(markers().length, 1);
  assert.equal(nodes(MapPlayerList({ area })).filter((n) => n.type === "li").length, 0);
}
const homePin = nodes(
  MapPlayers({ area: null, entrance: [5990, 1, 3010], project: (x, z) => ({ x, y: z }) }),
).find((n) => n.props?.["aria-label"] === "Lokasimu");
assert.deepEqual(homePin.props.style, { left: 5990, top: 3010 });
assert.equal(regionAt(3000, -3000), "bandara");
assert(!inMapArea("city", { x: 3000, y: 0, z: -3000 }));
assert(inMapArea("underground", { x: 0, y: -14, z: 12 }));
assert.equal(
  MapPlayers({ area: null, project: () => assert.fail("Inactive map projected a marker") }),
  null,
);
console.log(
  "PASS: shared world map markers, position updates, departures, player lists and gang isolation",
);
