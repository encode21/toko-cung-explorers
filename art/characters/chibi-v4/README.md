# Chibi V4

The player and the wardrobe preview load `public/assets/characters/chibi-v4.glb`. It retains the V3 skeleton, wardrobe IDs, morph names and attachment sockets. The visual frame in `explorer-look.ts` controls age and seat alignment. Movement and collision use the existing player root.

## Rebuild

Run from the repo root with Blender 5.3, Node 22 and the project's npm dependencies installed.

```sh
work=$(mktemp -d)
model=public/assets/characters/chibi-v4.glb
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python art/characters/chibi-v4/animate.py -- "$work/motion.json"
node --import tsx art/characters/social-avatar-v3/build-explorer.mjs "$work/motion.json"
mv "$model" "$work/uncompressed.glb"
npm run optimize-glb -- "$work/uncompressed.glb" "$model"
```

Blender writes `Toko-Cung-Head.blend` next to `motion.json`, generates the hand mesh and samples Bézier curves for Idle, Walk, Run and Wave. The model builder fits the soles to the ground and reuses the three locomotion cycles for carrying. Passing the motion file selects the V4 build. Running the old builder without it still targets V3.

## Head and hair

Before editing any hairstyle or the shared head, read the [active hair standard](../../../docs/standar-rambut.md) and capture current styles by ID. Use Aether, Valeriy and Oguri Cap for root placement, silhouette, directional color gradients, shading and motion. The former chibi hair design is retired. The V4 instructions below describe the existing rig and export process.

Open `Toko-Cung-Head.blend` and use Blender’s scene selector to switch between the sixteen hairstyles. All scenes share the face. Individual locks have editable quad cages with a subdivision modifier. There is no separate scalp or filler mesh under the hair. To make just the head file and render all sixteen portraits, run the following in the same shell.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python art/characters/chibi-v4/head.py -- "$work"
```

The bake also saves `Toko-Cung-Body.blend` beside the motion JSON. In Blender, toggle the clothing collections to inspect the alternate shoes and garments. The hijab is a continuous mesh from the face opening to the shoulders. In the game, its neckline blends the Head and Body bones and its lower edge follows the body preset.

Make reproducible shape changes in `head.py` and `body.py`. The game build reads Blender’s lower-resolution cages and vertex weights, not manual changes to the generated .blend file. The head and eyes are shared across cuts. For the six original free salon styles, deploy the Laravel hair allowlist with the client. Supabase installations need `20261228174500_mall_hair_styles.sql`.

Except for the static buzz cut, the hair builder bakes two relative morphs for sway and lift. Low renders the main locks, Medium adds motion, and High adds one batch of finer strands without shadows. In Auto, nearby hair on a capped phone can upgrade after a frame-rate sample without changing the city budget.

An ombré swatch saves its base hex value in `explorer.colors.hair`, with the tip defined in `HAIR_GRADIENTS`. Ordinary tints share a grayscale map.

## Shop hairstyles

Shop styles are separate from the free GLB cuts. They use the same Head space, motion controls and profile swatches. The salon builds the requested style, brim and level of detail on demand. Rigs share immutable geometry and one 512 × 512 fiber atlas. A rig owns its dye uniforms and motion. Up to twelve unused geometries remain cached.

`groom.ts` samples each continuous cut and its transported spline frames into one opaque mesh. The fourth component of `hairAxis` encodes hair coverage in the positive range, fixed trim and streaks at zero and accent panels in the negative range. Each row stores its distance along the strand in UV.y. `silk.ts` shades across the strand with the active light and view. The two atlas swatches encode fiber luminance, glint mask and lateral height derivative. The midrange Lambert material uses the baked sheen mask. The distant material skips the atlas and motion.

Close salon cuts target 2,500 triangles for simple shapes and allow up to 4,500 for complex shapes. Projected head height, graphics settings and distance select medium (up to 1,500) and distant (up to 500) versions with hysteresis. The starter rig reuses attribute buffers and simplifies its index on demand. During loading or after a failed import it retains the original mesh. Brim variants omit geometry covered by hats. Accessory offsets use the fitted head, leaving saved equipment and the player transform intact.

- Add a unique `salon-*` ID to `src/identity/wardrobe-catalog.json` with slot `hair`, tier, price, description and starting `colors.hair`. Keep paid styles out of `HAIR_STYLES` and `WARDROBE_SLOTS`. The profile stores the ID in `avatar.hair` and the chosen dye in `avatar.explorer.colors.hair`.
- Author the shape in `src/game/avatar/salon/`. Define the part, crown, fringe, temples and hem together in `flow.ts`. Match signed forehead angles and edge heights in `hairlines.ts` to the front view of each style. A positive angle points to the viewer’s right. Check which eye stays open, then check the ear and the nape in profile before changing a shared curve. The two curly styles use `curls.ts`. The senior cut has an open top in `cut.ts`. Sculpted extensions and ties live in `crown.ts` and `ties.ts`. Keep one connected crown for salon cuts except `recede`. Fit the roots to the head and hide the edge beneath the adjoining locks. Use [directional tone, contact shadows and broken highlights](../../../docs/standar-rambut.md#gradasi-warna) for detail within a lock. Add geometry only where it changes the silhouette, covers a real gap, overlaps another form in space or moves independently. Never add a second short haircut underneath. Check both the full style and the under-brim variant. A fixed accent can use a separate color on the same path as its moving lock.
- Limit icon generation to the requested IDs, for example `SALON_IDS=ivy,mint node scripts/check-salon-browser.mjs --thumbs`. Run `node scripts/check-salon-browser.mjs` for landscape sheets. Set `SALON_IDS=ivy,mint` to render a subset. Run `node --import tsx --test tests/salon.test.mjs tests/wardrobe.test.mjs` and `node scripts/check-wardrobe-browser.mjs`.
- Run `node scripts/check-salon-shapes.mjs /tmp/salon-shapes Acuan --all` to inspect six views in the catalog dye, plain matte grey, black, brown and blonde. Use separate output directories and the same label for both runs to compare by ID. Pass individual style names instead of `--all` for a smaller selection.
- Add `--angles` with a separate `SALON_QA_OUTPUT` to check top, opposite profile, headgear and world detail levels. Run `node scripts/profile-salon.mjs /tmp/salon-after` to compare the five benchmark styles with an earlier checkout using the same fixture. The report times a synchronized WebGL frame of five complete characters. It does not predict phone frame rates.
- Sync the catalog with Laravel and release the server ownership check before the client. For the local microservices layout, set `WARDROBE_BACKEND_ROOT=../microservices/toko-cung` when running the sync command below.

## Wardrobe and effects

The shared catalog contains 115 wearable items, 81 shop hairstyles, three collectible expressions and 15 outfit presets. The 56 earlier additions are built in `fashion.py` and stored as editable collections in `Toko-Cung-Body.blend`. Enable one collection at a time. Shoe ornaments and wings use a single right panel. The builder mirrors them at the ankle or shoulder hinge, shares the base garment specified by the cut, and skins the lower panels to the legs. Hair ornaments use head-local coordinates.

The back slot carries a bag or wings. `wings.py` sculpts eight models as curved, vertex-colored surfaces. Each side uses two or three material batches. Mark wing items with `wing: true` to frame both the preview and the thumbnail. A new selection starts with the catalog backpack dye. Loading a profile preserves the saved dye. Low holds wings open. Medium and High animate both hinges. High also flexes the tips. A wing with `auraColor` attaches motes to its feather panels. A set with `auraColor` activates torso motes when its top, bottom and footwear match.

The six separately purchased motion trails use the existing `aura` profile field and `glow` dye. They are generated at waist height by `motion-trail.ts` at runtime. Keep both fields out of set presets and their color overrides so a set never grants or replaces a trail.

Use the same identifiers in Blender and `src/identity/wardrobe-catalog.json`. Update the adjacent Laravel catalog with `node scripts/sync-wardrobe-catalog.mjs --write` and run it again without the flag to verify parity. Laravel must accept the extra slots and colors before the client saves them. Prices and purchases remain server-authoritative.

Regenerate a selection of shop thumbnails with `WARDROBE_THUMBS=sailor,tennis,moonrise,set-celeste node scripts/check-hair-browser.mjs`.

## Verify

The shared eyelid shapes are baked by `eyelids.mjs`. Inspect the smile, optical axis, ear contours and chin in head-local coordinates before changing locks. Compare perspective and orthographic projections, the open and closed eyelids, and the same hair in both materials. The head fixture exports 0°, 180°, 90°, 270°, 45° and overhead views in row order. Use the [full catalog procedure](../../../docs/standar-rambut.md#bandingkan-sebelum-dan-sesudah) for captures and the release fixture. Keep its outputs outside the player build.

```sh
node --import tsx --test tests/{social-avatar-gameplay,explorer-rig,avatar,wardrobe,running-fishing,jump-animation,flight-animation,jump-remote}.test.mjs
node scripts/check-vehicle-fit.mjs
node scripts/check-selfie-stick.mjs
HAIR_QA_OUTPUT="$work/hair" node scripts/check-hair-browser.mjs
node scripts/check-social-avatar-gameplay-browser.mjs
node scripts/check-wardrobe-browser.mjs
```

### Gloomy Teenager, Oasis Fantasi and Anak Hutan

The V4 builder uses `gloomy.mjs`, `oasis.mjs`, `oasis-veil.mjs` and `collection-face.mjs` for Gloomy and Oasis. The rig mounts jewelry on the audio socket and cheek marks on the eyewear socket. The eyes follow the blinking pivot. Hair comes from `src/game/avatar/salon/collections.ts`. The veil uses the bespoke Oasis silhouette with its matching hair and the under-hat fit with other hair.

`forest.mjs` builds the Anak Hutan dress, skirt, stockings and shoes. `forest-crown.mjs` attaches the rose band to the head and the lily to the neck. The eyes use the same eyelids as the other collections. The complete hair silhouette lives in `src/game/avatar/salon/forest.ts`. The offer pairs the top and skirt in a single image (`forest-gown.png`) while the wardrobe retains both IDs.

After rebuilding the GLB, run `OUTFIT_COLLECTION=forest node scripts/check-set-outfits.mjs --thumbs` followed by `SALON_IDS=forest node scripts/check-salon-browser.mjs --thumbs` with Chrome installed to generate the Anak Hutan icons. Omit the collection filter to rebuild all set icons. Omit `--thumbs` for landscape contact sheets only. Set `OUTFIT_QA_OUTPUT` for the sheet directory. Run `node scripts/check-wardrobe-browser.mjs` to test the shop using simulated purchases.
