# Semanggi–Jakarta integration QA — 14 December 2026

## Integration

Applied the existing 28-file patch after `git apply --check`, with a binary diff and local-file backup at `/private/tmp/tokocung-semanggi-backup-20261214`. All implementation files then matched the development copy; only the primary checkout's private `.claude/launch.json` differed. The commit includes the pre-existing Jakarta foundations required to build independently. Unrelated audio recordings, HUD changes and obby removal remain in the primary working tree.

The land area grows from 1,197,200 to 1,611,160 square game metres (+34.58%). Verified 76 roads (15 main, 42 local at 6.4 m, 19 alleys at 4 m), 917 buildings in nine districts, including 183 residential houses. Semanggi has a 7 m main deck, four leaves, outer flyovers reaching 9.55 m, physical decks/rails/piers and elevation-aware movement, rider transforms, camera and network poses.

## Automated checks

- `npm run build`: passed in the primary working tree and isolated commit candidate. Existing bundle-size, dynamic-import and server-function deprecation warnings remain.
- `npx tsc --noEmit`: passed in both. Included the existing one-line duplicate `daily-recap` key removal because the base revision otherwise fails TS1117.
- ESLint on every changed TS/TSX/MJS file: passed with no warnings/errors.
- `check-jakarta-layout`, `check-road-network`, `check-city-layout`, `check-world-map`: passed in both.
- Requested nine test files: **64/64** in the primary working tree, **63/63** in the isolated candidate. The extra primary-tree test covers the unrelated recorded engine audio layers and is intentionally excluded with that work.
- Both runs include **132 Rapier driving simulations**: 22 paths × three vehicle classes × two speeds.
- `check-vehicle-fit.mjs`: same pre-existing failure in base `2439371` and integrated code: `viar: feet through floor 0.39815866982171044`.
- No package or lockfile changes; installed dependencies come from the existing lockfile.

## Actual gameplay

Opened the actual `/world` application through the local Vite development server, signed in as a disposable guest and entered channel 02. This is the main game with real Player, vehicle, physics, camera, HUD and connected backend. Debug positioning only moved the vehicle to route starts. Keyboard and the production touch-control store drove the routes. No offline preview or scene fixture was used for these screenshots. Tutorial presentation was suppressed locally to allow route checks; no quest reward was claimed.

Completed Sudirman underpass, an entire cloverleaf loop (0→7 m), an entire outer flyover (0→9.55→0 m), and Gang Pelita through housing. Road height stayed at zero below the bridge and in the alley. The loop/flyover deviation from the nearest route sample stayed below 0.13 m. Desktop readings during those routes were 55–60 FPS on this Mac's headless Chrome; these are not physical-phone performance claims. See [gameplay-report.json](gameplay-report.json) for sampled trajectories and camera positions.

| Actual game capture | Evidence |
| --- | --- |
| Sudirman underpass, daytime | [underpass-day.png](underpass-day.png) |
| Main Gatot Subroto deck at 7 m | [gatot-subroto-day.png](gatot-subroto-day.png) |
| Completed cloverleaf exit | [cloverleaf-exit.png](cloverleaf-exit.png) |
| Outer flyover daytime | [outer-flyover-day.png](outer-flyover-day.png) |
| Outer flyover at night with lit windows | [outer-flyover-night.png](outer-flyover-night.png) |
| Residential alley and minimap | [jakarta-gang-day.png](jakarta-gang-day.png) |
| World map / Jakarta detail | [jakarta-world-map.png](jakarta-world-map.png), [jakarta-city-map.png](jakarta-city-map.png) |

## Mobile landscape

Opened a separate actual-game browser context at 844×390, DPR 1, Android user agent and touch enabled. `LOW_QUALITY=true` and the production LOW render tier were active. Drove south on Sudirman through the underpass, then verified the west turn into Jl. Asia Afrika in Senayan using the production touch-control store. The coastal boundary also stopped the vehicle correctly beyond the road. The game reported 30 FPS during the route; this is desktop mobile emulation, not a physical device or thermal test.

- [Mobile underpass](mobile-landscape-underpass.png)
- [Sudirman towards Senayan](mobile-sudirman-senayan.png)

## Remaining rollout requirement

The connected backend accepts `vehiclePose.speed=12` m/s but returns HTTP 422 at **12.1 m/s**. Sustained faster movement makes the existing authority timeout clear vehicles and then restore the last accepted pose. The frontend's pre-existing speed change is 100 km/h (boost 115 km/h). The separate backend checkout already has a staged change from 12 to 35 m/s in `WorldMobility.php`; it was not modified, committed or deployed in this task. **Publish that backend change before deploying this frontend.** The browser route checks use 10 m/s to isolate map/camera/collision behavior from this known server contract mismatch. Elevated poses at valid speed are accepted.

No merge to main, production deployment, dependency installation or database migration was performed. Backend quest/editor/ojek expansion into Jakarta and physical mobile hardware remain outside this integration.
