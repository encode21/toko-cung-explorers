# East-town expansion

The existing shop, three-floor interior, NPCs, dungeon entrances, beach and fishing pond keep their coordinates. The old 64 m island/coast already supported swimming out to ±180 m; this change adds dry land east of it and expands the outer play wall to ±220 m.

## Places and controls

- Pasar Cung: three neighbourhood shops at x=88/104/120, z=-6. Map entrance `(104, 0, 7)`.
- Alun-alun: public square and covered stage, map/lobby target `(104, 0, 40)`.
- Taman Kota: lake centred `(106, 88)`, trees and benches; map entrance `(106, 0, 106)`.
- Jalan Lingkar connects Jalan Utama at x=72 and x=136, with four outer corners. Walk/run/swim controls are unchanged. Select a new place from the map for a waypoint.

## Layout and streaming

`expansion-plan.ts` owns district bounds, lake and destinations. `outdoor-layout.ts` remains the shared road, lot, junction and traffic authority. Original spawn clearance remains `(0,12)` with a 3×3 m exclusion. New sidewalks extend recovery candidates; existing NPC spawn coordinates are unchanged.

Coarse ground, lake and batched road surfaces stay visible. Full buildings, stage, trees, benches and district road/ground/prop colliders mount within 45 m of the district rectangle and unload beyond 60 m. Checks run at 5 Hz with hysteresis; no per-frame React updates. The original ocean bed remains beneath the world. Raycasts prove unloaded district roads have no surface collider and restore them before arrival.

A closed 395.7 m left-hand traffic lane uses four existing ambient vehicles, keeping 32 ambient vehicles and their stable sync IDs. Its straight seam wraps continuously. Existing traffic-host sync, pose schema, delivery route and fleet size are retained. Clients must use the same map release because lane 3 is new.

## World Editor / backend rollout

1. Release the backend command first. No new migration or economy change is required for this part.
2. In the intended environment, run `php artisan world:seed-expansion`. This creates only missing `venue-market`, `venue-square`, `venue-park` targets through WorldTargets validation, revision and audit. Repeat runs preserve admin edits and every older target. This command has **not** been run on production.
3. Publish the frontend after the backend. Reconnect rooms so all clients share the same four-lane roster. Editors can select the new POIs for quests; coordinates are not embedded in quest definitions.
4. Rollback frontend before backend if needed; leaving unused additive targets is safe. Do not remove a target referenced by an active quest.

## Verification and performance

`node scripts/check-road-network.mjs`: zero lot errors; connected graph, junction coverage, spawn clearance, vehicle swept footprint and heading continuity including the ring. Backend World suite: 133 tests / 1,119 assertions, SQLite in memory with a disposable test app key. TypeScript and Vite build pass.

`QA_PHASE=before node scripts/check-map-expansion-browser.mjs` captured the original scene before implementation. The same script without QA_PHASE checks enter/exit streaming, collider counts and road/ground raycasts. Evidence is in `docs/qa/map-expansion/`.

| View, 844×390 touch DPR 1 | Before FPS / draw calls | After FPS / draw calls |
| --- | --- | --- |
| Shop | 60 / 566 | 60 / 567 |
| Market | 60 / 572 | 60 / 585 |
| Park | 60 / 573 | 60 / 589 |
| Return to shop | 60 / 566 | 60 / 567 |

Measured in local Chrome headless with SwiftShader, on the same static scene fixture (actual shop/neighbourhood/swimming components). p95 frame time ~17.3–17.6 ms. Collider count 112 → 144 near districts → 112 after leaving. These are repeatable desktop measurements, **not physical mid-range phone FPS**, full multiplayer load, thermal or live-production validation. Real-device landscape playtesting remains required before claiming the mobile target is met.

No new reward path or client-awarded Point. Position authority remains the existing client movement model; this part adds no economic trust in map coordinates.

Additional checks: traffic fleet, World Map destination/projection callbacks, original coastal lot/NPC dryness, and browser walk from plaza to beach pass. The broader pre-existing `check-world-plan.mjs` stops at its stale NPC-count assertion (expected 14, existing population 15); this change does not modify the NPC population.


## Jakarta and Simpang Susun Semanggi

The Jakarta portion is a compact interpretation of Jakarta for the game. North is negative Z. Mampang and the town keep their existing locations, and both the old beach and the bay west of the Mampang road remain water. The mainland extends west to x = -540, east to x = 660 and north to z = -1560. Senayan extends south to z = -240. The terrain slabs touch without overlapping, while the play areas overlap by 12 m so a car's edge clearance does not create a wall at the seams.

### Routes to try

1. From Jalan Lingkar Utara take Mampang Prapatan north at x = 104. At z = -480 turn west towards Slipi. Follow the inner through lanes along Gatot Subroto to cross above Sudirman.
2. To approach from the south, turn west at Senopati (z = -326), then turn north at x = -160. From the opposite direction continue south from Thamrin on Sudirman, under Semanggi, to Senayan and Jl. Asia Afrika.
3. The four inner loops connect the deck and Sudirman. The outer flyovers give a longer curved approach from the Slipi side towards Senayan, and from the Kuningan side towards Thamrin. At the shared elevated fork, following the circle takes the longer turn. These are scaled routes for play, with simplified road orientation and junctions.
4. Try Gang Pelita from Tegal Parang, then connect to Jl. Bangka Raya via Gang Melati. Other local networks serve SCBD, Bendungan Hilir, Kuningan, Tebet, Menteng, and Monas.

### Model and rendering

- `jakarta.ts` owns 15 main roads, 42 local two-lane streets (6.4 m), 19 shared alleys (4 m), the nine district footprints and 917 deterministic non-enterable buildings. The full projected road bounds reserve the lots. `JAKARTA_GROUND_ROADS` cuts the viaduct out of the road at ground level. Both maps and the 3D scene use these same data.
- `semanggi.ts` defines the main deck (7 m above grade at the centre), ramps and ring. The latter reaches 9.55 m over the sloping approaches. The local grid in `rampHeightAt` queries nearby segments using current elevation so driving under another road never lifts a vehicle onto it.
- `semanggi-mesh.ts` builds continuous cross-sections for the visible deck and its Rapier triangle mesh. Vehicles follow the deck profile and sweep against separate barriers and piers. Walking uses the physical deck. The vehicle, rider and chase camera use the same elevation.
- `JakartaBuildings.tsx` batches empty shells, windows with night lighting, roofs, and street details. Nearby detail tiles are culled independently. The Sun follows the player into Jakarta.
- The original town graph still owns its ambient traffic, bus and ojek routes. This change does not add AI traffic or new backend quests. Map destinations remain local waypoints. Existing backend ojek and quest ranges would have to change for those features to cover Jakarta.

### Verification

From the repository root, with project dependencies installed:

```sh
node scripts/check-jakarta-layout.mjs
node scripts/check-road-network.mjs
node scripts/check-city-layout.mjs
node scripts/check-world-map.mjs
node --import tsx --test tests/{blueprint-vehicles,bus-ride,halte-camera,lot-road,ride-camera,ride-engine,swimming,vehicle-boarding-path,vehicle-scene-handoff}.test.mjs
npx tsc --noEmit
npm run build
node scripts/build-semanggi-preview.mjs ./Semanggi.html
```

The offline preview uses the actual city components, seven camera routes and a day/night switch. It omits the physics engine, live accounts, vehicles and unrelated game scenes. The separate vehicle test drives the production frame callback through 22 paths with three vehicle classes and two speeds against the actual railings and piers. The layout test checks the land seams, graph, grades, buildings and raycasts over and under both crossings.

### Integration verification (14 December 2026)

The local development copy was integrated with its 28-file patch. The commit also includes the existing Jakarta foundations needed by a clean checkout; unrelated local audio, HUD and obby work stays outside this commit. No dependency change is required. Actual `/world` gameplay evidence and test results are in [the integration QA report](qa/semanggi-jakarta/README.md).

**Backend rollout prerequisite:** the connected backend accepts vehicle speed 12 m/s but returns HTTP 422 at 12.1 m/s. The frontend speed target is 100 km/h (27.78 m/s), or 115 km/h with boost (31.94 m/s). The existing local backend change in `WorldMobility.php` raises the accepted ceiling to 35 m/s; that backend change must be published separately before this frontend is deployed. Otherwise sustained speeds above 12 m/s make mobility authority go stale and reset the vehicle. Elevations through 9.55 m are within the existing -4..20 m contract. This integration does not deploy or commit the separate backend work.
