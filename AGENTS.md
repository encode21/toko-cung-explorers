<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Every frontend update must include player-facing notes in [docs/catatan-rilis.md](docs/catatan-rilis.md) in the same change. Add new lines under the latest date. Use `- Game-New: ...` for new features and `- Game-Fix: ...` for fixes or improvements. Include both when applicable. Write one short, accurate Indonesian sentence per item. Keep past entries intact and omit internal details. [Release notes](docs/deploy-explorers.md#catatan-pembaruan-untuk-pemain) come from this file, so commit messages alone do not count.
- For the in-game inbox, group entries newest first under `## DD Month YYYY` (Indonesian month) and `### Topic`. Follow the short lines with plain Indonesian paragraphs explaining how to use the feature, relevant conditions or costs, and what changed for players. Everything under a date is public. Keep one paragraph per line.
- In-game HUD is modular under src/ui/hud (one file per HUD region) with sheet/feed state in src/state/hud-store.ts — keeps regions independently replaceable.
- Before changing player-facing HUD/UI, read [style-game.md](style-game.md). Follow its current design standards, reuse shared components and component-owned CSS, and update the guide when an intentional design change establishes a new standard.
- Gameplay requires landscape. For any new or changed player-facing visuals, follow [the landscape guide](docs/tampilan-landscape.md). Use landscape only for previews, layout checks and screenshots. Skip portrait checks unless explicitly requested.
- Before adding or changing hair, including hair in outfits or changes to shared head and hat geometry, follow the [hair standard](docs/standar-rambut.md). Use the Aether, Valeriy and Oguri Cap references from scalp fit to final motion. The former chibi hair style is retired. Use directional color gradients for depth within a lock before adding geometry. Capture the current styles before editing. Use a new ID for each new cut, compare existing IDs before and after, and preserve all styles outside the requested scope. Run the checks and add dated visual references for new or intentionally revised styles.
- For new hairstyles, follow the reusable [Embun 2.6 method](docs/metode-rambut-embun-26.md) and its Blender generator. Adapt the parting, guides, UVs, gradient and motion to the target style. Keep the Embun source independent of the licensed Illuga shop asset.
- When creating a four-legged pet or changing its gait, follow the [quadruped walking and running standard](docs/standar-langkah-pet.md) for each age that walks on four legs. Verify footfall order and ground contact at walking and chase speeds with the relevant pet tests.
- For every car addition or change, read [docs/mobil.md](docs/mobil.md) before editing and update it in the same change. This includes assets, tuning, physics, audio, effects, HUD, garage, workshop and server limits. Preserve ownership IDs and the documented features. Record implementation-only changes in the guide’s history. Run `npm run check:mobil` and the relevant checks from the guide. For speed changes also update [docs/kecepatan-kendaraan.md](docs/kecepatan-kendaraan.md) and verify client and server limits together.
- For every new location, follow [the location guide](docs/lokasi-baru.md). Save the last safe position per account and verify re-entry on the client and server. Document the location and its fallback point.
- Character identity definitions live under src/identity and profiles persist in Lovable Cloud; staff roles and collectible ownership are server-authoritative — prevents client-side privilege or premium-item spoofing.
- Character customization uses the profile store's single live appearance draft for both editor preview and in-world avatar, while the player root transform remains canonical — prevents scale and synchronization regressions.
