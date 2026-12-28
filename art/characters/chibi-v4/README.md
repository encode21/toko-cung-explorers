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

Open `Toko-Cung-Head.blend` and use Blender’s scene selector to switch between the sixteen hairstyles. All scenes share the face. Individual locks have editable quad cages with a subdivision modifier. There is no separate scalp or filler mesh under the hair. To make just the head file and render all sixteen portraits, run the following in the same shell.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python art/characters/chibi-v4/head.py -- "$work"
```

The bake also saves `Toko-Cung-Body.blend` beside the motion JSON. In Blender, toggle the clothing collections to inspect the alternate shoes and garments. The hijab is a continuous mesh from the face opening to the shoulders. In the game, its neckline blends the Head and Body bones and its lower edge follows the body preset.

Make reproducible shape changes in `head.py` and `body.py`. The game build reads Blender’s lower-resolution cages and vertex weights, not manual changes to the generated .blend file. The head and eyes are shared across cuts. For the six salon styles, deploy the Laravel hair allowlist with the client. Supabase installations need `20261228174500_mall_hair_styles.sql`.

Except for the static buzz cut, the hair builder bakes two relative morphs for sway and lift. Low renders the main locks, Medium adds motion, and High adds one batch of finer strands without shadows. In Auto, nearby hair on a capped phone can upgrade after a frame-rate sample without changing the city budget.

An ombré swatch saves its base hex value in `explorer.colors.hair`, with the tip defined in `HAIR_GRADIENTS`. Ordinary tints share a grayscale map.

## Wardrobe and effects

The shared catalog contains 100 wearable items and 10 outfit presets. The 56 additional items are built in `fashion.py` and stored as editable collections in `Toko-Cung-Body.blend`. Enable one collection at a time. Shoe ornaments and wings use a single right panel. The builder mirrors them at the ankle or shoulder hinge, shares the base garment specified by the cut, and skins the lower panels to the legs. Hair ornaments use head-local coordinates.

The back slot carries a bag or wings. `wings.py` sculpts eight models as curved, vertex-colored surfaces. Each side uses two or three material batches. Mark wing items with `wing: true` to frame both the preview and the thumbnail. A new selection starts with the catalog backpack dye. Loading a profile preserves the saved dye. Low holds wings open. Medium and High animate both hinges. High also flexes the tips. A wing with `auraColor` attaches motes to its feather panels. A set with `auraColor` activates torso motes when its top, bottom and footwear match.

The six separately purchased motion trails use the existing `aura` profile field and `glow` dye. They are generated at waist height by `motion-trail.ts` at runtime. Keep both fields out of set presets and their color overrides so a set never grants or replaces a trail.

Use the same identifiers in Blender and `src/identity/wardrobe-catalog.json`. Update the adjacent Laravel catalog with `node scripts/sync-wardrobe-catalog.mjs --write` and run it again without the flag to verify parity. Laravel must accept the extra slots and colors before the client saves them. Prices and purchases remain server-authoritative.

Regenerate a selection of shop thumbnails with `WARDROBE_THUMBS=sailor,tennis,moonrise,set-celeste node scripts/check-hair-browser.mjs`.

## Verify

```sh
node --import tsx --test tests/{social-avatar-gameplay,explorer-rig,avatar,wardrobe,running-fishing,jump-animation,flight-animation,jump-remote}.test.mjs
node scripts/check-vehicle-fit.mjs
node scripts/check-selfie-stick.mjs
HAIR_QA_OUTPUT="$work/hair" node scripts/check-hair-browser.mjs
node scripts/check-social-avatar-gameplay-browser.mjs
node scripts/check-wardrobe-browser.mjs
```
