# Cung Underground Club

The indoor lounge uses the supplied nightclub model with the existing R3F/Rapier world, avatar rigs, private world channel and Laravel gateway. Source credits and adaptation notes are next to the three GLBs in `public/assets/world` and `public/assets/characters`.

## Play

Approach the street entrance at `(22, 0, 30.6)`. Each world channel shares one basement. Entering moves the existing rigidbody to CLUB_SPAWN and keeps the canonical player scale. Exit through the doorway behind the spawn.

The lounge has 40 player seats across the dance floor, gallery and balcony. Use the interaction prompt to sit and jump to stand. **Minum es jeruk** is available while seated or standing at either bar. The drink action is free and keeps the seat reserved during the sip.

Drag to look up or down as in the city. The camera follows closer on both stairways to the balcony.

**Kru klub** offers Sari and Alya as drinking companions. Mika and the three NPC dancers are temporarily unavailable. Select a companion and confirm the Kas amount. The default rate is Rp5.000 for 60 seconds. The companion stays at the booked seat if the player moves. Leaving the room ends the session early. The concert has no bookings.

## Booking backend

Apply `scripts/club-performers-laravel.patch` in the Laravel repository and deploy the updated `WorldClub` service to enable booking. Until the server advertises `performerRates`, confirmation stays disabled. The server checks the selected rate, locks the room and wallet, records the Kas debit and publishes the booking together. Only the purchasing client receives its balance. The booking identifies the shared seat and performer. Physical proximity and the current sitting pose are client-side checks.

Use **Dance** for Bounce, Step, Disco, Wave, Shuffle, Sway, Robot or Salsa. Movement/jump cancels the dance. **Sync** copies another dancer's animation ID, group ID and server start timestamp. Everyone joining the same dancer shares phase, without streaming bone transforms. Members can leave a group independently. The group can continue if its original leader leaves.

Approach the DJ booth and choose **Jadi DJ**. V1 automatically accepts any authenticated club member for a room-scoped DJ session job. This uses the existing `dj` identity definition, but does **not** change account roles or grant `entertainment-control` outside this room. FIFO waiting DJs take over when the booth is free. The active DJ can transfer to another waiting DJ or leave the session. An active DJ badge is derived from the authoritative club snapshot.

All members can view Now Playing and request catalog tracks. Only the active DJ sees booth controls. Server authorization independently protects playback, moderation, reordering, transfer and lighting. Requests are catalog-only (no URLs/free text), limited to two pending per account and one every 15 seconds; exit/re-entry cannot reset this cooldown. The DJ accepts/rejects requests and orders accepted tracks using up/down controls. Queue/request capacity is 30 each. Playback uses the existing visible YouTube player, with MockMusicProvider retained for unsupported catalog IDs.

## Authority and transport

- `POST /api/world/club` is protected by the existing WorldAccount middleware and account throttle. The authenticated BFF forwards the `club` operation; browser credentials are unchanged.
- `WorldClub` serializes room mutations with a database row lock. Every command checks active channel ownership and expiry. The stored snapshot includes `roomId`, `provider`, `mediaId`, `playbackStatus`, `startedAt`, `positionSeconds`, `queueVersion`, `activeDjId`, lighting, members, requests and queue.
- Mutating clients publish a `club_changed` invalidation over the existing private world channel **after** a successful authoritative response. Receivers never apply broadcast state; they fetch the backend. Invalidations are coalesced and rate limited locally. A 3-second reconciliation poll covers lost notifications, refresh, late joins and abrupt publisher departure.
- Realtime disconnect stops heartbeats and commands. Club membership/control expires after 20 seconds without a heartbeat. The next read/mutation reaps expired/inactive channel connections and promotes the next live waiting DJ, normally within 23 seconds while another member is connected. With no observers, cleanup happens on the next request; expired ownership cannot authorize control.
- Client snapshots reject older revisions/timestamps and mismatched rooms; generation checks discard responses after room changes. Reconnection fetches the current snapshot. If membership expired, indoor players return to the entrance; concert visitors stay in the city and can rejoin automatically.
- Playback position is an anchor plus elapsed server time. Midpoint RTT estimates align local clocks. Pause captures position; resume resets the time anchor. Finished mock tracks advance on the next reconciliation request. Queue versions reject stale moderation/playback operations with 409.
- Dance IDs and start timestamps live in the same authoritative snapshot. Existing position replication remains unchanged. Client movement suppresses the local dance immediately and sends one stop command; remote movement also suppresses the displayed dance until state catches up.

V1 retains the world's existing client-controlled movement model. Club membership and DJ authority are server checked; walking proximity to the entrance/booth is a client interaction affordance, not a new authoritative movement/anti-cheat service. No rewards or premium permissions depend on proximity.

## World Editor

Six categories are registered in the existing editor/backend: CLUB_ENTRANCE, DJ_BOOTH, DANCE_ZONE, MUSIC_SCREEN, CLUB_SPAWN and LIGHT_CONTROLLER. Seven stable default IDs include separate `club_entrance` and `club_exit`. Mark exits with the `club-exit` tag. Published saves retain IDs, use existing optimistic revisions and audit records, and persist to `world_targets`.

Entity position, rotation, scale, enabled state and dance-zone radius drive runtime visuals. Spawn and entrance targets drive teleport destinations; booth proximity drives the console affordance. The dance floor sits at y=-14. Gallery and balcony elevations are relative to that floor in `venue-layout.ts`. The indoor collision volumes and ramps are in `interior-layout.ts`. This version provides one club per world channel, not arbitrary additional rooms when duplicating an entity. World registry changes load when entering the world, consistent with existing editor behavior.

The compressed club model shares geometry and textures across visits. Animated floor tiles use a shader. The existing avatar distance tiers remain active. Outdoor scene/NPC rendering is unmounted while inside; club/outdoor remote avatars and interactions are separated by floor height. No per-frame network skeleton packets are sent.

## YouTube adapter — enabled (allowlisted)

`YouTubeMusicProvider` mounts the official visible IFrame Player in a persistent club HUD panel (≥200×200). `YOUTUBE_ENABLED` is true. Catalog ids map to allowlisted video ids only (no free-text URLs). Current set: `cung-underground-set` → `_MmGd4-wEco`. Non-YouTube catalog ids remain silent mock timing tracks.

Compliance notes retained:

1. Visible official player with YouTube controls/branding; not covered by the 3D canvas; destroyed on room exit; not used as audio-only/background playback.
2. Official IFrame API + page origin only — no extract/download/proxy of audio/video.
3. Autoplay-blocked requires an explicit local gesture (“Ketuk untuk memutar musik”) without advancing the authoritative room queue. Embedding failures stay local; DJ uses Next to skip.
4. Seek alignment is best-effort (±2.5s slack); client buffer/ad/error state is separate from room playback.
5. Operator must still confirm music/public-performance rights for the allowlisted video(s).

References: [official IFrame API](https://developers.google.com/youtube/iframe_api_reference), [embedded-player requirements](https://developers.google.com/youtube/terms/required-minimum-functionality), [developer policies](https://developers.google.com/youtube/terms/developer-policies).

## Rollout and verification

Deploy Laravel with `2026_10_13_010000_create_world_clubs.php` after the world-target migration, then run `php artisan migrate` through the normal deployment process. It creates one room row per configured channel and seeds seven editor entities. Deploy the client afterward. No new secrets or realtime policies are needed. No live migration/deployment was performed by this implementation.

Automated checks:

```sh
# Laravel repository
php artisan test --filter='WorldClubTest|WorldTargetsTest|WorldContentTest'
# Explorers repository
node --experimental-strip-types --test tests/club.test.mjs tests/avatar-rig.test.mjs
npm run build
# Optional Playwright install (outside production dependencies); Chrome required
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs node scripts/check-club-browser.mjs
```

The browser harness uses the actual club scene, avatar renderer, Rapier controller and HUD, with a mock API. It verifies floor contact, movement cancellation, group sync, DJ requests/playback/lighting and desktop/mobile landscape layouts. Screenshots are under `docs/qa/club/`. It is not a live Supabase or device performance benchmark.

Before release, use two authenticated accounts on the deployed private channel: enter together; see each other's motion and dances; sync a group; apply/queue two DJs; moderate/reorder requests; change lighting; join/reconnect mid-song; close the active DJ tab and verify promotion after lease expiry; switch world channels and check isolation. Test touch movement and jump on an actual phone. These live-service/device checks remain outstanding.

## Venue expansion and animation repair — 2026-10-14

Explorer now uses native wave and dance tracks, respecting its differently oriented arm pivots. Palm meshes retain their rest transforms under new wrist pivots. Wave has a smooth raise, elbow/wrist articulation and release; eight dance clips use continuous, closed curves with restrained foot movement. Clips are cached per rig type and root transforms are never animated. Short gestures run once and crossfade; walking cancels drinking. Legacy/collectible avatars also receive the new gestures and a held cup.

Cung Underground includes a bar serving a free visual es-jeruk interaction, compact seating across two floors, acoustic panels, truss framing and floor accents. Seating uses the existing bench controller, including the underground floor offset when sitting and standing. Choosing an emote/dance from a seat first stands the player up. No wallet, inventory or ownership is fabricated by drinking.

Cung Live is an open-air community stage at x=41, y=0, in the east-side city plaza. Walk across the existing streets to reach it: there is no concert entry button or teleport. The stage, screen, audience floor, six seats and two vendor booths are visible from the city. The stage has a walkable ramp, microphone/backline, speakers and lightweight moving light beams. Tap a nearby booth to take a free drink and play the existing sip animation. Booths are community refreshment interactions, not an economy or inventory system.

Club and concert share the existing room's DJ queue, playback, moderation and dance synchronization. Walking into/out of the concert plaza joins/leaves that session without moving the player; the `outdoor` state is local rendering state and is not a new backend operation. There is one active YouTube host. Club entry/exit uses clickable physical doors and changes the map to/from the interior. The outdoor map points directly to the concert plaza. Dance, music, greeting and bar actions live in the bottom navigation dock; mobile venue controls use compact icons, preserving Peta/Jelajah/Quest/settings.

Primary implementation:
- src/game/avatar/social-clips.ts, explorer-clips.ts, explorer-rig.ts, ExplorerAvatar.tsx, BaseAvatarV2.tsx: gestures, wrist/cup attachment and blending.
- src/game/club/dance-clips.ts, ClubScene.tsx, VenueSet.tsx, venue-layout.ts, venue-actions.ts: shared animations, room layout and interactions.
- src/game/world/street-props.ts and src/game/player/Player.tsx: existing seat/collision/teleport integration.
- src/ui/hud/ClubHud.tsx, WorldHeader.tsx, HudSheet.tsx, src/ui/minimap, src/game/navigation/Waypoint.tsx and src/styles.css: controls, location and navigation.

Cinematic preservation (historical; the intro was removed on 2026-12-23, FEAT-193): the UI merge had removed the original intro. Its exact video assets, StoryIntro components, intro store, account hydration and /world gating were restored from f85d48d; no replacement cinematic or new sequence was authored. Content comparison of those paths against that commit is unchanged. Original browser checks pass in Chromium and WebKit; the /world test verifies intro gating, skip, replay, lobby entry and session expiry.

Verification uses the actual Player, Rapier physics, Explorer renderer and touch controls with an isolated mock API:
- node scripts/check-club-browser.mjs runs check-venue-browser.mjs: desktop 1280×720 and mobile landscape 740×360; wave/wrist movement, dance cancellation/group sync, cup visibility, sitting/standing, physical door entry/exit, outdoor attendance and vendor drinks, stage ramp, concert seats, DJ request/accept/play/lighting and exit. Mobile also exercises pointer-driven analog movement and jump.
- tests/venue-animation.test.mjs verifies gesture geometry, neutral release, cup attachment and eight continuous loops. Existing club, rig, wardrobe and spawn tests are retained.
- TypeScript and production build pass. Targeted ESLint has no errors (existing Minimap fast-refresh export warning).
- Sample headless fixture: 62 draw calls desktop / 59 mobile in the revised outdoor concert fixture, including two remote avatars; this is not a crowded real-phone benchmark.

No new backend migration is required. Real authenticated multiplayer, physical phones and live event operations still need environment testing. The default YouTube video was unavailable in the test environment; DJ URL controls can select embeddable media and the UI explains failure. Separate schedules, ticketing and an independent concert queue are not introduced: this is an outdoor performance space for the existing shared music session.

Latest verification screenshots:
- [Concert in mobile landscape](qa/club/concert-landscape.png)
- [Club interior map](qa/club/venue-map-landscape.png)
- [Lounge seating](qa/club/lounge-seat-landscape.png)
- [Bar interaction](qa/club/bar-drink-landscape.png)

## Open-air venue implementation

`OutdoorConcert.tsx` reuses `ConcertSet` and the extracted `ClubMusicScreen.tsx`; no second player or DJ backend is created. `venue-layout.ts` is the shared source for world destinations, seats and concert bounds. `outdoor-layout.ts` reserves the plaza so procedural buildings cannot occupy it. Player ground rays cover the raised outdoor stage, while city cameras, remote-player visibility, traffic and quest interaction stay in outdoor mode. Cinematic files are unchanged.

Final open-air checks: TypeScript and production build pass; 18 club/animation/spawn/rig/wardrobe tests pass; `check-world-plan.mjs` passes. The browser harness passes at 1280×720 and 740×360 with real Rapier movement and a mock API, including physical club doors, mobile screen taps, concert attendance without teleport, stage ramp, seats, vendor drinks, analog movement/jump, DJ commands and map navigation. `PlayerTap.tsx` reuses the existing short-tap camera gesture for doors/vendors and excludes decorative light beams from tap occlusion. Live accounts and physical-device performance remain unverified.

## Night visibility and venue clearance

Removed the two old park benches (including their seat targets/colliders) and trees intruding into the concert plaza. Existing concert and lounge seats remain. Night-only world fill preserves daytime lighting; brighter street fixtures and two timed venue lights illuminate the audience, booths and stage. Vehicle headlights/taillights use the existing scene clock. A shared pool limits road spotlights to one on low quality or two on desktop, following nearby vehicles without shadow maps.

`node scripts/check-night-browser.mjs` verifies 23:00 lighting, lit vehicle lenses, the bounded spotlight pool and lights switching off at 12:00 in a 740×360 browser fixture. TypeScript, production build, scene-time and world-plan checks pass. [Night fixture preview](qa/club/night-visibility.png). Real-device performance remains unmeasured.

## Two-floor club and contextual doors

Approaching either club door now selects a `door` nearby target. The existing F interaction and mobile contextual action enter/exit, just like sitting/standing; the door takes priority over nearby crowd interactions. Direct mesh taps remain an alternate route to the same guarded action.

`ClubLounge.tsx` supplies a rear/west mezzanine 3.4 m above the main floor, a physical staircase with smooth collision beneath its treads, and protective rails with an open landing. Oversized sofas were replaced with six compact sofas, three individual mini-bar stools and four balcony chairs (13 seat targets). Seat height and stand direction extend the existing bench controller; bar stools stand away from the counter and upstairs seats preserve their floor.

The browser harness passes at 1280×720 and 740×360: contextual door entry/exit, bar seating and safe standing, walking up/down stairs, upstairs seating, retained dance/music/drink/concert flows and touch controls. TypeScript, targeted lint, production build, world-plan checks and 11 club/animation/spawn unit tests pass. Cinematic files are unchanged. No backend migration is needed.
